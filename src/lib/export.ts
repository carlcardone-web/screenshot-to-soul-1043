import type { ResumeContent } from "@/lib/resume";
import { buildResumeLayout, RESUME_TEMPLATES, type ResumeSource, type ResumeTemplate } from "@/lib/resume-layout";

export type ExportHeader = { name: string; headline?: string | null; contact?: string | null };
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

export async function exportPdf(r: ResumeContent, h: ExportHeader, jobTitle: string, template: ResumeTemplate = "classic", entries: ResumeSource[] = []) {
  const { jsPDF } = await import("jspdf");
  const config = RESUME_TEMPLATES[template];
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const margin = 48;
  const width = doc.internal.pageSize.getWidth() - margin * 2;
  const pageH = doc.internal.pageSize.getHeight();
  let y = margin;
  const ensure = (height: number) => {
    if (y + height > pageH - margin) { doc.addPage(); y = margin; }
  };
  const write = (text: string, size: number, style: "normal" | "bold" = "normal", indent = 0, gap = 4, available = width - indent) => {
    doc.setFont(config.pdfFont, style);
    doc.setFontSize(size);
    const lines = doc.splitTextToSize(text, available) as string[];
    for (const line of lines) {
      ensure(size * 1.4);
      doc.text(line, margin + indent, y + size);
      y += size * 1.4;
    }
    y += gap;
  };
  const section = (title: string) => {
    ensure(60);
    y += config.sectionGap;
    write(title, 11, "bold", 0, 4);
    if (template === "modern") {
      doc.setLineWidth(0.4);
      doc.line(margin, y, margin + width, y);
      y += 7;
    }
  };
  write(h.name || "Resume", template === "classic" ? 24 : 26, "bold", 0, 3);
  if (h.headline) write(h.headline, 11);
  if (h.contact) write(h.contact, 9);
  if (r.summary) { section("Summary"); write(r.summary.text, config.bodySize); }
  for (const s of buildResumeLayout(r, entries)) {
    section(s.heading);
    for (const group of s.groups) {
      if (group.source) {
        doc.setFont(config.pdfFont, "normal"); doc.setFontSize(9);
        const dateWidth = group.period ? Math.min(width * 0.4, doc.getTextWidth(group.period) + 18) : 0;
        const dateLines = group.period ? doc.splitTextToSize(group.period, Math.max(dateWidth - 12, 1)) as string[] : [];
        doc.setFont(config.pdfFont, "bold"); doc.setFontSize(11);
        const titleLines = doc.splitTextToSize(group.source.title, width - dateWidth) as string[];
        ensure(Math.max(titleLines.length * 15.4, dateLines.length * 12.6) + 36);
        const top = y;
        write(group.source.title, 11, "bold", 0, 2, width - dateWidth);
        doc.setFont(config.pdfFont, "normal"); doc.setFontSize(9);
        dateLines.forEach((line, index) => doc.text(line, margin + width, top + 11 + index * 12.6, { align: "right" }));
        y = Math.max(y, top + dateLines.length * 12.6 + 2);
        if (group.source.organisation) write(group.source.organisation, 10, "normal", 0, 5);
      }
      for (const bullet of group.bullets) write(`•  ${bullet.text}`, config.bodySize, "normal", 8, 3);
      y += template === "modern" ? 9 : 6;
    }
  }
  download(doc.output("blob"), `${fileBase(h, jobTitle)}-${template}.pdf`);
}

export async function exportDocx(r: ResumeContent, h: ExportHeader, jobTitle: string, template: ResumeTemplate = "classic", entries: ResumeSource[] = []) {
  const { Document, Packer, Paragraph, TextRun, TabStopType, BorderStyle } = await import("docx");
  const config = RESUME_TEMPLATES[template];
  const children = [
    new Paragraph({ children: [new TextRun({ text: h.name || "Resume", bold: true, size: 48 })], spacing: { after: 100 } }),
    ...(h.headline ? [new Paragraph({ text: h.headline, spacing: { after: 60 } })] : []),
    ...(h.contact ? [new Paragraph({ children: [new TextRun({ text: h.contact, size: 18 })], spacing: { after: 100 } })] : []),
  ];
  const section = (heading: string) => new Paragraph({
    children: [new TextRun({ text: heading, bold: true, size: 22 })],
    keepNext: true,
    spacing: { before: config.sectionGap * 20, after: 100 },
    ...(template === "modern" ? { border: { bottom: { style: BorderStyle.SINGLE, size: 4, space: 5 } } } : {}),
  });
  if (r.summary) { children.push(section("Summary"), new Paragraph({ text: r.summary.text, spacing: { after: 100, line: 280 } })); }
  for (const s of buildResumeLayout(r, entries)) {
    children.push(section(s.heading));
    for (const group of s.groups) {
      if (group.source) {
        children.push(new Paragraph({
          children: [new TextRun({ text: group.source.title, bold: true }), ...(group.period ? [new TextRun({ text: `\t${group.period}`, size: 18 })] : [])],
          tabStops: [{ type: TabStopType.RIGHT, position: 9986 }],
          keepNext: true, spacing: { before: 140, after: 40 },
        }));
        if (group.source.organisation) children.push(new Paragraph({ text: group.source.organisation, keepNext: true, spacing: { after: 80 } }));
      }
      for (const b of group.bullets) children.push(new Paragraph({ bullet: { level: 0 }, text: b.text, spacing: { after: 80, line: 280 } }));
    }
  }
  const doc = new Document({
    styles: { default: { document: { run: { font: config.font, size: 21 } } } },
    sections: [{ properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 960, bottom: 960, left: 960, right: 960 } } }, children }],
  });
  download(await Packer.toBlob(doc), `${fileBase(h, jobTitle)}-${template}.docx`);
}
