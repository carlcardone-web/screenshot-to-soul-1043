import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/consultation")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { consultationStream } = await import("@/lib/consultation.server");
        return consultationStream(request);
      },
    },
  },
});
