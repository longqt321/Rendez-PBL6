
TRUNCATE TABLE "user_location_anchors";

ALTER TABLE "user_location_anchors"
  DROP COLUMN "lat",
  DROP COLUMN "lng",
  DROP COLUMN "address",
  ADD COLUMN "encrypted_coords" TEXT NOT NULL;
