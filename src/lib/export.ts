import type { ResumeContent } from "@/lib/resume";
import { buildResumeLayout, isSideSection, resumeHeadline, RESUME_TEMPLATES, type ResumeSource, type ResumeTemplate } from "@/lib/resume-layout";

export type ExportHeader = { name: string; headline?: string | null; contact?: string | null };
type Rgb = [number, number, number];
type Layout = ReturnType<typeof buildResumeLayout>;

const fileBase = (h: ExportHeader, jobTitle: string) =>
  `${h.name || "resume"}-${jobTitle}`.replace(/[^a-z0-9]+/gi, "-").replace(/-+$/, "").toLowerCase();
function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Resolve a semantic CSS colour token to exportable sRGB.
function tokenRgb(name: string): Rgb {
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const ctx = document.createElement("canvas").getContext("2d");
  if (!ctx || !value) return [0, 0, 0];
  ctx.fillStyle = value;
  ctx.fillRect(0, 0, 1, 1);
  const d = ctx.getImageData(0, 0, 1, 1).data;
  return [d[0] ?? 0, d[1] ?? 0, d[2] ?? 0];
}
const hex = (c: Rgb) => c.map((v) => v.toString(16).padStart(2, "0")).join("");

export async function exportPdf(r: ResumeContent, h: ExportHeader, jobTitle: string, template: ResumeTemplate = "classic", entries: ResumeSource[] = []) {
  const { jsPDF } = await import("jspdf");
  const config = RESUME_TEMPLATES[template];
  const gutterStyle = template === "contemporary" || template === "timeline";
  const accent: Rgb | null = template === "contemporary" ? tokenRgb("--resume-accent")
    : template === "timeline" ? tokenRgb("--resume-ink")
    : template === "sidebar" ? tokenRgb("--resume-link") : null;
  const ink = tokenRgb("--resume-ink");
  const navy = tokenRgb("--resume-navy");
  const light = tokenRgb("--resume-ink-foreground");
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 48;
  const railW = template === "timeline" ? 100 : template === "sidebar" ? 190 : 0;
  const mainX = template === "timeline" ? railW + 24 : template === "sidebar" ? railW + 28 : margin;
  let x = mainX;
  let w = pageW - mainX - (template === "sidebar" ? 36 : margin);
  let y = margin;
  let color: Rgb = [0, 0, 0];
  const setColor = (c: Rgb) => { color = c; doc.setTextColor(c[0], c[1], c[2]); };
  const decorate = () => {
    if (!railW) return;
    const c = template === "timeline" ? ink : navy;
    doc.setFillColor(c[0], c[1], c[2]);
    doc.rect(0, 0, railW, pageH, "F");
  };
  decorate();
  const ensure = (height: number) => {
    if (y + height > pageH - margin) {
      doc.addPage(); decorate(); y = margin;
      doc.setTextColor(color[0], color[1], color[2]);
    }
  };
  const write = (text: string, size: number, style: "normal" | "bold" | "italic" = "normal", indent = 0, gap = 4, available = w - indent) => {
    doc.setFont(config.pdfFont, style);
    doc.setFontSize(size);
    const lines = doc.splitTextToSize(text, available) as string[];
    for (const line of lines) {
      ensure(size * 1.4);
      doc.text(line, x + indent, y + size);
      y += size * 1.4;
    }
    y += gap;
  };
  const spaced = (text: string, size: number, space: number, style: "normal" | "bold" = "normal", center = false) => {
    doc.setFont(config.pdfFont, style); doc.setFontSize(size);
    const t = text.toUpperCase();
    const tw = doc.getTextWidth(t) + space * (t.length - 1);
    ensure(size * 1.5);
    doc.text(t, center ? x + (w - tw) / 2 : x, y + size, { charSpace: space });
    y += size * 1.5;
  };
  const rule = (lineColor: Rgb = [200, 200, 205]) => {
    doc.setDrawColor(lineColor[0], lineColor[1], lineColor[2]);
    doc.setLineWidth(0.5);
    doc.line(x, y, x + w, y);
    y += 7;
  };
  const section = (title: string) => {
    ensure(60);
    y += config.sectionGap;
    if (template === "elegant") { spaced(title, 12, 2.4, "bold"); y += 4; return; }
    if (accent) setColor(accent);
    write(template === "sidebar" ? title.toUpperCase() : title, gutterStyle ? 13 : 11, "bold", 0, 4);
    setColor([0, 0, 0]);
    if (template !== "classic") rule();
  };
  const renderGroups = (s: Layout[number], side = false) => {
    for (const group of s.groups) {
      if (gutterStyle && group.source && !side) {
        const gutter = template === "timeline" ? 14 : 100;
        doc.setFont(config.pdfFont, "bold"); doc.setFontSize(11);
        const titles = doc.splitTextToSize(group.source.title, w - gutter) as string[];
        ensure(titles.length * 15.4 + 40);
        const top = y;
        if (template === "timeline") {
          doc.setFillColor(ink[0], ink[1], ink[2]);
          doc.circle(x + 3, top + 7, 3, "F");
        }
        write(group.source.title, 11, "bold", gutter);
        doc.setFont(config.pdfFont, "bold"); doc.setFontSize(9);
        if (template === "timeline") {
          doc.setTextColor(light[0], light[1], light[2]);
          const dates = doc.splitTextToSize(group.period, railW - 16) as string[];
          dates.forEach((line, i) => doc.text(line, railW - 8, top + 11 + i * 12.6, { align: "right" }));
          doc.setTextColor(color[0], color[1], color[2]);
        } else {
          const dates = doc.splitTextToSize(group.period, gutter - 14) as string[];
          dates.forEach((line, i) => doc.text(line, x, top + 11 + i * 12.6));
          y = Math.max(y, top + dates.length * 12.6 + 4);
        }
        if (group.source.organisation) write(group.source.organisation, 10, "italic", gutter, 5);
        for (const bullet of group.bullets) write(`•  ${bullet.text}`, config.bodySize, "normal", gutter + 8, 3);
        y += 8;
        continue;
      }
      if (group.source && side) {
        write(group.source.title, 10.5, "bold", 0, 1);
        const meta = [group.source.organisation, group.period].filter(Boolean).join(" · ");
        if (meta) write(meta, 9, "normal", 0, 3);
      } else if (group.source) {
        doc.setFont(config.pdfFont, "normal"); doc.setFontSize(9);
        const dateWidth = group.period ? Math.min(w * 0.4, doc.getTextWidth(group.period) + 18) : 0;
        const dateLines = group.period ? doc.splitTextToSize(group.period, Math.max(dateWidth - 12, 1)) as string[] : [];
        doc.setFont(config.pdfFont, "bold"); doc.setFontSize(11);
        const titleLines = doc.splitTextToSize(group.source.title, w - dateWidth) as string[];
        ensure(Math.max(titleLines.length * 15.4, dateLines.length * 12.6) + 36);
        const top = y;
        write(group.source.title, 11, "bold", 0, 2, w - dateWidth);
        doc.setFont(config.pdfFont, "normal"); doc.setFontSize(9);
        dateLines.forEach((line, index) => doc.text(template === "elegant" ? line.toUpperCase() : line, x + w, top + 11 + index * 12.6, { align: "right" }));
        y = Math.max(y, top + dateLines.length * 12.6 + 2);
        if (group.source.organisation) {
          if (template === "sidebar" && accent) setColor(accent);
          write(group.source.organisation, 10, "normal", 0, 5);
          setColor([0, 0, 0]);
        }
      }
      for (const bullet of group.bullets) write(`•  ${bullet.text}`, side ? 9.5 : config.bodySize, "normal", 8, 3);
      y += template === "modern" || template === "elegant" ? 9 : 6;
    }
  };

  const layout = buildResumeLayout(r, entries);
  const headline = resumeHeadline(jobTitle);

  if (template === "sidebar") {
    // Side column on the first page: name plus reference sections.
    x = 24; w = railW - 44; y = margin;
    setColor(light);
    write((h.name || "Resume").toUpperCase(), 20, "bold", 0, 10);
    for (const s of layout.filter((item) => isSideSection(item.heading))) {
      ensure(40); y += 10;
      write(s.heading.toUpperCase(), 11, "bold", 0, 2);
      doc.setDrawColor(light[0], light[1], light[2]); doc.setLineWidth(0.5); doc.line(x, y, x + w, y); y += 7;
      renderGroups(s, true);
    }
    doc.setPage(1);
    x = mainX; w = pageW - mainX - 36; y = margin;
    setColor(accent ?? [0, 0, 0]);
    write(headline, 16, "normal", 0, 4);
    setColor([0, 0, 0]);
    if (h.contact) write(h.contact, 9);
  } else if (template === "elegant") {
    rule([60, 60, 60]); y += 18;
    spaced(h.name || "Resume", 24, 5, "normal", true);
    y += 4;
    setColor([110, 110, 120]); spaced(headline, 10, 3, "normal", true); setColor([0, 0, 0]);
    if (h.contact) { doc.setFontSize(9); doc.text(h.contact, x + w / 2, y + 9, { align: "center", maxWidth: w }); y += 18; }
    y += 10; rule([60, 60, 60]);
  } else {
    if (accent) setColor(accent);
    write(h.name || "Resume", template === "classic" ? 24 : 26, "bold", 0, 3);
    write(headline, 11);
    setColor([0, 0, 0]);
    if (h.contact) write(h.contact, 9);
  }
  if (r.summary) { section("Summary"); write(r.summary.text, config.bodySize); }
  for (const s of layout) {
    if (template === "sidebar" && isSideSection(s.heading)) continue;
    section(s.heading);
    renderGroups(s);
  }
  download(doc.output("blob"), `${fileBase(h, jobTitle)}-${template}.pdf`);
}

