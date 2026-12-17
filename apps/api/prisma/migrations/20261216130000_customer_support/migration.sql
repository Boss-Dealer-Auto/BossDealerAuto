CREATE TABLE "support_cases" (
  "id" UUID NOT NULL, "customer_id" UUID NOT NULL,
  "subject" VARCHAR(240) NOT NULL, "description" TEXT NOT NULL,
  "category" VARCHAR(20) NOT NULL DEFAULT 'GENERAL', "priority" VARCHAR(20) NOT NULL DEFAULT 'NORMAL',
  "status" VARCHAR(30) NOT NULL DEFAULT 'OPEN', "owner_id" UUID, "lead_id" UUID, "import_request_id" UUID,
  "resolved_at" TIMESTAMP(3), "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "support_cases_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "support_cases_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "support_cases_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "admin_users"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "support_cases_lead_id_fkey" FOREIGN KEY ("lead_id") REFERENCES "leads"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "support_cases_import_request_id_fkey" FOREIGN KEY ("import_request_id") REFERENCES "import_requests"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "support_cases_category_check" CHECK ("category" IN ('GENERAL','SERVICE','WARRANTY','HANDOVER')),
  CONSTRAINT "support_cases_priority_check" CHECK ("priority" IN ('LOW','NORMAL','HIGH','URGENT')),
  CONSTRAINT "support_cases_status_check" CHECK ("status" IN ('OPEN','IN_PROGRESS','WAITING_CUSTOMER','RESOLVED','CLOSED')),
  CONSTRAINT "support_cases_sale_link_check" CHECK (("lead_id" IS NULL OR "import_request_id" IS NULL) AND ("category" = 'GENERAL' OR "lead_id" IS NOT NULL OR "import_request_id" IS NOT NULL))
);
CREATE INDEX "support_cases_status_created_at_idx" ON "support_cases"("status", "created_at");
CREATE INDEX "support_cases_customer_id_created_at_idx" ON "support_cases"("customer_id", "created_at");
CREATE INDEX "support_cases_owner_id_status_idx" ON "support_cases"("owner_id", "status");

CREATE TABLE "support_follow_ups" (
  "id" UUID NOT NULL, "customer_id" UUID NOT NULL, "case_id" UUID, "title" VARCHAR(240) NOT NULL, "notes" TEXT,
  "due_at" TIMESTAMPTZ NOT NULL, "owner_id" UUID, "status" VARCHAR(20) NOT NULL DEFAULT 'PENDING', "completed_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updated_at" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "support_follow_ups_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "support_follow_ups_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "support_follow_ups_case_id_fkey" FOREIGN KEY ("case_id") REFERENCES "support_cases"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "support_follow_ups_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "admin_users"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "support_follow_ups_status_check" CHECK ("status" IN ('PENDING','COMPLETED','CANCELLED'))
);
CREATE INDEX "support_follow_ups_status_due_at_idx" ON "support_follow_ups"("status", "due_at");
CREATE INDEX "support_follow_ups_customer_id_created_at_idx" ON "support_follow_ups"("customer_id", "created_at");

INSERT INTO "permissions" ("id", "code", "description") VALUES
  (gen_random_uuid(), 'support.read', 'View customer directory, cases and follow-ups'),
  (gen_random_uuid(), 'support.manage', 'Manage customer support cases and follow-ups')
ON CONFLICT ("code") DO NOTHING;
INSERT INTO "role_permissions" ("role_id", "permission_id")
SELECT r."id", p."id" FROM "roles" r CROSS JOIN "permissions" p
WHERE r."code" IN ('super_admin', 'sales_admin_staff') AND p."code" IN ('support.read', 'support.manage')
ON CONFLICT DO NOTHING;
