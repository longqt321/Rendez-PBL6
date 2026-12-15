



ALTER TABLE places
  ADD CONSTRAINT places_price_level_check CHECK (price_level BETWEEN 1 AND 3);
