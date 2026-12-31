-- Add UPI payee details to the tenant for building collection links
ALTER TABLE "tenants" ADD COLUMN IF NOT EXISTS "upiVpa" TEXT;
ALTER TABLE "tenants" ADD COLUMN IF NOT EXISTS "upiName" TEXT;
