-- Privacy & Password Governance (UU PDP No. 27/2022 + OWASP/NIST SP 800-63B)
ALTER TABLE "schools"
  ADD COLUMN IF NOT EXISTS "privacy_policy_version" VARCHAR(32),
  ADD COLUMN IF NOT EXISTS "dpa_accepted_at" TIMESTAMPTZ(6),
  ADD COLUMN IF NOT EXISTS "dpa_accepted_by_name" VARCHAR(150),
  ADD COLUMN IF NOT EXISTS "parental_consent_confirmed" BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE "users"
  ADD COLUMN IF NOT EXISTS "must_change_password" BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS "password_changed_at" TIMESTAMPTZ(6),
  ADD COLUMN IF NOT EXISTS "privacy_consent_at" TIMESTAMPTZ(6);

ALTER TABLE "password_reset_tokens"
  ADD COLUMN IF NOT EXISTS "purpose" VARCHAR(24) NOT NULL DEFAULT 'RESET',
  ADD COLUMN IF NOT EXISTS "issued_by_user_id" UUID;