export async function exportDocx(r: ResumeContent, h: ExportHeader, jobTitle: string, template: ResumeTemplate = "classic", entries: ResumeSource[] = []) {
  const { Document, Packer, Paragraph, TextRun, TabStopType, BorderStyle, AlignmentType, Table, TableRow, TableCell, WidthType, ShadingType } = await import("docx");
  type P = InstanceType<typeof Paragraph>;
  const config = RESUME_TEMPLATES[template];
  const gutterStyle = template === "contemporary" || template === "timeline";
  const accentColor = template === "contemporary" ? hex(tokenRgb("--resume-accent"))
    : template === "timeline" ? hex(tokenRgb("--resume-ink"))
    : template === "sidebar" ? hex(tokenRgb("--resume-link")) : undefined;
  const accentRun = accentColor ? { color: accentColor } : {};
  const elegant = template === "elegant";
  const sidebar = template === "sidebar";
  const light = hex(tokenRgb("--resume-ink-foreground"));
  const headline = resumeHeadline(jobTitle);
  const layout = buildResumeLayout(r, entries);

  const section = (heading: string, side = false) => new Paragraph({
    children: [new TextRun({
      text: elegant || sidebar ? heading.toUpperCase() : heading, bold: !sidebar, size: gutterStyle ? 26 : sidebar ? 24 : 22,
      ...(elegant ? { characterSpacing: 60 } : {}), ...(side ? { color: light } : accentRun),
    })],
    keepNext: true,
    spacing: { before: config.sectionGap * 20, after: 100 },
    ...(template !== "classic" ? { border: { bottom: { style: BorderStyle.SINGLE, size: 4, space: 5, ...(side ? { color: light } : {}) } } } : {}),
  });

  const groups = (s: Layout[number], out: P[], side = false) => {
    const runColor = side ? { color: light } : {};
    for (const group of s.groups) {
      if (group.source && side) {
        out.push(new Paragraph({ children: [new TextRun({ text: group.source.title, bold: true, ...runColor })], spacing: { before: 100, after: 20 } }));
        const meta = [group.source.organisation, group.period].filter(Boolean).join(" · ");
        if (meta) out.push(new Paragraph({ children: [new TextRun({ text: meta, size: 18, ...runColor })], spacing: { after: 60 } }));
      } else if (group.source) {
        const tabPos = gutterStyle ? 2000 : sidebar ? 6400 : 9986;
        out.push(new Paragraph({
          children: gutterStyle
            ? [new TextRun({ text: `${group.period}\t`, size: 18, bold: true }), new TextRun({ text: group.source.title, bold: true })]
            : [new TextRun({ text: group.source.title, bold: !sidebar, size: sidebar ? 24 : 21 }), ...(group.period ? [new TextRun({ text: `\t${elegant ? group.period.toUpperCase() : group.period}`, size: 18 })] : [])],
          tabStops: [{ type: gutterStyle ? TabStopType.LEFT : TabStopType.RIGHT, position: tabPos }],
          keepNext: true, spacing: { before: 140, after: 40 },
        }));
        if (group.source.organisation) out.push(new Paragraph({
          children: [new TextRun({ text: group.source.organisation, italics: gutterStyle, ...(sidebar ? accentRun : elegant ? { color: "6E6E78" } : {}) })],
          ...(gutterStyle ? { indent: { left: 2000 } } : {}), keepNext: true, spacing: { after: 80 },
        }));
      }
      for (const b of group.bullets) out.push(new Paragraph({
        bullet: { level: 0 }, ...(gutterStyle && group.source ? { indent: { left: 2240, hanging: 240 } } : {}),
        children: [new TextRun({ text: b.text, ...runColor, ...(side ? { size: 19 } : {}) })], spacing: { after: 80, line: 280 },
      }));
    }
  };

  const page = { size: { width: 11906, height: 16838 }, margin: { top: 960, bottom: 960, left: 960, right: 960 } };
  let children: (P | InstanceType<typeof Table>)[];

  if (sidebar) {
    const side: P[] = [new Paragraph({ children: [new TextRun({ text: (h.name || "Resume").toUpperCase(), size: 40, color: light })], spacing: { after: 200 } })];
    const main: P[] = [new Paragraph({ children: [new TextRun({ text: headline, size: 32, ...accentRun })], spacing: { after: 60 } })];
    if (h.contact) main.push(new Paragraph({ children: [new TextRun({ text: h.contact, size: 18 })], spacing: { after: 100 } }));
    if (r.summary) main.push(section("Summary"), new Paragraph({ text: r.summary.text, spacing: { after: 100, line: 280 } }));
    for (const s of layout) {
      if (isSideSection(s.heading)) { side.push(section(s.heading, true)); groups(s, side, true); }
      else { main.push(section(s.heading)); groups(s, main); }
    }
    const none = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
    const borders = { top: none, bottom: none, left: none, right: none };
    children = [new Table({
      width: { size: 9986, type: WidthType.DXA }, columnWidths: [3300, 6686], borders: { ...borders, insideHorizontal: none, insideVertical: none },
      rows: [new TableRow({ children: [
        new TableCell({ width: { size: 3300, type: WidthType.DXA }, borders, shading: { fill: hex(tokenRgb("--resume-navy")), type: ShadingType.CLEAR, color: "auto" }, margins: { top: 240, bottom: 240, left: 240, right: 240 }, children: side }),
        new TableCell({ width: { size: 6686, type: WidthType.DXA }, borders, margins: { top: 240, bottom: 240, left: 320, right: 120 }, children: main }),
      ] })],
    })];
  } else {
    const out: P[] = elegant ? [
      new Paragraph({ border: { top: { style: BorderStyle.SINGLE, size: 6, space: 18 } }, alignment: AlignmentType.CENTER, children: [new TextRun({ text: (h.name || "Resume").toUpperCase(), size: 52, characterSpacing: 120 })], spacing: { before: 200, after: 120 } }),
      new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: headline.toUpperCase(), size: 20, characterSpacing: 80, color: "6E6E78" })], spacing: { after: 80 } }),
      new Paragraph({ alignment: AlignmentType.CENTER, border: { bottom: { style: BorderStyle.SINGLE, size: 6, space: 18 } }, children: [new TextRun({ text: h.contact ?? "", size: 18 })], spacing: { after: 200 } }),
    ] : [
      new Paragraph({ children: [new TextRun({ text: h.name || "Resume", bold: true, size: 48, ...accentRun })], spacing: { after: 100 } }),
      new Paragraph({ children: [new TextRun({ text: headline, ...accentRun })], spacing: { after: 60 } }),
      ...(h.contact ? [new Paragraph({ children: [new TextRun({ text: h.contact, size: 18 })], spacing: { after: 100 } })] : []),
    ];
    if (r.summary) out.push(section("Summary"), new Paragraph({ text: r.summary.text, spacing: { after: 100, line: 280 } }));
    for (const s of layout) { out.push(section(s.heading)); groups(s, out); }
    children = out;
  }

  const doc = new Document({
    styles: { default: { document: { run: { font: config.font, size: 21 } } } },
    sections: [{ properties: { page }, children }],
  });
  download(await Packer.toBlob(doc), `${fileBase(h, jobTitle)}-${template}.docx`);
}

