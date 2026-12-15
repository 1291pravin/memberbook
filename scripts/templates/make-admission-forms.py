#!/usr/bin/env python3
"""
Make the free blank admission forms offered on /guides:
  public/templates/library-admission-form{,-hindi}.{pdf,docx} + -preview.webp
  public/templates/coaching-admission-form{,-hindi}.{pdf,docx} + -preview.webp

PDF: HTML rendered by Playwright (one A4 page). Word: python-docx, same sections.
Needs a folder with Mukta-Regular.ttf, Mukta-SemiBold.ttf, Mukta-Bold.ttf (Google Fonts, OFL),
because the container has no Devanagari font:
  python3 scripts/templates/make-admission-forms.py /path/to/fonts
"""
import html
import os
import subprocess
import sys
import tempfile

from docx import Document
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.shared import Pt, Cm, RGBColor

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, "public", "templates")
TEAL = "0F766E"

# A field is (english, hindi, width) where width is a share of the row (rows add to 12).
# A section is {title, rows: [[field, ...]], checks: [(en, hi), ...], lines: [...]}
FORMS = {
    "library": {
        "name": "YOUR LIBRARY NAME",
        "sub": ("ADMISSION FORM", "प्रवेश फॉर्म"),
        "tag": ("Self-study library / Reading room", "सेल्फ स्टडी लाइब्रेरी / रीडिंग रूम"),
        "sections": [
            {"title": ("Student details", "छात्र की जानकारी"), "rows": [
                [("Full name", "पूरा नाम", 12)],
                [("Father's / Guardian's name", "पिता / अभिभावक का नाम", 12)],
                [("Date of birth", "जन्म तिथि", 5), ("Mobile (WhatsApp)", "मोबाइल (व्हाट्सऐप)", 7)],
                [("Guardian's phone", "अभिभावक का फ़ोन", 5), ("Email", "ईमेल", 7)],
                [("Address", "पता", 12)],
                [("ID proof (Aadhaar / college ID)", "पहचान पत्र (आधार / कॉलेज आईडी)", 7), ("ID number", "आईडी नंबर", 5)],
                [("Preparing for (exam / course)", "किस परीक्षा की तैयारी", 12)],
            ]},
            {"title": ("Seat, shift and fee", "सीट, शिफ्ट और फीस"), "checks_label": ("Shift", "शिफ्ट"), "checks": [
                ("Morning", "सुबह"), ("Afternoon", "दोपहर"), ("Evening", "शाम"), ("Full day", "पूरा दिन"), ("Night", "रात"),
            ], "checks2_label": ("Plan", "प्लान"), "checks2": [
                ("Monthly", "मासिक"), ("3 months", "3 महीने"), ("6 months", "6 महीने"), ("Yearly", "वार्षिक"),
            ], "rows": [
                [("Seat no.", "सीट नं.", 3), ("Timing", "समय", 4), ("Locker no.", "लॉकर नं.", 5)],
                [("Start date", "शुरू तिथि", 4), ("Fee due every month on", "हर महीने फीस की तारीख", 8)],
                [("Fee (₹)", "फीस (₹)", 3), ("Admission fee (₹)", "प्रवेश शुल्क (₹)", 4), ("Refundable deposit (₹)", "डिपॉज़िट (₹)", 5)],
            ]},
            {"title": ("Emergency contact", "आपातकालीन संपर्क"), "rows": [
                [("Name", "नाम", 5), ("Relation", "रिश्ता", 3), ("Phone", "फ़ोन", 4)],
            ]},
            {"title": ("Library rules", "लाइब्रेरी के नियम"), "rules": [
                ("Keep silence. Phones on silent; take calls outside.", "शांति बनाए रखें। फ़ोन साइलेंट रखें, कॉल बाहर जाकर करें।"),
                ("Fees are paid in advance by the due date and are not refundable.", "फीस नियत तारीख तक एडवांस में जमा करें, फीस वापस नहीं होगी।"),
                ("The seat is for you only and cannot be given to anyone else.", "सीट सिर्फ़ आपके लिए है, किसी और को नहीं दी जा सकती।"),
                ("No food at the desk. Keep the seat and washroom clean.", "सीट पर खाना मना है। सीट और वॉशरूम साफ़ रखें।"),
                ("The library is not responsible for personal belongings.", "निजी सामान की ज़िम्मेदारी लाइब्रेरी की नहीं है।"),
            ]},
        ],
    },
    "coaching": {
        "name": "YOUR INSTITUTE NAME",
        "sub": ("ADMISSION FORM", "प्रवेश फॉर्म"),
        "tag": ("Coaching classes / Tuition centre", "कोचिंग क्लासेस / ट्यूशन सेंटर"),
        "sections": [
            {"title": ("Student details", "छात्र की जानकारी"), "rows": [
                [("Student's full name", "छात्र का पूरा नाम", 12)],
                [("Date of birth", "जन्म तिथि", 4), ("Class / Standard", "कक्षा", 4), ("Board", "बोर्ड", 4)],
                [("School / College", "स्कूल / कॉलेज", 12)],
                [("Student's mobile (WhatsApp)", "छात्र का मोबाइल (व्हाट्सऐप)", 6), ("Email", "ईमेल", 6)],
                [("Address", "पता", 12)],
            ]},
            {"title": ("Parent details", "अभिभावक की जानकारी"), "rows": [
                [("Father's name", "पिता का नाम", 7), ("Phone (WhatsApp)", "फ़ोन (व्हाट्सऐप)", 5)],
                [("Mother's name", "माता का नाम", 7), ("Phone", "फ़ोन", 5)],
                [("Occupation", "व्यवसाय", 12)],
            ]},
            {"title": ("Course and fees", "कोर्स और फीस"), "rows": [
                [("Course / Subjects", "कोर्स / विषय", 8), ("Batch timing", "बैच का समय", 4)],
                [("Admission date", "प्रवेश तिथि", 4), ("Admission fee (₹)", "प्रवेश शुल्क (₹)", 4), ("Total course fee (₹)", "कुल कोर्स फीस (₹)", 4)],
            ], "checks_label": ("Fee paid", "फीस भुगतान"), "checks": [
                ("Full", "पूरी एक साथ"), ("Monthly", "मासिक"), ("In instalments", "किस्तों में"),
            ], "instalments": True},
            {"title": ("Rules", "नियम"), "rules": [
                ("Fees are paid by the due date. Fees once paid are not refundable.", "फीस नियत तारीख तक जमा करें। जमा फीस वापस नहीं होगी।"),
                ("Regular attendance is expected; parents are told about long absences.", "नियमित उपस्थिति ज़रूरी है; लंबी छुट्टी पर अभिभावक को बताया जाएगा।"),
                ("Batch timing may change with prior notice.", "बैच का समय पहले सूचना देकर बदला जा सकता है।"),
                ("Study material is for the student's own use only.", "स्टडी मटेरियल केवल छात्र के उपयोग के लिए है।"),
            ]},
        ],
    },
}

