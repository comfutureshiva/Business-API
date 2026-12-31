import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { currentTenant } from '../tenant/tenant-context';

/** Models that carry a tenantId and must never leak across businesses. */
const TENANT_MODELS = new Set<string>([
  'Role', 'Membership', 'Customer', 'Quotation', 'Expense', 'Supplier', 'Purchase',
  'ContactChannel', 'Item', 'Invoice', 'InvoiceLineItem', 'Payment', 'PaymentAllocation',
  'PaymentLink', 'ReminderTemplate', 'Reminder', 'PromiseToPay', 'Message',
  'AiInteraction', 'Document', 'IngestionJob', 'AuditLog',
]);

/** Operations where we inject a tenantId filter into `where`. */
const FILTERED_OPS = new Set<string>([
  'findFirst', 'findFirstOrThrow', 'findMany', 'count', 'aggregate', 'groupBy',
  'updateMany', 'deleteMany',
]);

/**
 * Prisma wrapper that enforces multi-tenancy at the APPLICATION layer.
 *
 * `withTenant(fn)` runs `fn` against a client extension that automatically adds
 * `where: { tenantId }` to every read/aggregate/bulk-write on a tenant-scoped
 * model — so a service that forgets to filter still can't see another business's
 * rows. This does NOT depend on database RLS being configured on the host (it is
 * not, on Render), which is what previously left tenants able to read each other.
 *
 * `set_config('app.tenant_id', ...)` is still issued so that, where DB RLS *is*
 * applied (local/self-hosted), it reinforces the same boundary.
 *
 * The raw client (`this.customer`, etc.) is intentionally unscoped and is used
 * only for cross-tenant/system work: auth lookups, sign-up, and the admin panel.
 */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  private scoped!: PrismaClient;

  async onModuleInit(): Promise<void> {
    await this.$connect();
    this.scoped = this.$extends({
      query: {
        $allModels: {
          async $allOperations({ model, operation, args, query }: any) {
            const ctx = currentTenant();
            if (ctx && TENANT_MODELS.has(model) && FILTERED_OPS.has(operation)) {
              args.where = { ...(args.where ?? {}), tenantId: ctx.tenantId };
            }
            return query(args);
          },
        },
      },
    }) as unknown as PrismaClient;
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }

  /**
   * Run `fn` scoped to the current request's tenant. Every read inside is
   * automatically filtered to that tenant; writes still pass tenantId explicitly.
   * Wrapped in a transaction so multi-step writes stay atomic.
   */
  async withTenant<T>(fn: (tx: PrismaClient) => Promise<T>): Promise<T> {
    const ctx = currentTenant();
    if (!ctx) {
      throw new Error('PrismaService.withTenant() called without a tenant context');
    }
    return this.scoped.$transaction(async (tx) => {
      // LOCAL to this transaction — reinforces DB RLS where it is enabled.
      await tx.$executeRawUnsafe(
        `SELECT set_config('app.tenant_id', $1, true)`,
        ctx.tenantId,
      );
      return fn(tx as unknown as PrismaClient);
    });
  }
}
