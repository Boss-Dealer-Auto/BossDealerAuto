ALTER TABLE "import_requests" ADD COLUMN "assigned_to_id" UUID;
CREATE INDEX "import_requests_assigned_to_id_created_at_idx" ON "import_requests"("assigned_to_id", "created_at");
ALTER TABLE "import_requests" ADD CONSTRAINT "import_requests_assigned_to_id_fkey" FOREIGN KEY ("assigned_to_id") REFERENCES "admin_users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "import_assignments" (
  "id" UUID NOT NULL,
  "import_request_id" UUID NOT NULL,
  "from_user_id" UUID,
  "to_user_id" UUID NOT NULL,
  "assigned_by_id" UUID,
  "note" TEXT NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "import_assignments_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "import_assignments_import_request_id_created_at_idx" ON "import_assignments"("import_request_id", "created_at");
ALTER TABLE "import_assignments" ADD CONSTRAINT "import_assignments_import_request_id_fkey" FOREIGN KEY ("import_request_id") REFERENCES "import_requests"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "import_assignments" ADD CONSTRAINT "import_assignments_from_user_id_fkey" FOREIGN KEY ("from_user_id") REFERENCES "admin_users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "import_assignments" ADD CONSTRAINT "import_assignments_to_user_id_fkey" FOREIGN KEY ("to_user_id") REFERENCES "admin_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "import_assignments" ADD CONSTRAINT "import_assignments_assigned_by_id_fkey" FOREIGN KEY ("assigned_by_id") REFERENCES "admin_users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
