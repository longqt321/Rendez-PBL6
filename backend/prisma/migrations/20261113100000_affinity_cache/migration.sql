









CREATE TABLE affinity_cache (
  place_id    TEXT PRIMARY KEY REFERENCES places(id) ON DELETE CASCADE,
  related     JSONB NOT NULL DEFAULT '[]'::jsonb,
  computed_at TIMESTAMPTZ NOT NULL DEFAULT now()
);


CREATE INDEX affinity_cache_computed_at ON affinity_cache (computed_at DESC);
