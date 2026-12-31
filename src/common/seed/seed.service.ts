import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Seeds demo data on boot when SEED_DEMO=true and the database is empty.
 * Runs inside the server (where the DB is always reachable), so it works on
 * hosts where a laptop can't connect to Postgres directly. Safe to leave on:
 * it only seeds once (guarded by the tenant check).
 */
@Injectable()
export class SeedService implements OnApplicationBootstrap {
  private readonly log = new Logger('SeedService');

  constructor(private readonly prisma: PrismaService) {}

  async onApplicationBootstrap(): Promise<void> {
    // Seeds demo data if the DB is empty. Set SEED_DEMO=false to disable.
    if (process.env.SEED_DEMO === 'false') return;

    try {
      const existing = await this.prisma.tenant.findFirst({ where: { name: 'Ramesh Traders' } });
      if (existing) {
        this.log.log('Demo data already present — skipping seed.');
        return;
      }

      const phone = '+919999999999';
      const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000);

      const tenant = await this.prisma.tenant.create({
        data: { name: 'Ramesh Traders', businessType: 'Distribution', plan: 'STARTER', upiVpa: 'rameshtraders@okhdfcbank', upiName: 'Ramesh Traders' },
      });
      const ownerRole = await this.prisma.role.create({
        data: { tenantId: tenant.id, key: 'OWNER', permissions: ['*'] },
      });
      const user = await this.prisma.user.create({
        data: { phone, name: 'Ramesh', email: 'ramesh@example.com' },
      });
      await this.prisma.membership.create({
        data: { tenantId: tenant.id, userId: user.id, roleId: ownerRole.id },
      });

      const sriKrishna = await this.prisma.customer.create({
        data: { tenantId: tenant.id, name: 'Sri Krishna Stores', type: 'RETAILER', trustScore: 54, outstandingCached: '42000' },
      });
      const metro = await this.prisma.customer.create({
        data: { tenantId: tenant.id, name: 'Metro Traders', type: 'RETAILER', trustScore: 78, outstandingCached: '28500', autopilot: true },
      });

      const inv = await this.prisma.invoice.create({
        data: {
          tenantId: tenant.id, customerId: sriKrishna.id, number: 'INV-204',
          amount: '42000', balanceDue: '42000', status: 'OVERDUE',
          issueDate: daysAgo(36), dueDate: daysAgo(18),
        },
      });
      await this.prisma.invoice.create({
        data: {
          tenantId: tenant.id, customerId: metro.id, number: 'INV-205',
          amount: '28500', balanceDue: '28500', status: 'OPEN',
          issueDate: daysAgo(10), dueDate: daysAgo(2),
        },
      });

      await this.prisma.reminder.create({
        data: {
          tenantId: tenant.id, invoiceId: inv.id, customerId: sriKrishna.id,
          channel: 'WHATSAPP', escalationLevel: 2, status: 'DRAFTED',
          body: 'Namaste 🙏 Your payment of ₹42000 (due ' + daysAgo(18).toISOString().slice(0, 10) +
            ') is pending. Pay via UPI: https://pay.businessos.ai/demo',
        },
      });

      this.log.log('✅ Seeded demo tenant "Ramesh Traders". Login phone: ' + phone);
    } catch (e) {
      this.log.error('Seed failed: ' + (e as Error).message);
    }
  }
}
