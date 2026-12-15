






CREATE TABLE "daily_picks" (
    "id" UUID NOT NULL,
    "pick_date" DATE NOT NULL,
    "position" INTEGER NOT NULL,
    "place_id" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "daily_picks_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "daily_picks_pick_date_position_key" ON "daily_picks"("pick_date", "position");
CREATE UNIQUE INDEX "daily_picks_pick_date_place_id_key" ON "daily_picks"("pick_date", "place_id");
CREATE INDEX "daily_picks_pick_date_idx" ON "daily_picks"("pick_date");


ALTER TABLE "daily_picks" ADD CONSTRAINT "daily_picks_place_id_fkey" FOREIGN KEY ("place_id") REFERENCES "places"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
