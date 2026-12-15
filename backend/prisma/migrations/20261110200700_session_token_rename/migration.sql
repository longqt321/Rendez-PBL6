
ALTER TABLE "sessions" RENAME COLUMN "token_hash" TO "token";
ALTER INDEX "sessions_token_hash_key" RENAME TO "sessions_token_key";
