import { AsyncLocalStorage } from 'node:async_hooks';

/**
 * Request-scoped tenant context, carried without threading it through every call.
 * The tenant middleware opens a store per request; PrismaService reads it to set
 * `app.tenant_id` on the DB session so Row-Level Security can enforce isolation.
 */
export interface TenantStore {
  tenantId: string;
  userId: string;
  roleKey: string;
}

export const tenantStorage = new AsyncLocalStorage<TenantStore>();

export function currentTenant(): TenantStore | undefined {
  return tenantStorage.getStore();
}

export function requireTenant(): TenantStore {
  const store = tenantStorage.getStore();
  if (!store) {
    throw new Error('No tenant context set for this operation');
  }
  return store;
}
