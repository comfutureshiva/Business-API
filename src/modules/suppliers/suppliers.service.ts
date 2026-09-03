import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { requireTenant } from '../../common/tenant/tenant-context';

/**
 * Suppliers & Purchases — the buying side. Recording a purchase:
 *  - finds/creates the supplier,
 *  - logs it as an Expense (category STOCK) so profit reflects it,
 *  - optionally restocks a product (increments Inventory stock).
 * This ties Purchases → Suppliers + Expenses + Inventory together.
 */
@Injectable()
export class SuppliersService {
  constructor(private readonly prisma: PrismaService) {}

  listSuppliers() {
    return this.prisma.withTenant((tx) =>
      tx.supplier.findMany({ where: { deletedAt: null }, orderBy: { name: 'asc' }, take: 200 }),
    );
  }

  listPurchases() {
    return this.prisma.withTenant((tx) =>
      tx.purchase.findMany({
        where: { deletedAt: null },
        include: { supplier: true },
        orderBy: { spentAt: 'desc' },
        take: 100,
      }),
    );
  }

  createPurchase(dto: {
    supplierName: string;
    amount: number;
    description: string;
    productName?: string;
    qty?: number;
  }) {
    const tenantId = requireTenant().tenantId;
    return this.prisma.withTenant(async (tx) => {
      const sName = (dto.supplierName || '').trim() || 'Supplier';
      let supplier = await tx.supplier.findFirst({ where: { name: sName, deletedAt: null } });
      if (!supplier) {
        supplier = await tx.supplier.create({ data: { tenantId, name: sName } });
      }

      const amount = Number(dto.amount) || 0;
      const qty = Math.max(0, Math.round(Number(dto.qty) || 0));
      let itemId: string | null = null;

      // Optional restock: find/create the product and add stock.
      if (dto.productName && dto.productName.trim()) {
        const pName = dto.productName.trim();
        let item = await tx.item.findFirst({ where: { name: pName, deletedAt: null } });
        if (!item) {
          item = await tx.item.create({ data: { tenantId, name: pName, stock: 0 } });
        }
        if (qty > 0) {
          await tx.item.update({ where: { id: item.id }, data: { stock: { increment: qty } } });
        }
        itemId = item.id;
      }

      const purchase = await tx.purchase.create({
        data: {
          tenantId,
          supplierId: supplier.id,
          description: (dto.description || '').trim() || 'Purchase',
          amount,
          itemId,
          qty: qty || null,
        },
      });

      // A purchase is money out → record it as an expense so profit is honest.
      await tx.expense.create({
        data: {
          tenantId,
          description: `Purchase from ${sName}: ${purchase.description}`,
          amount,
          category: 'STOCK',
        },
      });

      return purchase;
    });
  }
}
