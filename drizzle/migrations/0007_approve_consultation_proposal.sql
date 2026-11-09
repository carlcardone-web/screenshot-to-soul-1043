CREATE FUNCTION public.approve_consultation_proposal(proposal_id text, edited_entry jsonb) RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path = public AS $$
DECLARE pending jsonb; new_id uuid; next_order integer;
BEGIN
 SELECT proposals INTO pending FROM public.career_consultations WHERE user_id = auth.uid() FOR UPDATE;
 IF pending IS NULL OR NOT EXISTS (SELECT 1 FROM jsonb_array_elements(pending) p WHERE p->>'id' = proposal_id) THEN RAISE EXCEPTION 'This suggestion has already been saved or dismissed'; END IF;
 SELECT coalesce(max(sort_order), 0) + 1 INTO next_order FROM public.career_entries WHERE user_id = auth.uid();
 INSERT INTO public.career_entries(user_id, type, title, organisation, city, country, period_start, period_end, description, metric, tags, publication_authors, publication_venue, publication_date, publication_link, sort_order)
 VALUES (auth.uid(), (edited_entry->>'type')::public.career_entry_type, edited_entry->>'title', edited_entry->>'organisation', edited_entry->>'city', edited_entry->>'country', edited_entry->>'period_start', edited_entry->>'period_end', edited_entry->>'description', edited_entry->>'metric', ARRAY(SELECT jsonb_array_elements_text(edited_entry->'tags')), edited_entry->>'publication_authors', edited_entry->>'publication_venue', edited_entry->>'publication_date', edited_entry->>'publication_link', next_order) RETURNING id INTO new_id;
 UPDATE public.career_consultations SET proposals = coalesce((SELECT jsonb_agg(p) FROM jsonb_array_elements(pending) p WHERE p->>'id' <> proposal_id), '[]'::jsonb), updated_at = now() WHERE user_id = auth.uid();
 RETURN new_id;
END;
$$;
REVOKE ALL ON FUNCTION public.approve_consultation_proposal(text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.approve_consultation_proposal(text, jsonb) TO authenticated;