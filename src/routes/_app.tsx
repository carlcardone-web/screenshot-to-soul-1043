import { createFileRoute, Link, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect } from "react";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";

// Session lives in browser storage, so the guard runs client-side only.
export const Route = createFileRoute("/_app")({
  ssr: false,
  component: AppLayout,
});

function AppLayout() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const path = useRouterState({ select: (s) => s.location.pathname });

  useEffect(() => {
    if (!loading && !user) navigate({ to: "/auth", replace: true });
  }, [loading, user, navigate]);

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="animate-spin text-muted-foreground" />
      </div>
    );
  }

  const onboarding = path.startsWith("/onboarding");
  const nav = "text-sm text-muted-foreground no-underline hover:text-foreground [&.active]:text-foreground";

  return (
    <div className="min-h-screen">
      <header className={`${onboarding ? "page" : "workspace"} grid h-16 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 sm:flex sm:justify-between`}>
        <Link to="/" className="flex min-w-0 items-center gap-2 text-sm font-medium text-foreground no-underline">
          <span className="size-2.5 rounded-full bg-gold" aria-hidden /> Pathfinder
        </Link>
        <nav className="flex shrink-0 items-center gap-2 sm:gap-5">
          {!onboarding && (
            <>
              <Link to="/jobs" className={nav}>Jobs</Link>
              <Link to="/career" className={nav}>Career</Link>
              <Link to="/resumes" className={nav}>Saved CVs</Link>
            </>
          )}
          <Button variant="ghost" size="sm" onClick={() => supabase.auth.signOut()}>Sign out</Button>
        </nav>
      </header>
      <main className={`${onboarding ? "page" : "workspace"} pb-24 pt-8`}>
        <Outlet />
      </main>
    </div>
  );
}
