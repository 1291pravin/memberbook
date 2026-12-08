// Renders the reel page frame by frame into an mp4 (no audio).
// usage: node render.cjs <workdir> <ig|yt> <out.mp4> [stills t1 t2 ...]
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
(async () => {
  const [, , work, variant, out, mode, ...rest] = process.argv;
  const SPEC = JSON.parse(fs.readFileSync(path.join(work, 'spec.json'), 'utf8'));
  const TM = JSON.parse(fs.readFileSync(path.join(work, 'timing.json'), 'utf8'));
  // The project's Playwright may not match the preinstalled browser build: fall back to the shared one.
  const shared = '/opt/pw-browsers/chromium';
  const b = await chromium.launch(fs.existsSync(shared) && !fs.existsSync(chromium.executablePath()) ? { executablePath: shared } : {});
  const p = await b.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await p.addInitScript(([s, tm, v]) => { window.SPEC = s; window.TM = tm; window.VAR = v; }, [SPEC, TM, variant]);
  await p.goto('file://' + path.join(work, 'reel.html'));
  await p.waitForFunction(() => window.READY === true, null, { timeout: 30000 });
  if (errs.length) { console.error('PAGE ERRORS', errs); process.exit(2); }
  if (mode === 'stills') {
    for (const t of rest.map(Number)) {
      await p.evaluate(t => seek(t), t);
      await p.screenshot({ path: `${out}/still_${variant}_${t.toFixed(2)}.jpg`, type: 'jpeg', quality: 85 });
    }
  } else {
    const fps = 30, n = Math.ceil(TM.total * fps);
    const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-pix_fmt', 'yuv420p', out], { stdio: ['pipe', 'inherit', 'inherit'] });
    for (let i = 0; i < n; i++) {
      await p.evaluate(t => seek(t), i / fps);
      const buf = await p.screenshot({ type: 'jpeg', quality: 92 });
      if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
      if (i % 300 === 0) console.log(variant, 'frame', i, '/', n);
    }
    ff.stdin.end();
    await new Promise(r => ff.on('close', r));
  }
  await b.close();
})();
