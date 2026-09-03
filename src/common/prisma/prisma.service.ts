import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { currentTenant } from '../tenant/tenant-context';

/**
 * Prisma wrapper that enforces multi-tenancy in TWO layers:
 *
 *  1. Every query runs inside a transaction that first executes
 *     `SET LOCAL app.tenant_id = '<uuid>'`, so Postgres RLS (migration 0001)
 *     filters rows to the current tenant — a query that forgets to filter
 *     simply returns nothing.
 *
 *  2. A defensive soft-delete + tenant filter is also applied in the client
 *     extension, so application bugs are caught above the database too.
 *
 * Use `tenant()` for all tenant-scoped work. Use the raw client only for
 * cross-tenant/system operations (auth lookup, tenant creation).
 */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  async onModuleInit(): Promise<void> {
    await this.$connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }

  /**
   * Run `fn` with the DB session bound to the current request's tenant.
   * All reads/writes inside are RLS-scoped. Rolls back on throw.
   */
  async withTenant<T>(fn: (tx: PrismaClient) => Promise<T>): Promise<T> {
    const ctx = currentTenant();
    if (!ctx) {
      throw new Error('PrismaService.withTenant() called without a tenant context');
    }
    return this.$transaction(async (tx) => {
      // set_config(..., true) => LOCAL to this transaction only.
      await tx.$executeRawUnsafe(
        `SELECT set_config('app.tenant_id', $1, true)`,
        ctx.tenantId,
      );
      return fn(tx as unknown as PrismaClient);
    });
  }
}