CONSENTS = [
    ("I agree to get fee reminders and updates on WhatsApp.", "मैं व्हाट्सऐप पर फीस रिमाइंडर और अपडेट पाने के लिए सहमत हूँ।"),
    ("I have read the rules above and agree to follow them.", "मैंने ऊपर दिए नियम पढ़ लिए हैं और उनका पालन करूँगा/करूँगी।"),
]
OFFICE = [("Receipt no.", "रसीद नं."), ("Amount paid", "जमा राशि"), ("Paid by", "भुगतान"), ("Staff sign", "स्टाफ हस्ताक्षर")]
FOOTER = "Free form from memberbook.in · Track fees and send WhatsApp fee reminders, free"


def lab(pair, hindi):
    en, hi = pair[0], pair[1]
    return f"{en} / {hi}" if hindi else en


def esc(s):
    return html.escape(s)


def form_html(kind, hindi, fonts):
    f = FORMS[kind]
    css = f"""
@font-face {{ font-family: M; src: url('file://{fonts}/Mukta-Regular.ttf'); font-weight: 400; }}
@font-face {{ font-family: M; src: url('file://{fonts}/Mukta-SemiBold.ttf'); font-weight: 600; }}
@font-face {{ font-family: M; src: url('file://{fonts}/Mukta-Bold.ttf'); font-weight: 700; }}
@page {{ size: A4; margin: 0; }}
* {{ box-sizing: border-box; }}
body {{ margin: 0; font-family: M, sans-serif; color: #1e293b; }}
.page {{ width: 210mm; height: 297mm; padding: 11mm 13mm 8mm; position: relative; font-size: {'9.6' if hindi else '10.4'}pt; line-height: 1.25; }}
.head {{ display: flex; align-items: flex-start; justify-content: space-between; border-bottom: 2px solid #{TEAL}; padding-bottom: 3mm; }}
.head .t {{ flex: 1; text-align: center; padding-left: 26mm; }}
h1 {{ margin: 0; font-size: 21pt; font-weight: 700; letter-spacing: .5px; }}
.badge {{ display: inline-block; margin-top: 1.5mm; background: #{TEAL}; color: #fff; font-weight: 700; padding: .6mm 4mm; border-radius: 1.5mm; font-size: 10.5pt; }}
.tag {{ margin-top: 1mm; color: #475569; font-size: 9pt; }}
.photo {{ width: 26mm; height: 31mm; border: 1px dashed #64748b; display: flex; align-items: center; justify-content: center; text-align: center; font-size: 7.5pt; color: #475569; }}
.meta {{ display: flex; gap: 6mm; margin-top: 3mm; }}
h2 {{ font-size: 10.8pt; color: #{TEAL}; margin: {'5' if hindi else '5.6'}mm 0 1mm; font-weight: 700; text-transform: uppercase; border-bottom: .5px solid #cbd5e1; padding-bottom: .6mm; }}
.row {{ display: flex; gap: 4mm; margin-top: {'3.1' if hindi else '3.6'}mm; }}
.f {{ display: flex; align-items: flex-end; gap: 1.5mm; min-width: 0; }}
.f span {{ white-space: nowrap; }}
.f i {{ flex: 1; min-width: 9mm; border-bottom: .7px solid #334155; height: 4.2mm; }}
.checks {{ display: flex; flex-wrap: wrap; gap: 1.2mm 4.5mm; margin-top: 3mm; align-items: center; }}
.box {{ display: inline-block; width: 3.2mm; height: 3.2mm; border: .8px solid #334155; margin-right: 1.2mm; vertical-align: -0.5mm; }}
ol {{ margin: 1mm 0 0; padding-left: 5mm; }}
ol li {{ margin: 1mm 0; }}
.consent {{ margin-top: 2.6mm; }}
.office {{ margin-top: 6mm; border: .8px dashed #64748b; border-radius: 1.5mm; padding: 1.6mm 3mm 2.2mm; }}
.office b {{ font-size: 8.5pt; color: #475569; }}
.foot {{ position: absolute; bottom: 5mm; left: 0; right: 0; text-align: center; font-size: 7.5pt; color: #0f766e; }}
.inst td {{ border: .7px solid #64748b; padding: 1.1mm 2mm; height: 6mm; }}
.inst {{ border-collapse: collapse; width: 100%; margin-top: 2mm; font-size: 9pt; }}
.inst th {{ border: .7px solid #64748b; background: #f1f5f9; text-align: left; padding: .8mm 2mm; font-weight: 600; }}
"""

    def field(fl):
        en, hi, w = fl
        return f'<div class="f" style="flex:{w}"><span>{esc(lab((en, hi), hindi))}</span><i></i></div>'

    def checks(label, items):
        inner = "".join(f'<span><span class="box"></span>{esc(lab(c, hindi))}</span>' for c in items)
        return f'<div class="checks"><span>{esc(lab(label, hindi))}:</span>{inner}</div>'

    parts = [f"""<div class="page"><div class="head"><div class="t"><h1>{esc(f['name'])}</h1>
<div class="badge">{esc(lab(f['sub'], hindi))}</div><div class="tag">{esc(lab(f['tag'], hindi))}</div></div>
<div class="photo">{'Paste photo<br>फोटो लगाएं' if hindi else 'Paste<br>photo'}</div></div>
<div class="meta">{field(('Form no.', 'फॉर्म नं.', 5))}{field(('Date', 'तारीख', 5))}</div>"""]
    n = 0
    for s in f["sections"]:
        n += 1
        parts.append(f"<h2>{n}. {esc(lab(s['title'], hindi))}</h2>")
        if s.get("checks") and kind == "library":
            parts.append(checks(s["checks_label"], s["checks"]))
            parts.append(checks(s["checks2_label"], s["checks2"]))
        for r in s.get("rows", []):
            parts.append('<div class="row">' + "".join(field(x) for x in r) + "</div>")
        if s.get("checks") and kind == "coaching":
            parts.append(checks(s["checks_label"], s["checks"]))
        if s.get("instalments"):
            h = ["Instalment", "Amount (₹)", "Due date", "Paid on", "Receipt no."]
            hh = ["किस्त", "राशि (₹)", "देय तिथि", "जमा तिथि", "रसीद नं."]
            head = "".join(f"<th>{esc(a + (' / ' + b if hindi else ''))}</th>" for a, b in zip(h, hh))
            body = "".join(f"<tr><td>{i}</td><td></td><td></td><td></td><td></td></tr>" for i in ("1st", "2nd", "3rd"))
            parts.append(f'<table class="inst"><tr>{head}</tr>{body}</table>')
        if s.get("rules"):
            parts.append("<ol>" + "".join(f"<li>{esc(lab(r, hindi))}</li>" for r in s["rules"]) + "</ol>")
    for c in CONSENTS:
        parts.append(f'<div class="consent"><span class="box"></span>{esc(lab(c, hindi))}</div>')
    who = ("Student's signature", "छात्र के हस्ताक्षर") if kind == "library" else ("Parent's signature", "अभिभावक के हस्ताक्षर")
    parts.append(f'<div class="row" style="margin-top:8mm">{field((*who, 6))}{field(("Student" + chr(39) + "s signature", "छात्र के हस्ताक्षर", 6)) if kind == "coaching" else field(("Date", "तारीख", 6))}</div>')
    parts.append('<div class="office"><b>' + esc(lab(("FOR OFFICE USE", "कार्यालय प्रयोग"), hindi)) + '</b><div class="row" style="margin-top:1.5mm">'
                 + "".join(field((a, b, 3)) for a, b in OFFICE) + "</div></div>")
    parts.append(f'<div class="foot">{esc(FOOTER)}</div></div>')
    return f"<!doctype html><html><head><meta charset='utf-8'><style>{css}</style></head><body>{''.join(parts)}</body></html>"


