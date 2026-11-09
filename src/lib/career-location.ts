type LocatedEntry = {
  city?: string | null;
  country?: string | null;
  title: string;
  organisation: string | null;
  description: string | null;
};

const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Strip only a repeated location header, never geography inside an accomplishment. */
export function separateCareerLocation<T extends LocatedEntry>(entry: T): T & { city: string | null; country: string | null } {
  const city = entry.city?.trim() || null;
  const country = entry.country?.trim() || null;
  const location = [city, country].filter(Boolean).map((value) => escape(value ?? "")).join("\\s*,\\s*");
  if (!location) return { ...entry, city, country };
  const prefix = new RegExp(`^(?:Location:\\s*)?${location}(?=$|[\\s;|.])(?:[\\s;|.]+|$)`, "i");
  const suffix = new RegExp(`\\s*(?:[,|]|[–—])\\s*${location}$`, "i");
  let description = entry.description?.trim() ?? "";
  while (prefix.test(description)) description = description.replace(prefix, "").trim();
  return {
    ...entry,
    city,
    country,
    title: entry.title.replace(suffix, "").trim(),
    organisation: entry.organisation?.replace(suffix, "").trim() || null,
    description: description || null,
  };
}