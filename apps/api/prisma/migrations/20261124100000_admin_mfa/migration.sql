ALTER TABLE "admin_users" ADD COLUMN "totp_secret_encrypted" TEXT,
ADD COLUMN "pending_totp_encrypted" TEXT,
ADD COLUMN "pending_totp_created_at" TIMESTAMP(3),
ADD COLUMN "last_totp_step" BIGINT,
ADD COLUMN "mfa_enrolled_at" TIMESTAMP(3);
-- Existing password-only sessions must never survive this migration.
UPDATE "admin_sessions" SET "revoked_at" = CURRENT_TIMESTAMP WHERE "revoked_at" IS NULL;
CREATE TABLE "admin_challenges" (
 "id" UUID NOT NULL, "admin_user_id" UUID NOT NULL, "token_hash" VARCHAR(64) NOT NULL,
 "purpose" VARCHAR(30) NOT NULL, "attempts" INTEGER NOT NULL DEFAULT 0,
 "expires_at" TIMESTAMP(3) NOT NULL, "consumed_at" TIMESTAMP(3),
 "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "admin_challenges_pkey" PRIMARY KEY ("id"));
CREATE UNIQUE INDEX "admin_challenges_token_hash_key" ON "admin_challenges"("token_hash");
CREATE INDEX "admin_challenges_admin_user_id_expires_at_idx" ON "admin_challenges"("admin_user_id", "expires_at");
ALTER TABLE "admin_challenges" ADD CONSTRAINT "admin_challenges_admin_user_id_fkey" FOREIGN KEY ("admin_user_id") REFERENCES "admin_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
CREATE TABLE "admin_recovery_codes" (
 "id" UUID NOT NULL, "admin_user_id" UUID NOT NULL, "code_hash" VARCHAR(64) NOT NULL,
 "consumed_at" TIMESTAMP(3), "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "admin_recovery_codes_pkey" PRIMARY KEY ("id"));
CREATE UNIQUE INDEX "admin_recovery_codes_code_hash_key" ON "admin_recovery_codes"("code_hash");
CREATE INDEX "admin_recovery_codes_admin_user_id_consumed_at_idx" ON "admin_recovery_codes"("admin_user_id", "consumed_at");
ALTER TABLE "admin_recovery_codes" ADD CONSTRAINT "admin_recovery_codes_admin_user_id_fkey" FOREIGN KEY ("admin_user_id") REFERENCES "admin_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
CREATE TABLE "admin_password_resets" (
 "id" UUID NOT NULL, "admin_user_id" UUID NOT NULL, "token_hash" VARCHAR(64) NOT NULL,
 "expires_at" TIMESTAMP(3) NOT NULL, "consumed_at" TIMESTAMP(3),
 "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "admin_password_resets_pkey" PRIMARY KEY ("id"));
CREATE UNIQUE INDEX "admin_password_resets_token_hash_key" ON "admin_password_resets"("token_hash");
CREATE INDEX "admin_password_resets_admin_user_id_expires_at_idx" ON "admin_password_resets"("admin_user_id", "expires_at");
ALTER TABLE "admin_password_resets" ADD CONSTRAINT "admin_password_resets_admin_user_id_fkey" FOREIGN KEY ("admin_user_id") REFERENCES "admin_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
CREATE TABLE "admin_rate_events" (
 "id" UUID NOT NULL, "key_hash" VARCHAR(64) NOT NULL,
 "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 CONSTRAINT "admin_rate_events_pkey" PRIMARY KEY ("id"));
CREATE INDEX "admin_rate_events_key_hash_created_at_idx" ON "admin_rate_events"("key_hash", "created_at");