def form_docx(kind, hindi, path):
    f = FORMS[kind]
    d = Document()
    sec = d.sections[0]
    sec.page_height, sec.page_width = Cm(29.7), Cm(21)
    sec.top_margin = sec.bottom_margin = Cm(1.2)
    sec.left_margin = sec.right_margin = Cm(1.5)
    st = d.styles["Normal"]
    st.font.name = "Nirmala UI" if hindi else "Calibri"
    st.font.size = Pt(9.5 if hindi else 10)
    st.paragraph_format.space_after = Pt(2)

    def p(text="", bold=False, size=None, color=None, align=None, before=0):
        para = d.add_paragraph()
        para.paragraph_format.space_before = Pt(before)
        if align:
            para.alignment = align
        r = para.add_run(text)
        r.bold = bold
        if size:
            r.font.size = Pt(size)
        if color:
            r.font.color.rgb = RGBColor.from_string(color)
        return para

    p(f["name"], True, 20, None, WD_ALIGN_PARAGRAPH.CENTER)
    p(lab(f["sub"], hindi), True, 11, TEAL, WD_ALIGN_PARAGRAPH.CENTER)
    p(lab(f["tag"], hindi), False, 9, "475569", WD_ALIGN_PARAGRAPH.CENTER)
    p(f"{lab(('Form no.', 'फॉर्म नं.'), hindi)}: ____________        {lab(('Date', 'तारीख'), hindi)}: ____________        [ {lab(('Photo', 'फोटो'), hindi)} ]", before=4)

    def line(fields):
        total = 96 if not hindi else 90
        out = []
        for en, hi, w in fields:
            l = lab((en, hi), hindi)
            blanks = max(6, int(total * w / 12) - len(l) - 2)
            out.append(f"{l}: {'_' * blanks}")
        p("   ".join(out), before=3)

    n = 0
    for s in f["sections"]:
        n += 1
        p(f"{n}. {lab(s['title'], hindi).upper()}", True, 10.5, TEAL, before=7)
        if s.get("checks") and kind == "library":
            p(f"{lab(s['checks_label'], hindi)}:  " + "   ".join(f"☐ {lab(c, hindi)}" for c in s["checks"]), before=2)
            p(f"{lab(s['checks2_label'], hindi)}:  " + "   ".join(f"☐ {lab(c, hindi)}" for c in s["checks2"]), before=2)
        for r in s.get("rows", []):
            line(r)
        if s.get("checks") and kind == "coaching":
            p(f"{lab(s['checks_label'], hindi)}:  " + "   ".join(f"☐ {lab(c, hindi)}" for c in s["checks"]), before=3)
        if s.get("instalments"):
            t = d.add_table(rows=4, cols=5)
            t.style = "Table Grid"
            h = ["Instalment", "Amount (₹)", "Due date", "Paid on", "Receipt no."]
            hh = ["किस्त", "राशि (₹)", "देय तिथि", "जमा तिथि", "रसीद नं."]
            for i, (a, b) in enumerate(zip(h, hh)):
                t.rows[0].cells[i].text = a + (f" / {b}" if hindi else "")
            for j, x in enumerate(("1st", "2nd", "3rd"), start=1):
                t.rows[j].cells[0].text = x
        for i, r in enumerate(s.get("rules", []), start=1):
            p(f"{i}. {lab(r, hindi)}", before=1)
    for c in CONSENTS:
        p(f"☐ {lab(c, hindi)}", before=3)
    who = ("Student's signature", "छात्र के हस्ताक्षर") if kind == "library" else ("Parent's signature", "अभिभावक के हस्ताक्षर")
    other = ("Student's signature", "छात्र के हस्ताक्षर") if kind == "coaching" else ("Date", "तारीख")
    p(f"{lab(who, hindi)}: ______________________        {lab(other, hindi)}: ______________________", before=12)
    p(lab(("FOR OFFICE USE", "कार्यालय प्रयोग"), hindi), True, 9, "475569", before=10)
    p("    ".join(f"{lab(o, hindi)}: ________" for o in OFFICE), before=2)
    p(FOOTER, False, 7.5, TEAL, WD_ALIGN_PARAGRAPH.CENTER, before=10)
    d.save(path)


