#!/usr/bin/env python3
"""
Builds one daily MemberBook reel from an episode spec (see README.md).

  python3 scripts/reels/make.py <episode.json> <outdir> [--stills]

Writes into <outdir>: reel-ig.mp4 (CTA memberbook.in/ig/<page>), reel-yt.mp4
(CTA memberbook.in/yt/<page>), cover.jpg, stills for review, and the working
files (vo/, timing.json). Needs: ffmpeg, node + playwright, pip edge-tts numpy.
"""
import asyncio, json, os, re, shutil, subprocess, sys, urllib.request, wave
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
SR = 44100
VOICE = 'hi-IN-MadhurNeural'
RATE = '+15%'

def sh(*a, **k):
    return subprocess.check_output(list(a), **k)

def dur(p):
    return float(sh('ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', p))

def load(p):
    raw = sh('ffmpeg', '-v', 'error', '-i', p, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-')
    return np.frombuffer(raw, dtype=np.float32).copy()

# ---------------------------------------------------------------- assets
def assets(work):
    """GSAP + Google fonts copied locally so rendering never waits on the network."""
    cache = '/tmp/reel-assets'
    if not os.path.exists(f'{cache}/local.css'):
        os.makedirs(f'{cache}/fonts', exist_ok=True)
        urllib.request.urlretrieve('https://cdn.jsdelivr.net/npm/gsap@3.12.5/dist/gsap.min.js', f'{cache}/gsap.min.js')
        ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36'
        css = ''
        for fam in ['Plus+Jakarta+Sans:wght@500;600;700;800', 'Mukta:wght@500;700;800', 'Caveat:wght@700']:
            req = urllib.request.Request(f'https://fonts.googleapis.com/css2?family={fam}&display=block', headers={'User-Agent': ua})
            css += urllib.request.urlopen(req).read().decode()
        for i, u in enumerate(re.findall(r'url\((https://[^)]+)\)', css)):
            urllib.request.urlretrieve(u, f'{cache}/fonts/f{i}.woff2'); css = css.replace(u, f'fonts/f{i}.woff2')
        open(f'{cache}/local.css', 'w').write(css)
    for f in ['gsap.min.js', 'local.css']:
        shutil.copy(f'{cache}/{f}', work)
    if os.path.exists(f'{work}/fonts'): shutil.rmtree(f'{work}/fonts')
    shutil.copytree(f'{cache}/fonts', f'{work}/fonts')
    shutil.copy(f'{HERE}/template.html', f'{work}/reel.html')

# ---------------------------------------------------------------- AI backgrounds
STYLE = ('Photorealistic vertical photo, India, {x}, natural candid moment, cinematic warm light, '
         'shallow depth of field, no text, no letters, no logos, no watermark')

def screens(spec, spec_path, work):
    """Scenes with "screen": "<file next to episode.json>" show a real app screenshot inside the phone."""
    d = os.path.dirname(os.path.abspath(spec_path))
    for i, s in enumerate(spec['scenes']):
        if s.get('screen'):
            os.makedirs(f'{work}/screens', exist_ok=True)
            ext = os.path.splitext(s['screen'])[1]
            shutil.copy(os.path.join(d, s['screen']), f'{work}/screens/s{i:02d}{ext}')
            s['screenImg'] = f'screens/s{i:02d}{ext}'

def backgrounds(spec, spec_path, work):
    """Scenes with "bg": "<what to show>" get a Workers AI image (cached next to episode.json in bg/)."""
    need = [(i, s) for i, s in enumerate(spec['scenes']) if s.get('bg')]
    if not need: return
    cache = os.path.join(os.path.dirname(os.path.abspath(spec_path)), 'bg')
    os.makedirs(cache, exist_ok=True); os.makedirs(f'{work}/bg', exist_ok=True)
    base = os.environ.get('MEMBERBOOK_URL', 'https://memberbook.in').rstrip('/')
    for i, s in need:
        f = f'{cache}/s{i:02d}.jpg'
        if not os.path.exists(f):
            # flux-1-schnell costs ~1% of the free 10k daily neurons per image; lucid-origin used them all in 4 images (16 Dec),
            # and the WhatsApp front-desk bots share that allowance. Keep it to <= 4 bg scenes an episode.
            body = json.dumps({'prompt': STYLE.format(x=s['bg']), 'model': '@cf/black-forest-labs/flux-1-schnell'}).encode()
            for k in range(3):
                try:
                    req = urllib.request.Request(f'{base}/api/admin/social/ai-image', data=body, method='POST', headers={
                        'Authorization': f"Bearer {os.environ['MEMBERBOOK_ADMIN_TOKEN']}", 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0 reels-script'})
                    j = json.load(urllib.request.urlopen(req, timeout=120))
                    import base64; open(f, 'wb').write(base64.b64decode(j['image'])); break
                except Exception as e:
                    print('bg retry', i, k, e)
            else:
                print('bg failed for scene', i, '(plain background)'); continue
        shutil.copy(f, f'{work}/bg/s{i:02d}.jpg')
        s['bgImg'] = f'bg/s{i:02d}.jpg'

# ---------------------------------------------------------------- voice
async def tts(text, out):
    import certifi
    ca = os.path.expanduser('~/.ccr/ca-bundle.crt')
    if os.path.exists(ca): certifi.where = lambda: ca
    import edge_tts
    for k in range(6):
        try:
            words = []
            c = edge_tts.Communicate(text, VOICE, rate=RATE, boundary='WordBoundary')
            with open(out, 'wb') as f:
                async for ch in c.stream():
                    if ch['type'] == 'audio': f.write(ch['data'])
                    elif ch['type'] == 'WordBoundary': words.append((ch['offset'] / 1e7, (ch['offset'] + ch['duration']) / 1e7))
            if words: return words
        except Exception as e:
            print('tts retry', k, e.__class__.__name__)
        await asyncio.sleep(3 + 3 * k)
    raise SystemExit('edge-tts failed')

def sarvam(text, out, spec):
    """Natural Hindi voice via our server's Sarvam proxy. Returns [(speech_start, speech_end)] found from the audio."""
    import base64
    base = os.environ.get('MEMBERBOOK_URL', 'https://memberbook.in').rstrip('/')
    v = spec.get('voice', {})
    body = json.dumps({'text': text, 'speaker': v.get('speaker', 'shubh'), 'model': v.get('model', 'bulbul:v3'), 'pace': v.get('pace', 1.1)}).encode()
    req = urllib.request.Request(f'{base}/api/admin/social/sarvam/tts', data=body, method='POST', headers={
        'Authorization': f"Bearer {os.environ['MEMBERBOOK_ADMIN_TOKEN']}", 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0 reels-script'})
    open(out, 'wb').write(base64.b64decode(json.load(urllib.request.urlopen(req, timeout=120))['audio']))
    a = load(out); env = np.convolve(np.abs(a), np.ones(441) / 441, 'same'); on = np.where(env > env.max() * 0.04)[0]
    return [(on[0] / SR, on[-1] / SR)] if len(on) else [(0, len(a) / SR)]

def voice(spec, work):
    os.makedirs(f'{work}/vo', exist_ok=True)
    lines = [l for s in spec['scenes'] for l in s['lines']]
    if spec.get('voice', {}).get('engine', 'sarvam') == 'sarvam':
        try:
            return [sarvam(l['hi'], f'{work}/vo/l{i:02d}.mp3', spec) for i, l in enumerate(lines)]
        except Exception as e:
            print('sarvam voice failed, falling back to edge-tts:', e)
    async def run():
        return [await tts(l['hi'], f'{work}/vo/l{i:02d}.mp3') for i, l in enumerate(lines)]
    return asyncio.run(run())

def assemble(spec, work, words):
    """Concatenate trimmed line clips with short gaps; scene changes get a bit more air."""
    buf = np.zeros(SR * 90, dtype=np.float32)
    t = 0.15; k = 0; scenes = []
    for s in spec['scenes']:
        S = {'start': t, 'lines': []}
        for j, l in enumerate(s['lines']):
            a = load(f'{work}/vo/l{k:02d}.mp3'); w = words[k]
            s0 = max(0, w[0][0] - 0.04); s1 = min(len(a) / SR, w[-1][1] + 0.15)
            seg = a[int(s0 * SR):int(s1 * SR)].copy()
            f = int(0.01 * SR); seg[:f] *= np.linspace(0, 1, f); g = int(0.04 * SR); seg[-g:] *= np.linspace(1, 0, g)
            i0 = int(t * SR); buf[i0:i0 + len(seg)] += seg
            S['lines'].append({'start': t, 'end': t + len(seg) / SR, 'en': l['en']})
            t += len(seg) / SR + (0.14 if j < len(s['lines']) - 1 else 0.3)
            k += 1
        S['end'] = t
        scenes.append(S)
    total = t + 1.8
    buf = buf[:int(total * SR)]
    w = wave.open(f'{work}/vo.wav', 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((np.clip(buf, -1, 1) * 32767).astype(np.int16).tobytes()); w.close()
    json.dump({'total': total, 'scenes': scenes}, open(f'{work}/timing.json', 'w'), ensure_ascii=False, indent=1)
    return total, scenes

# ---------------------------------------------------------------- music
def music(work, total, scenes, seed):
    rng = np.random.default_rng(seed)
    N = int(total * SR); t = np.arange(N) / SR
    L = np.zeros(N); R = np.zeros(N)
    def add(x, at, pan=0.0):
        i = int(at * SR); x = x[:max(0, N - i)]
        L[i:i + len(x)] += x * (1 - pan) / 2 * 2 ** .5; R[i:i + len(x)] += x * (1 + pan) / 2 * 2 ** .5
    tt = lambda d: np.arange(int(d * SR)) / SR
    midi = lambda n: 440 * 2 ** ((n - 69) / 12)
    def kick(g):
        x = tt(.35); return np.sin(2 * np.pi * (50 + 90 * np.exp(-x * 30)) * x) * np.exp(-x * 9) * g
    def hat(g):
        n = rng.standard_normal(int(.05 * SR)); n = np.diff(n, prepend=0); return n * np.exp(-tt(.05) * 80) * g
    def pad(notes, d, g):
        x = tt(d); e = np.minimum(1, x / .25) * np.minimum(1, (d - x) / .4)
        return sum(np.sin(2 * np.pi * midi(n) * x) + .3 * np.sin(4 * np.pi * midi(n) * x) for n in notes) * e * g / len(notes)
    def pluck(n, g):
        x = tt(.4); return np.sin(2 * np.pi * midi(n) * x) * np.exp(-x * 9) * g
    roots = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]]  # Am F C G
    if seed % 2: roots = [[50, 53, 57], [46, 50, 53], [53, 57, 60], [48, 52, 55]]  # Dm Bb F C
    bpm = 100 + seed % 4 * 4; bt = 60 / bpm
    x = 0.0; bar = 0
    while x < total - 1.5:
        ch = roots[bar % 4]
        add(pad(ch, 4 * bt + .3, .12), x)
        add(pad([ch[0] - 24], 4 * bt, .16), x)
        for q in range(4):
            add(kick(.45 if q % 2 == 0 else .25), x + q * bt)
            add(hat(.05), x + q * bt + bt / 2, .3)
            if (q + bar) % 2 == 0: add(pluck(ch[(q + bar) % 3] + 12, .07), x + q * bt + bt / 4, -.3)
        x += 4 * bt; bar += 1
    add(pad([57, 60, 64, 69], 2.2, .14), total - 2.2)
    for s in scenes[1:]:  # soft whoosh into each scene
        n = rng.standard_normal(int(.5 * SR)); e = np.sin(np.linspace(0, np.pi, len(n))) ** 2
        add(np.convolve(n, np.ones(30) / 30, 'same') * e * .25, max(0, s['start'] - .35))
    mus = np.stack([L, R], 1)
    vo = load(f'{work}/vo.wav')[:N]; vo = np.pad(vo, (0, N - len(vo)))
    env = np.convolve(np.abs(vo), np.ones(int(.12 * SR)) / int(.12 * SR), 'same'); env /= env.max() + 1e-9
    mus *= (1 - .6 * np.clip(env * 4, 0, 1))[:, None]
    mix = mus * .5 + np.stack([vo, vo], 1)
    mix /= np.abs(mix).max() * 1.05
    w = wave.open(f'{work}/mix.wav', 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((mix * 32767).astype(np.int16).tobytes()); w.close()

# ---------------------------------------------------------------- main
def main():
    spec_path, out = sys.argv[1], sys.argv[2]
    stills_only = '--stills' in sys.argv
    spec = json.load(open(spec_path))
    work = os.path.join(out, 'work'); os.makedirs(work, exist_ok=True)
    assets(work)
    screens(spec, spec_path, work)
    backgrounds(spec, spec_path, work)
    json.dump(spec, open(f'{work}/spec.json', 'w'), ensure_ascii=False)
    if not os.path.exists(f'{work}/timing.json') or '--revoice' in sys.argv:
        words = voice(spec, work)
        total, scenes = assemble(spec, work, words)
    else:
        tm = json.load(open(f'{work}/timing.json')); total, scenes = tm['total'], tm['scenes']
    print('length', round(total, 1), 's')
    # review stills: middle of each scene, both CTAs
    ts = [round((s['start'] + s['end']) / 2 + .3, 2) for s in scenes] + [round(total - .5, 2)]
    sh('node', f'{HERE}/render.cjs', work, 'ig', out, 'stills', *map(str, ts))
    sh('node', f'{HERE}/render.cjs', work, 'yt', out, 'stills', str(round(total - .5, 2)))
    if stills_only: return
    seed = sum(map(ord, spec.get('id', 'x')))
    music(work, total, scenes, seed)
    for v in ['ig', 'yt']:
        sh('node', f'{HERE}/render.cjs', work, v, f'{work}/video_{v}.mp4')
        sh('ffmpeg', '-y', '-v', 'error', '-i', f'{work}/video_{v}.mp4', '-i', f'{work}/mix.wav',
           '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k', '-ar', '48000',
           '-shortest', '-movflags', '+faststart', f'{out}/reel-{v}.mp4')
    # cover = hook scene frame
    sh('ffmpeg', '-y', '-v', 'error', '-ss', str(round(scenes[0]['end'] - .2, 2)), '-i', f'{out}/reel-ig.mp4', '-frames:v', '1', '-q:v', '3', f'{out}/cover.jpg')
    print('done', out)

if __name__ == '__main__':
    main()
