ALTER TABLE public.career_entries ADD COLUMN city text, ADD COLUMN country text;
COMMENT ON COLUMN public.career_entries.city IS 'City (and stated region) of this career entry; separate from narrative content.';
COMMENT ON COLUMN public.career_entries.country IS 'Country explicitly stated for this career entry.';
WITH locations AS (
 SELECT id, (regexp_match(description, '^(Stockholm),[[:space:]]*(Sweden)([[:space:]]|$)')) AS stockholm,
 (regexp_match(description, '^(Chicago IL),[[:space:]]*(USA)([[:space:]]|$)')) AS chicago,
 (regexp_match(description, '^(Tunghai University, )?(Taichung),[[:space:]]*(Taiwan)([[:space:]]|$)')) AS taichung
 FROM public.career_entries WHERE description IS NOT NULL
)
UPDATE public.career_entries e SET
 city = CASE WHEN l.stockholm IS NOT NULL THEN l.stockholm[1] WHEN l.chicago IS NOT NULL THEN l.chicago[1] ELSE l.taichung[2] END,
 country = CASE WHEN l.stockholm IS NOT NULL THEN l.stockholm[2] WHEN l.chicago IS NOT NULL THEN l.chicago[2] ELSE l.taichung[3] END,
 description = NULLIF(btrim(CASE WHEN l.stockholm IS NOT NULL THEN regexp_replace(e.description, '^Stockholm,[[:space:]]*Sweden[[:space:]]*', '') WHEN l.chicago IS NOT NULL THEN regexp_replace(e.description, '^Chicago IL,[[:space:]]*USA[[:space:]]*', '') ELSE regexp_replace(e.description, '^(Tunghai University, )?Taichung,[[:space:]]*Taiwan[[:space:]]*', COALESCE(l.taichung[1], '')) END), '')
FROM locations l WHERE e.id = l.id AND (l.stockholm IS NOT NULL OR l.chicago IS NOT NULL OR l.taichung IS NOT NULL);
UPDATE public.career_entries SET city = 'Taichung', country = 'Taiwan', description = regexp_replace(description, ', Taichung, Taiwan[[:space:]]*$', '') WHERE city IS NULL AND country IS NULL AND description LIKE '%| Friends of Taiwan, Tunghai University, Taichung, Taiwan';