def main():
    fonts = os.path.abspath(sys.argv[1])
    with tempfile.TemporaryDirectory() as tmp:
        jobs = []
        for kind in FORMS:
            for hindi in (False, True):
                base = f"{kind}-admission-form{'-hindi' if hindi else ''}"
                hp = os.path.join(tmp, base + ".html")
                with open(hp, "w") as fh:
                    fh.write(form_html(kind, hindi, fonts))
                jobs.append((hp, os.path.join(OUT, base + ".pdf"), os.path.join(OUT, f"{kind}-admission-form-preview.webp") if not hindi else ""))
                form_docx(kind, hindi, os.path.join(OUT, base + ".docx"))
        js = os.path.join(tmp, "r.cjs")
        with open(js, "w") as fh:
            fh.write("""
const { chromium } = require('playwright');
(async () => {
  const jobs = JSON.parse(process.argv[2]);
  const b = await chromium.launch();
  const pg = await b.newPage({ viewport: { width: 794, height: 1123 } });
  for (const [html, pdf, prev] of jobs) {
    await pg.goto('file://' + html); await pg.evaluate(() => document.fonts.ready);
    const h = await pg.evaluate(() => document.body.scrollHeight);
    if (h > 1125) { console.error('OVERFLOW', html, h); process.exitCode = 1; }
    await pg.pdf({ path: pdf, format: 'A4', printBackground: true, pageRanges: '1' });
    if (prev) await pg.screenshot({ path: prev.replace('.webp', '.png'), clip: { x: 0, y: 0, width: 794, height: 1123 } });
  }
  await b.close();
})();
""")
        import json
        subprocess.run(["node", js, json.dumps(jobs)], check=True, cwd=tmp, env={**os.environ, "NODE_PATH": subprocess.run(["npm", "root", "-g"], capture_output=True, text=True).stdout.strip()})
    for kind in FORMS:
        png = os.path.join(OUT, f"{kind}-admission-form-preview.png")
        subprocess.run(["python3", "-c", f"from PIL import Image; im=Image.open('{png}').convert('RGB'); im.save('{png[:-4]}.webp', 'WEBP', quality=72)"], check=True)
        os.remove(png)
    print("done")


if __name__ == "__main__":
    main()
