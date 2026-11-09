import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { CareerEntryForm } from "@/components/career-entry-form";
import { CareerEditor } from "@/components/career-editor";
import type { CareerDraft } from "@/lib/career-fields";

vi.mock("@tanstack/react-start", () => ({ useServerFn: () => vi.fn() }));
vi.mock("@/lib/ai.functions", () => ({ parseCv: {} }));
vi.mock("@/lib/auth", () => ({ useAuth: () => ({ user: { id: "u1" } }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: () => ({ select: () => ({ order: () => ({ order: () => Promise.resolve({ data: [] }) }) }) }) } }));

const paper: CareerDraft = { type: "publication", title: "Research paper", organisation: null, city: null, country: null, period_start: null, period_end: null, description: "Sample analysis", metric: null, tags: [], publication_authors: "A. Researcher", publication_venue: "Journal", publication_date: "2024", publication_link: "10.1234/example" };

describe("Career forms preserve source facts", () => {
  it("saves publication bibliography and edited contribution without requiring unrelated fields", async () => {
    const save = vi.fn();
    render(<CareerEntryForm initial={paper} onSave={save} onCancel={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("Your contribution"), { target: { value: "Analysed samples and prepared figures" } });
    fireEvent.click(screen.getByRole("button", { name: "Save", exact: true }));
    await waitFor(() => expect(save).toHaveBeenCalledWith({ ...paper, description: "Analysed samples and prepared figures" }));
  });
  it("CV proposal review edits supplied publication facts in the same form", async () => {
    render(<CareerEditor initialProposals={[paper]} />);
    await waitFor(() => expect(screen.getByLabelText("Authors")).toHaveValue("A. Researcher"));
    expect(screen.getByLabelText("Journal or conference")).toHaveValue("Journal");
    expect(screen.getByLabelText("DOI or publication link")).toHaveValue("10.1234/example");
  });
});