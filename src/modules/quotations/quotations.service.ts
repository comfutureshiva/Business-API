import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { requireTenant } from '../../common/tenant/tenant-context';

/**
 * Quotations — the step before a bill. Create a quote, and when the customer
 * accepts, convert it into an invoice that flows into the collections wedge.
 */
@Injectable()
export class QuotationsService {
  constructor(private readonly prisma: PrismaService) {}

  list() {
    return this.prisma.withTenant((tx) =>
      tx.quotation.findMany({
        where: { deletedAt: null },
        include: { customer: true },
        orderBy: { createdAt: 'desc' },
        take: 100,
      }),
    );
  }

  create(dto: { customerName: string; amount: number; validUntil?: string }) {
    const tenantId = requireTenant().tenantId;
    return this.prisma.withTenant(async (tx) => {
      const name = (dto.customerName || '').trim() || 'Customer';
      let customer = await tx.customer.findFirst({ where: { name, deletedAt: null } });
      if (!customer) {
        customer = await tx.customer.create({ data: { tenantId, name, type: 'RETAILER' } });
      }
      return tx.quotation.create({
        data: {
          tenantId,
          customerId: customer.id,
          number: 'QT-' + Date.now().toString().slice(-6),
          amount: Number(dto.amount) || 0,
          status: 'SENT',
          validUntil: dto.validUntil ? new Date(dto.validUntil) : new Date(Date.now() + 15 * 86_400_000),
        },
        include: { customer: true },
      });
    });
  }

  /** Convert an accepted quote into a bill (invoice) that can then be collected. */
  convert(id: string) {
    const tenantId = requireTenant().tenantId;
    return this.prisma.withTenant(async (tx) => {
      const q = await tx.quotation.findFirst({ where: { id, deletedAt: null } });
      if (!q) throw new NotFoundException('Quotation not found');
      if (q.status === 'CONVERTED') throw new BadRequestException('Already converted to a bill');

      const amount = Number(q.amount);
      const dueDate = new Date(Date.now() + 15 * 86_400_000);
      const invoice = await tx.invoice.create({
        data: {
          tenantId,
          customerId: q.customerId,
          number: 'INV-' + Date.now().toString().slice(-6),
          amount,
          balanceDue: amount,
          status: 'OPEN',
          issueDate: new Date(),
          dueDate,
        },
      });

      await tx.customer.update({
        where: { id: q.customerId },
        data: { outstandingCached: { increment: amount } },
      });

      await tx.quotation.update({
        where: { id: q.id },
        data: { status: 'CONVERTED', invoiceId: invoice.id },
      });

      return { quotationId: q.id, invoiceId: invoice.id, amount };
    });
  }
}
