-- Tenant approval status (new sign-ups start PENDING; admin approves)
DO $$ BEGIN
  CREATE TYPE "TenantStatus" AS ENUM ('PENDING', 'APPROVED', 'SUSPENDED');
EXCEPTION WHEN duplicate_object THEN null;
END $$;

ALTER TABLE "tenants" ADD COLUMN IF NOT EXISTS "status" "TenantStatus" NOT NULL DEFAULT 'APPROVED';
