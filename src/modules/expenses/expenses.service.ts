import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { requireTenant } from '../../common/tenant/tenant-context';

type Category = 'STOCK' | 'RENT' | 'SALARY' | 'TRANSPORT' | 'UTILITIES' | 'OTHER';

/** Expenses — money going out. Enables a simple profit view (collected − spent). */
@Injectable()
export class ExpensesService {
  constructor(private readonly prisma: PrismaService) {}

  list() {
    return this.prisma.withTenant((tx) =>
      tx.expense.findMany({
        where: { deletedAt: null },
        orderBy: { spentAt: 'desc' },
        take: 100,
      }),
    );
  }

  create(dto: { description: string; amount: number; category?: Category; spentAt?: string }) {
    const tenantId = requireTenant().tenantId;
    return this.prisma.withTenant((tx) =>
      tx.expense.create({
        data: {
          tenantId,
          description: (dto.description || '').trim() || 'Expense',
          amount: Number(dto.amount) || 0,
          category: dto.category ?? 'OTHER',
          spentAt: dto.spentAt ? new Date(dto.spentAt) : new Date(),
        },
      }),
    );
  }

  /** This-month cash flow: collected (payments) vs spent (expenses), and the net. */
  summary() {
    return this.prisma.withTenant(async (tx) => {
      const monthStart = new Date();
      monthStart.setDate(1);
      monthStart.setHours(0, 0, 0, 0);

      const paid = await tx.payment.aggregate({
        _sum: { amount: true },
        where: { receivedAt: { gte: monthStart }, deletedAt: null },
      });
      const spent = await tx.expense.aggregate({
        _sum: { amount: true },
        where: { spentAt: { gte: monthStart }, deletedAt: null },
      });

      const collectedThisMonth = Number(paid._sum.amount ?? 0);
      const spentThisMonth = Number(spent._sum.amount ?? 0);
      return { collectedThisMonth, spentThisMonth, net: collectedThisMonth - spentThisMonth };
    });
  }
}