// ---------- Cover letter ----------
type Letter = import("@/lib/cover-letter").CoverLetterContent;
const letterBlocks = (c: Letter) => [c.opening, ...c.body.map((p) => p.text), c.motivation, c.closing].filter(Boolean);
const letterDate = () => new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

export async function exportLetterPdf(c: Letter, h: ExportHeader, jobTitle: string, company?: string | null) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), M = 64, width = W - M * 2;
  let y = M;
  const write = (text: string, opts: { size?: number; bold?: boolean; gap?: number } = {}) => {
    doc.setFont("helvetica", opts.bold ? "bold" : "normal").setFontSize(opts.size ?? 11);
    for (const line of doc.splitTextToSize(text, width) as string[]) {
      if (y > H - M) { doc.addPage(); y = M; }
      doc.text(line, M, y); y += (opts.size ?? 11) * 1.45;
    }
    y += opts.gap ?? 10;
  };
  write(h.name || "", { size: 16, bold: true, gap: 0 });
  if (h.contact) write(h.contact, { size: 10, gap: 0 });
  y += 14;
  write(letterDate(), { size: 10, gap: 4 });
  write([`Re: ${jobTitle}`, company].filter(Boolean).join(" — "), { size: 10, bold: true, gap: 16 });
  write(c.greeting);
  for (const b of letterBlocks(c)) write(b);
  for (const line of c.signoff.split("\n")) write(line, { gap: 0 });
  download(doc.output("blob"), `${fileBase(h, jobTitle)}-cover-letter.pdf`);
}

export async function exportLetterDocx(c: Letter, h: ExportHeader, jobTitle: string, company?: string | null) {
  const { Document, Packer, Paragraph, TextRun } = await import("docx");
  const p = (text: string, o: { bold?: boolean; size?: number; after?: number } = {}) =>
    new Paragraph({ spacing: { after: o.after ?? 200, line: 300 }, children: [new TextRun({ text, bold: o.bold ?? false, size: o.size ?? 22, font: "Arial" })] });
  const doc = new Document({
    sections: [{
      properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1300, right: 1300, bottom: 1300, left: 1300 } } },
      children: [
        p(h.name || "", { bold: true, size: 32, after: 40 }),
        ...(h.contact ? [p(h.contact, { size: 20, after: 320 })] : []),
        p(letterDate(), { size: 20, after: 80 }),
        p([`Re: ${jobTitle}`, company].filter(Boolean).join(" — "), { bold: true, size: 20, after: 320 }),
        p(c.greeting),
        ...letterBlocks(c).map((b) => p(b)),
        ...c.signoff.split("\n").map((l) => p(l, { after: 0 })),
      ],
    }],
  });
  download(await Packer.toBlob(doc), `${fileBase(h, jobTitle)}-cover-letter.docx`);
}
