-- ============================================================================
--  BusinessOS AI — Row-Level Security migration
--  Run AFTER `prisma migrate` has created the tables from schema.prisma.
--  This is the backstop that makes cross-tenant reads impossible: every
--  tenant-scoped table only returns rows where tenant_id matches the value
--  the application sets on the connection via  SET app.tenant_id = '<uuid>'.
-- ============================================================================

-- 1) A restricted role the APP connects as. Migrations run as the owner/superuser;
--    the running application must NOT, or it would bypass RLS (table owners are
--    exempt unless FORCE ROW LEVEL SECURITY is set — which we also set below).
-- The restricted role is optional: on managed hosts (Railway/Neon) the app often
-- connects as the DB owner, and CREATE ROLE may be blocked. So this whole block
-- is best-effort — if it can't create/grant, we carry on (FORCE RLS below still
-- enforces isolation on the owner).
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'businessos_app') THEN
    CREATE ROLE businessos_app LOGIN PASSWORD 'businessos';
  END IF;
  GRANT USAGE ON SCHEMA public TO businessos_app;
  GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO businessos_app;
  GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO businessos_app;
  ALTER DEFAULT PRIVILEGES IN SCHEMA public
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO businessos_app;
EXCEPTION WHEN insufficient_privilege OR others THEN
  RAISE NOTICE 'Skipping businessos_app role setup (insufficient privilege on this host).';
END$$;

-- 2) Helper: read the current tenant from the session GUC. STABLE + safe.
CREATE OR REPLACE FUNCTION current_tenant_id() RETURNS uuid AS $$
  SELECT NULLIF(current_setting('app.tenant_id', true), '')::uuid;
$$ LANGUAGE sql STABLE;

-- 3) Apply an identical tenant policy to every tenant-scoped table.
DO $$
DECLARE
  t text;
  tenant_tables text[] := ARRAY[
    'roles','memberships','customers','contact_channels','items',
    'invoices','invoice_line_items','payments','payment_allocations',
    'payment_links','reminder_templates','reminders','promises_to_pay',
    'messages','ai_interactions','documents','ingestion_jobs','audit_logs',
    'quotations','expenses','suppliers','purchases'
  ];
BEGIN
  FOREACH t IN ARRAY tenant_tables LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY;', t);
    -- FORCE so even the table owner is subject to the policy (defense in depth).
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY;', t);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation ON %I;', t);
    EXECUTE format($f$
      CREATE POLICY tenant_isolation ON %I
        USING (tenant_id = current_tenant_id())
        WITH CHECK (tenant_id = current_tenant_id());
    $f$, t);
  END LOOP;
END$$;

-- 4) The Tenant table itself: a tenant may only see its own row.
ALTER TABLE tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenants FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_self ON tenants;
CREATE POLICY tenant_self ON tenants
  USING (id = current_tenant_id())
  WITH CHECK (id = current_tenant_id());

-- NOTE: `users` is intentionally global (a user can belong to many tenants).
-- Access to a user is authorized at the application layer via Membership.
