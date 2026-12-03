-- Double registration flow: email verify → admin approval
-- Note: new enum values cannot be used in the same transaction (PG); default change is in the next migration.

ALTER TYPE "account_status" ADD VALUE IF NOT EXISTS 'PENDING_EMAIL_VERIFICATION' BEFORE 'PENDING_APPROVAL';

CREATE TYPE "auth_token_purpose" AS ENUM ('EMAIL_VERIFICATION', 'PASSWORD_RESET');

ALTER TYPE "notification_type" ADD VALUE IF NOT EXISTS 'EMAIL_VERIFICATION' BEFORE 'NEW_MEMBER_PENDING';
ALTER TYPE "notification_type" ADD VALUE IF NOT EXISTS 'REGISTRATION_APPROVED' AFTER 'NEW_MEMBER_PENDING';
ALTER TYPE "notification_type" ADD VALUE IF NOT EXISTS 'PASSWORD_RESET' AFTER 'REGISTRATION_APPROVED';

CREATE TABLE "auth_tokens" (
    "id" UUID NOT NULL,
    "member_id" UUID NOT NULL,
    "purpose" "auth_token_purpose" NOT NULL,
    "token_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "used_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "auth_tokens_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "auth_tokens_hash_idx" ON "auth_tokens"("token_hash");
CREATE INDEX "auth_tokens_member_purpose_idx" ON "auth_tokens"("member_id", "purpose");

ALTER TABLE "auth_tokens" ADD CONSTRAINT "auth_tokens_member_id_fkey"
  FOREIGN KEY ("member_id") REFERENCES "members"("id") ON DELETE CASCADE ON UPDATE CASCADE;
