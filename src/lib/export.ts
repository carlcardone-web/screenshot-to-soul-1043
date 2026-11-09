import type { ResumeContent } from "@/lib/resume";

// Single-column, ATS-safe exports: no tables, no columns, standard headings, plain bullets.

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

export async function exportPdf(r: ResumeContent, h: ExportHeader, jobTitle: string) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const margin = 56;
  const width = doc.internal.pageSize.getWidth() - margin * 2;
  const pageH = doc.internal.pageSize.getHeight();
  let y = margin;
  const ensure = (h: number) => {
    if (y + h > pageH - margin) {
      doc.addPage();
      y = margin;
    }
  };
  const write = (text: string, size: number, style: "normal" | "bold" = "normal", indent = 0, gap = 4) => {
    doc.setFont("helvetica", style);
    doc.setFontSize(size);
    const lines = doc.splitTextToSize(text, width - indent) as string[];
    for (const line of lines) {
      ensure(size * 1.3);
      doc.text(line, margin + indent, y + size);
      y += size * 1.3;
    }
    y += gap;
  };

  write(h.name || "Resume", 18, "bold", 0, 2);
  if (h.headline) write(h.headline, 11);
  if (h.contact) write(h.contact, 10);
  if (r.summary) {
    y += 6;
    write("Summary", 12, "bold");
    write(r.summary.text, 10.5);
  }
  for (const s of r.sections) {
    y += 6;
    write(s.heading, 12, "bold");
    for (const b of s.bullets) write(`•  ${b.text}`, 10.5, "normal", 0, 2);
  }
  download(doc.output("blob"), `${fileBase(h, jobTitle)}.pdf`);
}

export async function exportDocx(r: ResumeContent, h: ExportHeader, jobTitle: string) {
  const { Document, Packer, Paragraph, HeadingLevel, TextRun } = await import("docx");
  const children = [
    new Paragraph({ heading: HeadingLevel.TITLE, children: [new TextRun(h.name || "Resume")] }),
    ...(h.headline ? [new Paragraph({ children: [new TextRun(h.headline)] })] : []),
    ...(h.contact ? [new Paragraph({ children: [new TextRun(h.contact)] })] : []),
  ];
  if (r.summary) {
    children.push(new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun("Summary")] }));
    children.push(new Paragraph({ children: [new TextRun(r.summary.text)] }));
  }
  for (const s of r.sections) {
    children.push(new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun(s.heading)] }));
    for (const b of s.bullets) children.push(new Paragraph({ bullet: { level: 0 }, children: [new TextRun(b.text)] }));
  }
  const doc = new Document({
    styles: { default: { document: { run: { font: "Calibri", size: 22 } } } },
    sections: [{ children }],
  });
  download(await Packer.toBlob(doc), `${fileBase(h, jobTitle)}.docx`);
}
