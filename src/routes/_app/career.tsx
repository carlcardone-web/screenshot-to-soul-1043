import { createFileRoute } from "@tanstack/react-router";
import { CareerEditor } from "@/components/career-editor";
import { PreferencesCard } from "@/components/preferences-card";

export const Route = createFileRoute("/_app/career")({
  head: () => ({
    meta: [
      { title: "Career entries — Pathfinder" },
      { name: "description", content: "Your career entries: the single source of truth for every resume." },
      { property: "og:title", content: "Career entries — Pathfinder" },
      { property: "og:description", content: "The single source of truth for every resume." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => (
    <div className="space-y-8">
      <div>
        <h1>Career entries</h1>
        <p className="mt-2 text-muted-foreground">Every resume line is built only from these.</p>
      </div>
      <PreferencesCard />
      <CareerEditor />
    </div>
  ),
});
