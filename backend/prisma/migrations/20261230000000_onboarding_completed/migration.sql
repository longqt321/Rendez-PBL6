ALTER TABLE "users" ADD COLUMN "onboarding_completed_at" TIMESTAMPTZ(3);

UPDATE "users"
SET "onboarding_completed_at" = COALESCE("created_at", now())
WHERE "onboarding_completed_at" IS NULL
  AND "deleted_at" IS NULL;
