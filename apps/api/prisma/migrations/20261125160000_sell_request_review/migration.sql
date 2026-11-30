ALTER TABLE "sell_requests" ADD COLUMN "offer_price" DECIMAL(15,2);

CREATE TABLE "sell_request_activities" (
  "id" UUID NOT NULL,
  "sell_request_id" UUID NOT NULL,
  "actor_id" UUID,
  "kind" VARCHAR(20) NOT NULL,
  "from_status" "SellRequestStatus",
  "to_status" "SellRequestStatus",
  "note" TEXT NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "sell_request_activities_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "sell_request_activities_sell_request_id_created_at_idx" ON "sell_request_activities"("sell_request_id", "created_at");
ALTER TABLE "sell_request_activities" ADD CONSTRAINT "sell_request_activities_sell_request_id_fkey" FOREIGN KEY ("sell_request_id") REFERENCES "sell_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "sell_request_activities" ADD CONSTRAINT "sell_request_activities_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "admin_users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
