CREATE TABLE "admin_rate_buckets" (
  "id" UUID NOT NULL,
  "key_hash" VARCHAR(64) NOT NULL,
  "window_start" TIMESTAMP(3) NOT NULL,
  "count" INTEGER NOT NULL DEFAULT 0,
  CONSTRAINT "admin_rate_buckets_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "admin_rate_buckets_key_hash_window_start_key"
  ON "admin_rate_buckets"("key_hash", "window_start");
