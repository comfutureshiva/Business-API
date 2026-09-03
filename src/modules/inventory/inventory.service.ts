import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { requireTenant } from '../../common/tenant/tenant-context';

/** Inventory — products and stock, with low-stock alerts for the morning brief. */
@Injectable()
export class InventoryService {
  constructor(private readonly prisma: PrismaService) {}

  list() {
    return this.prisma.withTenant((tx) =>
      tx.item.findMany({
        where: { deletedAt: null },
        orderBy: [{ stock: 'asc' }, { name: 'asc' }],
        take: 200,
      }),
    );
  }

  create(dto: { name: string; stock?: number; lowStockAt?: number; price?: number; unit?: string }) {
    const tenantId = requireTenant().tenantId;
    return this.prisma.withTenant((tx) =>
      tx.item.create({
        data: {
          tenantId,
          name: (dto.name || '').trim() || 'Product',
          unit: dto.unit || null,
          price: dto.price != null ? Number(dto.price) : null,
          stock: Math.max(0, Math.round(Number(dto.stock) || 0)),
          lowStockAt: Math.max(0, Math.round(Number(dto.lowStockAt) || 0)),
        },
      }),
    );
  }

  /** Add or remove stock (delta can be negative). Stock never goes below zero. */
  adjust(id: string, delta: number) {
    return this.prisma.withTenant(async (tx) => {
      const item = await tx.item.findFirst({ where: { id, deletedAt: null } });
      if (!item) throw new NotFoundException('Product not found');
      const next = Math.max(0, item.stock + Math.round(Number(delta) || 0));
      return tx.item.update({ where: { id }, data: { stock: next } });
    });
  }

  /** Count of products at or below their low-stock threshold. */
  lowStockCount() {
    return this.prisma.withTenant(async (tx) => {
      const items = await tx.item.findMany({
        where: { deletedAt: null, lowStockAt: { gt: 0 } },
        select: { stock: true, lowStockAt: true },
      });
      return items.filter((i) => i.stock <= i.lowStockAt).length;
    });
  }
}
