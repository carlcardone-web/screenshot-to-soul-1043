import { createFileRoute } from "@tanstack/react-router";
import { CareerEditor } from "@/components/career-editor";
import { PreferencesCard } from "@/components/preferences-card";
import { useState } from "react";
import { WorkConsultation } from "@/components/work-consultation";

export const Route = createFileRoute("/_app/career")({
  head: () => ({
    meta: [
      { title: "Career entries — Pathfinder" },
      {
        name: "description",
        content: "Your career entries: the single source of truth for every resume.",
      },
      { property: "og:title", content: "Career entries — Pathfinder" },
      { property: "og:description", content: "The single source of truth for every resume." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CareerPage,
});

function CareerPage() {
  const [revision, setRevision] = useState(0);
  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1>Career entries</h1>
          <p className="mt-2 text-muted-foreground">Every resume line is built only from these.</p>
        </div>
        <WorkConsultation onSaved={() => setRevision((r) => r + 1)} />
      </div>
      <PreferencesCard />
      <CareerEditor refreshKey={revision} />
    </div>
  );
}
