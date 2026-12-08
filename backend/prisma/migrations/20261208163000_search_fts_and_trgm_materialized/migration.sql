-- Materialized search_text + weighted search_tsv + GIN indexes for fast lexical/FTS/fuzzy search
-- Fixes 100% Seq Scan caused by correlated subquery in HAYSTACK and includes p.description.

ALTER TABLE places
  ADD COLUMN IF NOT EXISTS search_text TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS search_tsv TSVECTOR;

CREATE OR REPLACE FUNCTION compute_place_search_text(
  p_name TEXT,
  p_address TEXT,
  p_city TEXT,
  p_district TEXT,
  p_description TEXT,
  p_tags TEXT
) RETURNS TEXT
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT immutable_search_normalize(
    coalesce(p_name, '') || ' ' ||
    coalesce(p_address, '') || ' ' ||
    coalesce(p_city, '') || ' ' ||
    coalesce(p_district, '') || ' ' ||
    coalesce(p_tags, '') || ' ' ||
    coalesce(p_description, '')
  );
$$;

CREATE OR REPLACE FUNCTION compute_place_search_tsv(
  p_name TEXT,
  p_address TEXT,
  p_city TEXT,
  p_district TEXT,
  p_description TEXT,
  p_tags TEXT
) RETURNS TSVECTOR
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT
    setweight(to_tsvector('simple', immutable_search_normalize(coalesce(p_name, ''))), 'A') ||
    setweight(to_tsvector('simple', immutable_search_normalize(coalesce(p_tags, ''))), 'B') ||
    setweight(to_tsvector('simple', immutable_search_normalize(coalesce(p_district, '') || ' ' || coalesce(p_address, '') || ' ' || coalesce(p_city, ''))), 'C') ||
    setweight(to_tsvector('simple', immutable_search_normalize(coalesce(p_description, ''))), 'D');
$$;

CREATE OR REPLACE FUNCTION refresh_place_search_columns(p_place_id TEXT) RETURNS VOID
LANGUAGE plpgsql
AS $$
DECLARE
  v_tags TEXT;
BEGIN
  SELECT coalesce(string_agg(t.name, ' ' ORDER BY pt.position, t.name), '')
  INTO v_tags
  FROM place_tags pt
  JOIN tags t ON t.id = pt.tag_id
  WHERE pt.place_id = p_place_id;

  UPDATE places p
  SET
    search_text = compute_place_search_text(p.name, p.address, p.city, p.district, p.description, v_tags),
    search_tsv  = compute_place_search_tsv(p.name, p.address, p.city, p.district, p.description, v_tags)
  WHERE p.id = p_place_id;
END;
$$;

CREATE OR REPLACE FUNCTION trg_places_search_columns() RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_tags TEXT := '';
BEGIN
  IF TG_OP = 'UPDATE' THEN
    SELECT coalesce(string_agg(t.name, ' ' ORDER BY pt.position, t.name), '')
    INTO v_tags
    FROM place_tags pt
    JOIN tags t ON t.id = pt.tag_id
    WHERE pt.place_id = NEW.id;
  END IF;

  NEW.search_text := compute_place_search_text(NEW.name, NEW.address, NEW.city, NEW.district, NEW.description, v_tags);
  NEW.search_tsv  := compute_place_search_tsv(NEW.name, NEW.address, NEW.city, NEW.district, NEW.description, v_tags);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS places_search_columns_trg ON places;
CREATE TRIGGER places_search_columns_trg
BEFORE INSERT OR UPDATE OF name, address, city, district, description ON places
FOR EACH ROW
EXECUTE FUNCTION trg_places_search_columns();

CREATE OR REPLACE FUNCTION trg_place_tags_search_columns() RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    PERFORM refresh_place_search_columns(OLD.place_id);
    RETURN OLD;
  ELSE
    PERFORM refresh_place_search_columns(NEW.place_id);
    RETURN NEW;
  END IF;
END;
$$;

DROP TRIGGER IF EXISTS place_tags_search_columns_trg ON place_tags;
CREATE TRIGGER place_tags_search_columns_trg
AFTER INSERT OR UPDATE OR DELETE ON place_tags
FOR EACH ROW
EXECUTE FUNCTION trg_place_tags_search_columns();

-- Backfill all existing rows
UPDATE places p
SET
  search_text = compute_place_search_text(
    p.name,
    p.address,
    p.city,
    p.district,
    p.description,
    coalesce((SELECT string_agg(t.name, ' ' ORDER BY pt.position, t.name) FROM place_tags pt JOIN tags t ON t.id = pt.tag_id WHERE pt.place_id = p.id), '')
  ),
  search_tsv = compute_place_search_tsv(
    p.name,
    p.address,
    p.city,
    p.district,
    p.description,
    coalesce((SELECT string_agg(t.name, ' ' ORDER BY pt.position, t.name) FROM place_tags pt JOIN tags t ON t.id = pt.tag_id WHERE pt.place_id = p.id), '')
  );

-- Create real GIN indexes matching query expressions
CREATE INDEX IF NOT EXISTS places_search_text_trgm_idx
  ON places USING GIN (search_text gin_trgm_ops);

CREATE INDEX IF NOT EXISTS places_search_tsv_gin_idx
  ON places USING GIN (search_tsv);

CREATE INDEX IF NOT EXISTS places_name_norm_trgm_idx
  ON places USING GIN (immutable_search_normalize(name) gin_trgm_ops);
