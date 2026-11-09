import { describe, expect, it } from "vitest";
import { separateCareerLocation } from "@/lib/career-location";

const base = { title: "Research Technician II", organisation: "Northwestern University", city: "Chicago IL", country: "USA", description: null as string | null };

describe("career location fields", () => {
  it("keeps city and country separate and removes repeated location headers", () => {
    expect(separateCareerLocation({ ...base, description: "Chicago IL, USA Chicago IL, USA Assisting with cell sorting." })).toEqual({ ...base, description: "Assisting with cell sorting." });
  });
  it("turns a location-only description into an empty description", () => {
    expect(separateCareerLocation({ ...base, city: "Stockholm", country: "Sweden", description: "Stockholm, Sweden" }).description).toBeNull();
  });
  it("preserves geography that describes real work", () => {
    expect(separateCareerLocation({ ...base, description: "Expanded sales across USA and Sweden." }).description).toBe("Expanded sales across USA and Sweden.");
  });
  it("never invents an absent location", () => {
    expect(separateCareerLocation({ title: "Manager", organisation: null, description: "Led international teams." })).toMatchObject({ city: null, country: null, description: "Led international teams." });
  });
  it("removes only exact location suffixes from title and organisation", () => {
    expect(separateCareerLocation({ ...base, title: "Technician — Chicago IL, USA", organisation: "Northwestern University, Chicago IL, USA" })).toMatchObject({ title: "Technician", organisation: "Northwestern University" });
  });
});