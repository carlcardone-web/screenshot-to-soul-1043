import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Pathfinder — calm, honest job search" },
      { name: "description", content: "Track the jobs you want and generate tailored resumes built only from your real career entries." },
      { property: "og:title", content: "Pathfinder — calm, honest job search" },
      { property: "og:description", content: "Tailored resumes built only from your real career entries." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (loading || !user) return;
    supabase
      .from("profiles")
      .select("onboarding_step")
      .maybeSingle()
      .then(({ data }) => navigate({ to: (data?.onboarding_step ?? 1) > 3 ? "/jobs" : "/onboarding", replace: true }));
  }, [user, loading, navigate]);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-6">
      <div className="page flex flex-col items-center text-center">
        <div className="mb-3 flex items-center gap-2">
          <span className="size-2.5 rounded-full bg-gold" aria-hidden />
          <span className="text-sm tracking-wide text-muted-foreground">Pathfinder</span>
        </div>
        <h1 className="text-balance">Find the next role with resumes that are true to you</h1>
        <p className="mt-4 max-w-md text-muted-foreground">
          Keep one source of truth for your career. Every resume line points back to something you actually did.
        </p>
        <Button asChild size="lg" className="mt-10">
          <Link to="/auth">Get started</Link>
        </Button>
      </div>
    </main>
  );
}
