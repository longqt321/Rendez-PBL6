DELETE FROM "notifications" WHERE "type" = 'direct-message';

CREATE TYPE "notification_type_new" AS ENUM ('place-suggestion', 'like', 'comment', 'follow', 'system', 'room-event');

ALTER TABLE "notifications"
  ALTER COLUMN "type" TYPE "notification_type_new"
  USING ("type"::text::"notification_type_new");

ALTER TYPE "notification_type" RENAME TO "notification_type_old";

ALTER TYPE "notification_type_new" RENAME TO "notification_type";

DROP TYPE "notification_type_old";

DROP TABLE IF EXISTS "direct_messages";
DROP TABLE IF EXISTS "daily_picks";
DROP TABLE IF EXISTS "user_location_anchors";
DROP TABLE IF EXISTS "collection_collaborators";
DROP TABLE IF EXISTS "user_blocks";
DROP TYPE IF EXISTS "anchor_kind";
