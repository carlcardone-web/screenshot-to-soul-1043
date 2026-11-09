import { Fragment, type ReactNode } from "react";
import type { ResumeBullet, ResumeContent } from "@/lib/resume";
import type { ExportHeader } from "@/lib/export";
import { buildResumeLayout, RESUME_TEMPLATES, type ResumeSource, type ResumeTemplate } from "@/lib/resume-layout";

export function ResumePreview({ content, header, entries, template, renderBullet, active = false }: {
  content: ResumeContent;
  header: ExportHeader;
  entries: ResumeSource[];
  template: ResumeTemplate;
  renderBullet: (bullet: ResumeBullet, plain?: boolean) => ReactNode;
  active?: boolean;
}) {
  return (
    <article aria-label={`${RESUME_TEMPLATES[template].label} resume preview`} className={`resume-sheet resume-${template} beam ${active ? "beam-active" : ""}`}>
      <header className="resume-header">
        <div className="resume-name">{header.name || "Resume"}</div>
        {header.headline && <p className="resume-headline">{header.headline}</p>}
        {header.contact && <p className="resume-contact">{header.contact}</p>}
      </header>
      {content.summary && <section className="resume-section"><h4 className="resume-section-title">Summary</h4>{renderBullet(content.summary, true)}</section>}
      {buildResumeLayout(content, entries).map((section, index) => (
        <section key={`${index}-${section.heading}`} className="resume-section">
          <h4 className="resume-section-title">{section.heading}</h4>
          {section.groups.map((group, groupIndex) => (
            <div key={group.source?.id ?? groupIndex} className={`resume-entry ${group.source ? "resume-entry-structured" : ""}`}>
              {group.source && <div className="resume-entry-heading">
                <div><h5 className="resume-role">{group.source.title}</h5>{group.source.organisation && <p className="resume-company">{group.source.organisation}</p>}</div>
                {group.period && <p className="resume-dates">{group.period}</p>}
              </div>}
              {group.bullets.length > 0 && <ul className="resume-bullets">{group.bullets.map((bullet, i) => <Fragment key={i}>{renderBullet(bullet)}</Fragment>)}</ul>}
            </div>
          ))}
        </section>
      ))}
    </article>
  );
}