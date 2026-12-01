import type { MembershipFormSettings } from "~~/shared/utils/membership-form";
import {
  FITNESS_GOALS, HEALTH_CONDITIONS, bilingual, choiceOptions, cleanQuestions, formLabel, formFeeLabel, formTitle, planDurationLabel, ruleLines,
} from "~~/shared/utils/membership-form";

export function formFileName(s: MembershipFormSettings, ext: string) {
  const base = (s.businessName || "gym").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "gym";
  return `${base}-membership-form.${ext}`;
}

function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** One-page A4 PDF from the rendered sheet (an image, so Hindi shows exactly as on screen). */
export async function downloadFormPdf(sheet: HTMLElement, s: MembershipFormSettings) {
  const [{ toJpeg }, { jsPDF }] = await Promise.all([import("html-to-image"), import("jspdf")]);
  const width = sheet.offsetWidth;
  const height = sheet.offsetHeight;
  const dataUrl = await toJpeg(sheet, { pixelRatio: 2.5, quality: 0.92, backgroundColor: "#ffffff", skipFonts: true, width, height });
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const pageW = 210;
  const pageH = 297;
  // The sheet is drawn at A4 proportions; fit it to the page if it grew a little.
  const h = Math.min(pageH, (height / width) * pageW);
  const w = (h / ((height / width) * pageW)) * pageW;
  doc.addImage(dataUrl, "JPEG", (pageW - w) / 2, 0, w, h);
  doc.setProperties({ title: `${s.businessName || "Gym"} membership form`, creator: "memberbook.in" });
  doc.save(formFileName(s, "pdf"));
}

