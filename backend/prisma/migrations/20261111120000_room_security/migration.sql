





ALTER TABLE "room_members" DROP COLUMN "guest_token";

ALTER TABLE "room_members" ADD COLUMN "token_hash" TEXT;
ALTER TABLE "room_members" ADD COLUMN "last_seen_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

CREATE UNIQUE INDEX "room_members_token_hash_key" ON "room_members"("token_hash");

CREATE UNIQUE INDEX "room_members_room_display_lower_key" ON "room_members" ("room_id", LOWER("display_name"));

ALTER TABLE "room_proposals" ADD COLUMN "applied_by" UUID;
ALTER TABLE "room_proposals" ADD COLUMN "applied_at" TIMESTAMP(3);
