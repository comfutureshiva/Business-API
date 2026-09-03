import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { requireTenant } from '../../common/tenant/tenant-context';

/**
 * Reference CRUD showing the tenant pattern: every call goes through
 * prisma.withTenant(), so RLS scopes rows to the current tenant automatically —
 * no `where: { tenantId }` needed, and impossible to forget.
 */
@Injectable()
export class CustomersService {
  constructor(private readonly prisma: PrismaService) {}

  list(query?: string) {
    return this.prisma.withTenant((tx) =>
      tx.customer.findMany({
        where: {
          deletedAt: null,
          ...(query ? { name: { contains: query, mode: 'insensitive' } } : {}),
        },
        orderBy: { outstandingCached: 'desc' },
        take: 100,
      }),
    );
  }

  get(id: string) {
    return this.prisma.withTenant((tx) =>
      tx.customer.findFirst({
        where: { id, deletedAt: null },
        include: {
          invoices: { where: { deletedAt: null }, orderBy: { dueDate: 'asc' } },
          promises: { where: { status: 'OPEN' } },
          payments: { where: { deletedAt: null }, orderBy: { receivedAt: 'desc' }, take: 10 },
        },
      }),
    );
  }

  create(input: { name: string; type?: 'RETAILER' | 'DISTRIBUTOR' | 'INDIVIDUAL' | 'BUSINESS' }) {
    // tenantId is required by the schema; RLS also verifies it via WITH CHECK.
    return this.prisma.withTenant((tx) =>
      tx.customer.create({
        data: { tenantId: requireTenant().tenantId, name: input.name, type: input.type ?? 'RETAILER' },
      }),
    );
  }
}
