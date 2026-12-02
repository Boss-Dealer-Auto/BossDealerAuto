ALTER TABLE "customers" ADD COLUMN "selling_updates" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "customers" ADD COLUMN "import_updates" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "customers" ADD COLUMN "enquiry_updates" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "customers" ADD COLUMN "marketing_emails" BOOLEAN NOT NULL DEFAULT false;
