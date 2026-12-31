import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';

const OPEN_STATUSES = ['OPEN', 'OVERDUE', 'PARTIALLY_PAID'] as const;

/**
 * Cross-tenant platform analytics for the super-admin. Uses the RAW Prisma
 * client (no tenant scoping) on purpose — this is the one place that is meant
 * to see every business.
 */
@Injectable()
export class AdminService {
  constructor(private readonly prisma: PrismaService) {}

  async stats() {
    const [businesses, pending, approved, suspended, users, customers, invoices, paid, outstanding] =
      await Promise.all([
        this.prisma.tenant.count(),
        this.prisma.tenant.count({ where: { status: 'PENDING' } }),
        this.prisma.tenant.count({ where: { status: 'APPROVED' } }),
        this.prisma.tenant.count({ where: { status: 'SUSPENDED' } }),
        this.prisma.user.count(),
        this.prisma.customer.count(),
        this.prisma.invoice.count(),
        this.prisma.payment.aggregate({ _sum: { amount: true } }),
        this.prisma.invoice.aggregate({
          _sum: { balanceDue: true },
          where: { status: { in: [...OPEN_STATUSES] } },
        }),
      ]);
    return {
      businesses,
      pending,
      approved,
      suspended,
      users,
      customers,
      invoices,
      totalCollected: Number(paid._sum.amount ?? 0),
      totalOutstanding: Number(outstanding._sum.balanceDue ?? 0),
    };
  }

  async businesses() {
    const [tenants, custG, invG, payG, outG, memberships] = await Promise.all([
      this.prisma.tenant.findMany({ orderBy: { createdAt: 'desc' } }),
      this.prisma.customer.groupBy({ by: ['tenantId'], _count: { _all: true } }),
      this.prisma.invoice.groupBy({ by: ['tenantId'], _count: { _all: true } }),
      this.prisma.payment.groupBy({ by: ['tenantId'], _sum: { amount: true } }),
      this.prisma.invoice.groupBy({
        by: ['tenantId'],
        _sum: { balanceDue: true },
        where: { status: { in: [...OPEN_STATUSES] } },
      }),
      this.prisma.membership.findMany({ include: { user: true, role: true } }),
    ]);

    const custMap = new Map(custG.map((r) => [r.tenantId, r._count._all]));
    const invMap = new Map(invG.map((r) => [r.tenantId, r._count._all]));
    const payMap = new Map(payG.map((r) => [r.tenantId, Number(r._sum.amount ?? 0)]));
    const outMap = new Map(outG.map((r) => [r.tenantId, Number(r._sum.balanceDue ?? 0)]));
    const ownerMap = new Map<string, string>();
    for (const m of memberships) {
      if (m.role.key === 'OWNER' && m.user?.phone && !ownerMap.has(m.tenantId)) {
        ownerMap.set(m.tenantId, m.user.phone);
      }
    }

    return tenants.map((t) => ({
      id: t.id,
      name: t.name,
      status: t.status,
      ownerPhone: ownerMap.get(t.id) ?? '',
      upiConfigured: !!t.upiVpa,
      createdAt: t.createdAt,
      customers: custMap.get(t.id) ?? 0,
      invoices: invMap.get(t.id) ?? 0,
      collected: payMap.get(t.id) ?? 0,
      outstanding: outMap.get(t.id) ?? 0,
    }));
  }

  setStatus(id: string, status: 'PENDING' | 'APPROVED' | 'SUSPENDED') {
    return this.prisma.tenant.update({ where: { id }, data: { status } });
  }
}
