




CREATE OR REPLACE FUNCTION immutable_unaccent(text)
RETURNS text
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
STRICT
AS $$ SELECT public.unaccent('public.unaccent', $1) $$;


CREATE OR REPLACE FUNCTION immutable_array_to_string(text[], text)
RETURNS text
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
STRICT
AS $$ SELECT array_to_string($1, $2) $$;





CREATE INDEX places_search_trgm_idx ON places USING gin (
  (
    immutable_unaccent(
      lower(
        name || ' ' || address || ' ' || city || ' ' || coalesce(district, '') || ' ' ||
        immutable_array_to_string(tags, ' ')
      )
    )
  ) gin_trgm_ops
);
