ALTER TABLE "admin_users" ADD COLUMN "mfa_method" VARCHAR(10) NOT NULL DEFAULT 'TOTP';
CREATE TABLE "admin_email_codes" (
  "id" UUID NOT NULL,
  "admin_user_id" UUID NOT NULL,
  "challenge_id" UUID,
  "purpose" VARCHAR(30) NOT NULL,
  "code_hash" VARCHAR(64) NOT NULL,
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "expires_at" TIMESTAMP(3) NOT NULL,
  "consumed_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "admin_email_codes_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "admin_email_codes_admin_user_id_purpose_expires_at_idx" ON "admin_email_codes"("admin_user_id", "purpose", "expires_at");
CREATE INDEX "admin_email_codes_challenge_id_purpose_expires_at_idx" ON "admin_email_codes"("challenge_id", "purpose", "expires_at");
ALTER TABLE "admin_email_codes" ADD CONSTRAINT "admin_email_codes_admin_user_id_fkey" FOREIGN KEY ("admin_user_id") REFERENCES "admin_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
