import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { requireTenant } from '../../common/tenant/tenant-context';

/**
 * Business-level settings (the current tenant's profile). Today this is mostly
 * the UPI payee details used to build collection links; room to grow.
 */
@Injectable()
export class SettingsService {
  constructor(private readonly prisma: PrismaService) {}

  get() {
    const tenantId = requireTenant().tenantId;
    return this.prisma.withTenant(async (tx) => {
      const t = await tx.tenant.findUnique({ where: { id: tenantId } });
      return {
        name: t?.name ?? '',
        businessType: t?.businessType ?? null,
        upiVpa: t?.upiVpa ?? '',
        upiName: t?.upiName ?? '',
      };
    });
  }

  update(dto: { name?: string; upiVpa?: string; upiName?: string }) {
    const tenantId = requireTenant().tenantId;
    return this.prisma.withTenant(async (tx) => {
      const data: Record<string, string> = {};
      if (typeof dto.name === 'string' && dto.name.trim()) data.name = dto.name.trim();
      if (typeof dto.upiVpa === 'string') data.upiVpa = dto.upiVpa.trim();
      if (typeof dto.upiName === 'string') data.upiName = dto.upiName.trim();
      const t = await tx.tenant.update({ where: { id: tenantId }, data });
      return { name: t.name, upiVpa: t.upiVpa ?? '', upiName: t.upiName ?? '' };
    });
  }
}