/** Editable Word file with the same sections. */
export async function downloadFormDocx(s: MembershipFormSettings) {
  const d = await import("docx");
  const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, BorderStyle, AlignmentType, ImageRun, ShadingType, TabStopType, LeaderType } = d;
  const L = (k: Parameters<typeof formLabel>[0]) => formLabel(k, s.hindi);
  const B = (i: { en: string; hi: string }) => bilingual(i, s.hindi);
  const TEAL = "0F766E";
  const font = "Arial";
  const size = s.hindi ? 19 : 21; // half-points
  const box = "☐";

  const none = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
  const line = { style: BorderStyle.DASHED, size: 6, color: "64748B" };
  const noBorders = { top: none, bottom: none, left: none, right: none };

  const run = (text: string, opts: { bold?: boolean; color?: string; size?: number } = {}) =>
    new TextRun({ text, font, size: opts.size ?? size, bold: opts.bold, color: opts.color ?? "111827" });

  const tight = cleanQuestions(s.questions).length > 0; // keep it on one page with extra questions
  const heading = (text: string) => new Paragraph({
    spacing: { before: tight ? 120 : 180, after: tight ? 40 : 60 },
    border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: "CBD5E1", space: 2 } },
    children: [run(text.toUpperCase(), { bold: true, color: TEAL, size: size + 2 })],
  });

  /** A row of "Label ______" blanks, drawn with underscore tab leaders so Word keeps them tidy. */
  const WIDTH = 11906 - 1600; // A4 width minus left/right margins, in twips
  const blanks = (labels: string[]) => {
    const n = labels.length;
    const span = WIDTH / n;
    const tabStops: { type: typeof TabStopType.RIGHT | typeof TabStopType.LEFT; position: number; leader?: typeof LeaderType.UNDERSCORE }[] = [];
    const runs: InstanceType<typeof TextRun>[] = [];
    labels.forEach((label, i) => {
      const end = Math.round(span * (i + 1) - (i < n - 1 ? 240 : 0));
      tabStops.push({ type: TabStopType.RIGHT, position: end, leader: LeaderType.UNDERSCORE });
      if (i > 0) tabStops.push({ type: TabStopType.LEFT, position: Math.round(span * i) });
      if (i > 0) runs.push(new TextRun({ text: "\t", font, size }));
      runs.push(run(label ? `${label}: ` : ""));
      runs.push(new TextRun({ text: "\t", font, size }));
    });
    tabStops.sort((a, b) => a.position - b.position);
    return new Paragraph({ spacing: { before: tight ? 100 : 140 }, tabStops, children: runs });
  };

  const checks = (prefix: string, items: string[]) => new Paragraph({
    spacing: { before: 90 },
    children: [run(prefix ? `${/[?:]$/.test(prefix) ? prefix : `${prefix}:`}  ` : ""), ...items.flatMap(i => [run(`${box} ${i}`), run("     ")])],
  });

  const children: (InstanceType<typeof Paragraph> | InstanceType<typeof Table>)[] = [];

  // Header
  const headerParas: InstanceType<typeof Paragraph>[] = [];
  if (s.logo) {
    try {
      const bytes = Uint8Array.from(atob(s.logo.split(",")[1] || ""), c => c.charCodeAt(0));
      const type = s.logo.startsWith("data:image/png") ? "png" : s.logo.startsWith("data:image/gif") ? "gif" : "jpg";
      headerParas.push(new Paragraph({ alignment: AlignmentType.CENTER, children: [new ImageRun({ type, data: bytes, transformation: { width: 64, height: 64 } })] }));
    }
    catch {
      // Logo is optional; a broken image never blocks the download
    }
  }
  headerParas.push(new Paragraph({ alignment: AlignmentType.CENTER, children: [run((s.businessName || "Your Gym Name").toUpperCase(), { bold: true, size: 40, color: "0F172A" })] }));
  if (s.address) headerParas.push(new Paragraph({ alignment: AlignmentType.CENTER, children: [run(s.address, { color: "334155" })] }));
  if (s.phone) headerParas.push(new Paragraph({ alignment: AlignmentType.CENTER, children: [run(`${L("phone")}: ${s.phone}`, { color: "334155" })] }));
  headerParas.push(new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 120, after: 60 },
    shading: { type: ShadingType.CLEAR, fill: TEAL, color: "auto" },
    children: [run(` ${formTitle(s).toUpperCase()} `, { bold: true, color: "FFFFFF", size: 24 })],
  }));

  if (s.photo) {
    children.push(new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      borders: { ...noBorders, insideHorizontal: none, insideVertical: none },
      rows: [new TableRow({
        children: [
          new TableCell({ borders: noBorders, width: { size: 82, type: WidthType.PERCENTAGE }, children: headerParas }),
          new TableCell({
            width: { size: 18, type: WidthType.PERCENTAGE },
            borders: { top: line, bottom: line, left: line, right: line },
            children: [new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 420, after: 420 }, children: [run(L("photo"), { color: "475569", size: 18 })] })],
          }),
        ],
      })],
    }));
  }
  else {
    children.push(...headerParas);
  }

  children.push(blanks([L("formNo"), L("date")]));

  children.push(heading(`1. ${L("personal")}`));
  const show = (f: string) => !(s.hidden ?? []).includes(f as never);
  children.push(blanks([L("name")]));
  if (show("dob")) children.push(blanks([L("dob")]));
  if (show("gender")) children.push(checks(L("gender"), [L("male"), L("female"), L("other")]));
  children.push(blanks(show("email") ? [L("mobile"), L("email")] : [L("mobile")]));
  if (show("address")) {
    children.push(blanks([L("address")]));
    children.push(blanks([""]));
  }

  children.push(heading(`2. ${L("membership")}`));
  const plans = s.plans.filter(p => p.name.trim() || Number(p.fee) > 0).slice(0, 6)
    .map(p => `${p.name || planDurationLabel(p.months, false)}${formFeeLabel(p.fee) ? ` (${formFeeLabel(p.fee)})` : ""}`);
  children.push(checks(L("plan"), [...plans, `${L("other")} ________`]));
  children.push(blanks([L("startDate"), L("endDate")]));
  children.push(new Paragraph({ spacing: { before: 120 }, children: [run(`${L("admissionFee")}: ${formFeeLabel(s.admissionFee) || "________"}`)] }));
  if (s.goals) children.push(checks(L("goal"), FITNESS_GOALS.map(B)));

  let n = 3;
  if (s.health) {
    children.push(heading(`${n++}. ${L("health")}`));
    children.push(new Paragraph({ spacing: { before: 60 }, children: [run(L("healthAsk"))] }));
    const rows: InstanceType<typeof TableRow>[] = [];
    for (let i = 0; i < HEALTH_CONDITIONS.length; i += 2) {
      rows.push(new TableRow({
        children: [HEALTH_CONDITIONS[i], HEALTH_CONDITIONS[i + 1]].map(c => new TableCell({
          borders: noBorders,
          width: { size: 50, type: WidthType.PERCENTAGE },
          children: [new Paragraph({ spacing: { before: 40 }, children: [run(c ? `${box} ${B(c)}` : "")] })],
        })),
      }));
    }
    children.push(new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, borders: { ...noBorders, insideHorizontal: none, insideVertical: none }, rows }));
    children.push(blanks([L("healthOther")]));
    children.push(new Paragraph({ spacing: { before: 120 }, children: [run(`${box} ${L("healthDeclare")}`)] }));
  }

  if (s.emergency) {
    children.push(heading(`${n++}. ${L("emergency")}`));
    children.push(blanks([L("emergencyName"), L("relation"), L("phone")]));
  }

  const questions = cleanQuestions(s.questions);
  if (questions.length) {
    children.push(heading(`${n++}. ${L("moreDetails")}`));
    for (const q of questions) {
      if (q.type === "text") children.push(blanks([q.label]));
      else children.push(checks(q.label, q.type === "yesno" ? [L("yes"), L("no")] : choiceOptions(q.options)));
    }
  }

  children.push(heading(`${n}. ${L("rules")}`));
  ruleLines(s.rules).slice(0, 10).forEach((r, i) => {
    children.push(new Paragraph({ spacing: { before: 40 }, indent: { left: 280, hanging: 280 }, children: [run(`${i + 1}.  ${r}`, { size: size - 1 })] }));
  });
  children.push(new Paragraph({ spacing: { before: 140 }, children: [run(`${box} ${L("consentWhatsapp")}`)] }));
  children.push(new Paragraph({ spacing: { before: 60 }, children: [run(`${box} ${L("agreeRules")}`)] }));
  children.push(new Paragraph({ spacing: { before: 120 }, children: [] }));
  children.push(blanks([L("signature"), L("date")]));

  if (s.officeUse) {
    children.push(new Paragraph({ spacing: { before: 220 }, children: [run(L("officeUse").toUpperCase(), { bold: true, color: "475569", size: 18 })] }));
    children.push(blanks([L("receiptNo"), L("amountPaid")]));
    children.push(blanks([L("mode"), L("staffSign")]));
  }

  children.push(new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: tight ? 120 : 200 },
    children: [run("Free form from memberbook.in · Let members fill it on their phone and get fee reminders on WhatsApp", { color: "64748B", size: 16 })],
  }));

  const doc = new Document({
    creator: "memberbook.in",
    title: `${s.businessName || "Gym"} membership form`,
    sections: [{ properties: { page: { margin: { top: tight ? 560 : 720, bottom: tight ? 480 : 720, left: 800, right: 800 } } }, children }],
  });
  const blob = await Packer.toBlob(doc);
  saveBlob(blob, formFileName(s, "docx"));
}

/** Count a use of the free tool (no personal data). Never throws. */
export function trackFormToolEvent(action: string) {
  try {
    fetch("/api/tool-events", {
      method: "POST",
      keepalive: true,
      headers: { "Content-Type": "text/plain" },
      body: JSON.stringify({ tool: "membership_form", action }),
    }).catch(() => {});
  }
  catch {
    // ignore
  }
}
