import { PrismaClient } from '@prisma/client';

/**
 * Dev seed: one business you can log into immediately.
 *
 * Note on RLS: the dev DATABASE_URL connects as the `businessos` superuser, and
 * Postgres superusers bypass Row-Level Security — so this seed can insert across
 * the fresh tenant without juggling `app.tenant_id`. In production the APP runs as
 * the restricted `businessos_app` role (see prisma/rls.sql), where RLS is enforced.
 */
const prisma = new PrismaClient();

const PHONE = '+919999999999';

async function main() {
  const existing = await prisma.tenant.findFirst({ where: { name: 'Ramesh Traders' } });
  if (existing) {
    console.log('Seed already present. Login phone:', PHONE);
    return;
  }

  const tenant = await prisma.tenant.create({
    data: { name: 'Ramesh Traders', businessType: 'Distribution', plan: 'STARTER' },
  });

  const ownerRole = await prisma.role.create({
    data: {
      tenantId: tenant.id,
      key: 'OWNER',
      permissions: ['*'],
    },
  });

  const user = await prisma.user.create({
    data: { phone: PHONE, name: 'Ramesh', email: 'ramesh@example.com' },
  });

  await prisma.membership.create({
    data: { tenantId: tenant.id, userId: user.id, roleId: ownerRole.id },
  });

  // Two customers, one already trusted enough for auto-pilot.
  const sriKrishna = await prisma.customer.create({
    data: {
      tenantId: tenant.id,
      name: 'Sri Krishna Stores',
      type: 'RETAILER',
      trustScore: 54,
      outstandingCached: '42000',
      autopilot: false,
    },
  });
  const metro = await prisma.customer.create({
    data: {
      tenantId: tenant.id,
      name: 'Metro Traders',
      type: 'RETAILER',
      trustScore: 78,
      outstandingCached: '28500',
      autopilot: true,
    },
  });

  const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000);

  // One overdue invoice (18 days) → the overdue-scan/draft flow will target it.
  const inv = await prisma.invoice.create({
    data: {
      tenantId: tenant.id,
      customerId: sriKrishna.id,
      number: 'INV-204',
      amount: '42000',
      balanceDue: '42000',
      status: 'OVERDUE',
      issueDate: daysAgo(36),
      dueDate: daysAgo(18),
    },
  });
  await prisma.invoice.create({
    data: {
      tenantId: tenant.id,
      customerId: metro.id,
      number: 'INV-205',
      amount: '28500',
      balanceDue: '28500',
      status: 'OPEN',
      issueDate: daysAgo(10),
      dueDate: daysAgo(2),
    },
  });

  // A drafted reminder awaiting the owner's approval (the Session 3 approval screen).
  await prisma.reminder.create({
    data: {
      tenantId: tenant.id,
      invoiceId: inv.id,
      customerId: sriKrishna.id,
      channel: 'WHATSAPP',
      escalationLevel: 2,
      status: 'DRAFTED',
      body: 'Namaste 🙏 Your payment of ₹42000 (due ' +
        daysAgo(18).toISOString().slice(0, 10) +
        ') is pending. Pay via UPI: https://pay.businessos.ai/demo',
    },
  });

  console.log('✅ Seeded tenant "Ramesh Traders".');
  console.log('   Login:  POST /api/auth/login  { "phone": "' + PHONE + '" }');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
