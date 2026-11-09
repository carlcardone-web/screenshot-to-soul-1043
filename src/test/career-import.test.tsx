import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-start", () => ({ useServerFn: () => async () => ({ entries: [] }) }));
vi.mock("@/lib/ai.functions", () => ({ parseCv: {} }));
vi.mock("@/lib/auth", () => ({ useAuth: () => ({ user: { id: "u1" } }) }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      select: () => ({ order: () => ({ order: () => Promise.resolve({ data: [] }) }) }),
    }),
  },
}));

import { CareerEditor } from "@/components/career-editor";

describe("Career entries CV import", () => {
  it("opens a CV upload accepting PDF, Word and text files", async () => {
    const { container } = render(<CareerEditor />);
    await act(async () => {});

    fireEvent.click(screen.getByRole("button", { name: /upload or paste cv/i }));

    const input = container.querySelector('input[type="file"]') as HTMLInputElement | null;
    expect(input).not.toBeNull();
    expect(input!.accept).toContain(".pdf");
    expect(input!.accept).toContain(".docx");
    expect(input!.accept).toContain(".txt");
    expect(screen.getByPlaceholderText(/paste your current cv text/i)).toBeInTheDocument();
  });

  it("won't propose entries until a file or pasted text is given", async () => {
    render(<CareerEditor />);
    await act(async () => {});

    fireEvent.click(screen.getByRole("button", { name: /upload or paste cv/i }));

    expect(screen.getByRole("button", { name: /propose entries/i })).toBeDisabled();
  });
});
