ALTER TABLE "leads" ADD COLUMN "owner_id" UUID REFERENCES "admin_users"("id") ON DELETE SET NULL;
ALTER TABLE "sell_requests" ADD COLUMN "owner_id" UUID REFERENCES "admin_users"("id") ON DELETE SET NULL;
CREATE INDEX "leads_owner_id_status_idx" ON "leads"("owner_id", "status");
CREATE INDEX "sell_requests_owner_id_status_idx" ON "sell_requests"("owner_id", "status");
CREATE TABLE "lead_follow_ups" (
 "id" UUID PRIMARY KEY, "lead_id" UUID NOT NULL REFERENCES "leads"("id") ON DELETE CASCADE,
 "owner_id" UUID NOT NULL REFERENCES "admin_users"("id") ON DELETE RESTRICT,
 "title" VARCHAR(240) NOT NULL, "due_at" TIMESTAMP(3) NOT NULL,
 "status" VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK ("status" IN ('PENDING','COMPLETED','CANCELLED')),
 "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updated_at" TIMESTAMP(3) NOT NULL
);
CREATE INDEX "lead_follow_ups_owner_id_status_due_at_idx" ON "lead_follow_ups"("owner_id","status","due_at");
CREATE INDEX "lead_follow_ups_lead_id_created_at_idx" ON "lead_follow_ups"("lead_id","created_at");
