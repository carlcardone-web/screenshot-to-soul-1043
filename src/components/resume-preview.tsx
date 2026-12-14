import { Fragment, type ReactNode } from "react";
import { InlineEdit } from "@/components/inline-edit";
import type { ResumeBullet, ResumeContent } from "@/lib/resume";
import type { ExportHeader } from "@/lib/export";
import { buildResumeLayout, isSideSection, RESUME_TEMPLATES, type ResumeSource, type ResumeTemplate } from "@/lib/resume-layout";

type Section = ReturnType<typeof buildResumeLayout>[number];

export function ResumePreview({ content, header, entries, template, renderBullet, renderHeading, editField, active = false }: {
  content: ResumeContent;
  header: ExportHeader;
  entries: ResumeSource[];
  template: ResumeTemplate;
  renderBullet: (bullet: ResumeBullet, plain?: boolean, heading?: string) => ReactNode;
  renderHeading?: (label: string, base: string) => ReactNode;
  active?: boolean;
  /** When set, header and entry fields become click-to-edit; key is `name|headline|contact` or `${entryId}.title|organisation|period`. */
  editField?: ((key: string, value: string, original: string) => void) | undefined;
}) {
  const ed = (key: string, value: string, original: string, label: string) => (
    <InlineEdit value={value} label={label} onCommit={editField ? (next) => editField(key, next, original) : undefined} />
  );
  const sections = buildResumeLayout(content, entries);
  const renderSection = (section: Section, index: number) => (
    <section key={`${index}-${section.heading}`} className="resume-section">
      <h4 className="resume-section-title">{renderHeading ? renderHeading(section.heading, section.base) : section.heading}</h4>
      {section.groups.map((group, groupIndex) => (
        <div key={group.source?.id ?? groupIndex} className={`resume-entry ${group.source ? "resume-entry-structured" : ""}`}>
          {group.source && <div className="resume-entry-heading">
            <div><h5 className="resume-role">{ed(`${group.source.id}.title`, group.source.title, entries.find((e) => e.id === group.source?.id)?.title ?? group.source.title, "Role title")}</h5>{(group.source.organisation || editField) && <p className="resume-company">{ed(`${group.source.id}.organisation`, group.source.organisation ?? "", entries.find((e) => e.id === group.source?.id)?.organisation ?? "", "Company")}</p>}</div>
            {(group.period || editField) && <p className="resume-dates">{ed(`${group.source.id}.period`, group.period, (() => { const e = entries.find((x) => x.id === group.source?.id); return e ? [e.period_start, e.period_end].filter(Boolean).join(" – ") : ""; })(), "Dates")}</p>}
          </div>}
          {group.bullets.length > 0 && <ul className="resume-bullets">{group.bullets.map((bullet, i) => <Fragment key={i}>{renderBullet(bullet, false, section.base)}</Fragment>)}</ul>}
        </div>
      ))}
    </section>
  );
  const summary = content.summary && <section className="resume-section"><h4 className="resume-section-title">Summary</h4>{renderBullet(content.summary, true, "Summary")}</section>;
  const head = (
    <header className="resume-header">
      <div className="resume-name">{ed("name", header.name || "Resume", header.name, "Name")}</div>
      {header.headline && <p className="resume-headline">{ed("headline", header.headline, header.headline, "Target job title")}</p>}
      {header.contact && <p className="resume-contact">{ed("contact", header.contact, header.contact, "Contact")}</p>}
    </header>
  );
  const sheetClass = `resume-sheet resume-${template} beam ${active ? "beam-active" : ""}`;
  const label = `${RESUME_TEMPLATES[template].label} resume preview`;

  if (template === "sidebar") {
    const side = sections.filter((s) => isSideSection(s.heading));
    const main = sections.filter((s) => !isSideSection(s.heading));
    return (
      <article aria-label={label} className={sheetClass}>
        <aside className="resume-side">
          <div className="resume-name">{ed("name", header.name || "Resume", header.name, "Name")}</div>
          {side.map(renderSection)}
        </aside>
        <div className="resume-main">
          <header className="resume-header">
            {header.headline && <p className="resume-headline">{ed("headline", header.headline, header.headline, "Target job title")}</p>}
            {header.contact && <p className="resume-contact">{ed("contact", header.contact, header.contact, "Contact")}</p>}
          </header>
          {summary}
          {main.map(renderSection)}
        </div>
      </article>
    );
  }

  return (
    <article aria-label={label} className={sheetClass}>
      {head}
      {summary}
      {sections.map(renderSection)}
    </article>
  );
}
