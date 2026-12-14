import { Fragment, type ReactNode } from "react";
import type { ResumeBullet, ResumeContent } from "@/lib/resume";
import type { ExportHeader } from "@/lib/export";
import { buildResumeLayout, isSideSection, RESUME_TEMPLATES, type ResumeSource, type ResumeTemplate } from "@/lib/resume-layout";

type Section = ReturnType<typeof buildResumeLayout>[number];

export function ResumePreview({ content, header, entries, template, renderBullet, renderHeading, active = false }: {
  content: ResumeContent;
  header: ExportHeader;
  entries: ResumeSource[];
  template: ResumeTemplate;
  renderBullet: (bullet: ResumeBullet, plain?: boolean, heading?: string) => ReactNode;
  renderHeading?: (label: string, base: string) => ReactNode;
  active?: boolean;
}) {
  const sections = buildResumeLayout(content, entries);
  const renderSection = (section: Section, index: number) => (
    <section key={`${index}-${section.heading}`} className="resume-section">
      <h4 className="resume-section-title">{renderHeading ? renderHeading(section.heading, section.base) : section.heading}</h4>
      {section.groups.map((group, groupIndex) => (
        <div key={group.source?.id ?? groupIndex} className={`resume-entry ${group.source ? "resume-entry-structured" : ""}`}>
          {group.source && <div className="resume-entry-heading">
            <div><h5 className="resume-role">{group.source.title}</h5>{group.source.organisation && <p className="resume-company">{group.source.organisation}</p>}</div>
            {group.period && <p className="resume-dates">{group.period}</p>}
          </div>}
          {group.bullets.length > 0 && <ul className="resume-bullets">{group.bullets.map((bullet, i) => <Fragment key={i}>{renderBullet(bullet, false, section.base)}</Fragment>)}</ul>}
        </div>
      ))}
    </section>
  );
  const summary = content.summary && <section className="resume-section"><h4 className="resume-section-title">Summary</h4>{renderBullet(content.summary, true, "Summary")}</section>;
  const head = (
    <header className="resume-header">
      <div className="resume-name">{header.name || "Resume"}</div>
      {header.headline && <p className="resume-headline">{header.headline}</p>}
      {header.contact && <p className="resume-contact">{header.contact}</p>}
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
          <div className="resume-name">{header.name || "Resume"}</div>
          {side.map(renderSection)}
        </aside>
        <div className="resume-main">
          <header className="resume-header">
            {header.headline && <p className="resume-headline">{header.headline}</p>}
            {header.contact && <p className="resume-contact">{header.contact}</p>}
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
