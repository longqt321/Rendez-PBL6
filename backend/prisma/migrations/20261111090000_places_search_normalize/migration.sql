












CREATE OR REPLACE FUNCTION immutable_search_normalize(text)
RETURNS text
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
STRICT
AS $$
  SELECT btrim(
    regexp_replace(
      regexp_replace(
        public.immutable_unaccent(lower($1)),
        '[^a-z0-9\s]',
        ' ',
        'g'
      ),
      '\s+',
      ' ',
      'g'
    )
  )
$$;



DROP INDEX IF EXISTS places_search_trgm_idx;

CREATE INDEX places_search_trgm_idx ON places USING gin (
  (
    immutable_search_normalize(
      name || ' ' || address || ' ' || city || ' ' || coalesce(district, '') || ' ' ||
      immutable_array_to_string(tags, ' ')
    )
  ) gin_trgm_ops
);
