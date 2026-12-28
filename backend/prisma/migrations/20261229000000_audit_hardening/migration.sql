CREATE UNIQUE INDEX IF NOT EXISTS "room_members_room_id_user_id_key" ON "room_members"("room_id", "user_id");
CREATE UNIQUE INDEX IF NOT EXISTS "room_members_user_id_active_key" ON "room_members"("user_id") WHERE "user_id" IS NOT NULL;
CREATE INDEX IF NOT EXISTS "rooms_owner_id_created_at_idx" ON "rooms"("owner_id", "created_at");
CREATE INDEX IF NOT EXISTS "room_members_user_id_joined_at_idx" ON "room_members"("user_id", "joined_at");
CREATE INDEX IF NOT EXISTS "users_created_at_idx" ON "users"("created_at");
CREATE INDEX IF NOT EXISTS "notifications_payload_gin_idx" ON "notifications" USING GIN ("payload" jsonb_path_ops);
ALTER TABLE "room_proposals" DROP CONSTRAINT IF EXISTS "room_proposals_applied_by_fkey";
ALTER TABLE "room_proposals" ADD CONSTRAINT "room_proposals_applied_by_fkey" FOREIGN KEY ("applied_by") REFERENCES "room_members"("id") ON DELETE SET NULL ON UPDATE CASCADE;
