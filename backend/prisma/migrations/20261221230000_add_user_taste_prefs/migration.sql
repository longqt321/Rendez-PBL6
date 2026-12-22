ALTER TABLE "users" ADD COLUMN "taste_prefs" JSONB NOT NULL DEFAULT '{}'::jsonb;
