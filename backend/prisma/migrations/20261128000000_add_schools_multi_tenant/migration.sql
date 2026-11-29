-- Multi-tenant Schools & School Super Admin Role Migration

-- 1. Extend UserRole enum with SCHOOL_ADMIN
ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'SCHOOL_ADMIN';

-- 2. Create SchoolStatus & SchoolLevel enums
DO $$ BEGIN
  CREATE TYPE "SchoolStatus" AS ENUM ('PENDING_APPROVAL', 'ACTIVE', 'SUSPENDED', 'REJECTED');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "SchoolLevel" AS ENUM ('SD', 'SMP', 'SMA', 'SMK', 'PERGURUAN_TINGGI', 'LAINNYA');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- 3. Create schools table
CREATE TABLE IF NOT EXISTS "schools" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "name" VARCHAR(180) NOT NULL,
  "slug" VARCHAR(120) NOT NULL,
  "school_code" VARCHAR(24) NOT NULL,
  "npsn" VARCHAR(32),
  "level" "SchoolLevel" NOT NULL DEFAULT 'SMA',
  "address" VARCHAR(300),
  "city" VARCHAR(100),
  "province" VARCHAR(100),
  "contact_email" VARCHAR(255) NOT NULL,
  "contact_phone" VARCHAR(40),
  "status" "SchoolStatus" NOT NULL DEFAULT 'PENDING_APPROVAL',
  "rejection_reason" VARCHAR(500),
  "max_teachers" INTEGER NOT NULL DEFAULT 50,
  "max_students" INTEGER NOT NULL DEFAULT 1000,
  "ai_daily_quota_limit" INTEGER NOT NULL DEFAULT 50,
  "approved_by_id" UUID,
  "approved_at" TIMESTAMPTZ(6),
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "deleted_at" TIMESTAMPTZ(6),
  CONSTRAINT "schools_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "schools_slug_key" ON "schools"("slug");
CREATE UNIQUE INDEX IF NOT EXISTS "schools_school_code_key" ON "schools"("school_code");
CREATE INDEX IF NOT EXISTS "idx_schools_status" ON "schools"("status");

DO $$ BEGIN
  ALTER TABLE "schools"
    ADD CONSTRAINT "schools_approved_by_id_fkey"
    FOREIGN KEY ("approved_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- 4. Add school_id to users
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "school_id" UUID;
CREATE INDEX IF NOT EXISTS "idx_users_school_role" ON "users"("school_id", "role");

DO $$ BEGIN
  ALTER TABLE "users"
    ADD CONSTRAINT "users_school_id_fkey"
    FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- 5. Add school_id to classrooms
ALTER TABLE "classrooms" ADD COLUMN IF NOT EXISTS "school_id" UUID;
CREATE INDEX IF NOT EXISTS "idx_classrooms_school" ON "classrooms"("school_id", "status");

DO $$ BEGIN
  ALTER TABLE "classrooms"
    ADD CONSTRAINT "classrooms_school_id_fkey"
    FOREIGN KEY ("school_id") REFERENCES "schools"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
