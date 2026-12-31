import { Injectable, NotFoundException } from '@nestjs/common';
import * as QRCode from 'qrcode';
import { PrismaService } from '../../common/prisma/prisma.service';
import { requireTenant } from '../../common/tenant/tenant-context';

@Injectable()
export class InvoicesService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Build a UPI collection link for a bill. Returns a `upi://pay?...` deep link
   * (opens any UPI app pre-filled with the business VPA + exact balance) and a
   * scannable QR as a data URL. If the business hasn't set a UPI ID yet,
   * `configured:false` so the UI can prompt them to add one in Settings.
   */
  paymentLink(invoiceId: string) {
    const tenantId = requireTenant().tenantId;
    return this.prisma.withTenant(async (tx) => {
      const inv = await tx.invoice.findFirst({
        where: { id: invoiceId, deletedAt: null },
        include: { customer: true },
      });
      if (!inv) throw new NotFoundException('Invoice not found');

      const tenant = await tx.tenant.findUnique({ where: { id: tenantId } });
      const vpa = (tenant?.upiVpa || '').trim();
      const payeeName = (tenant?.upiName || tenant?.name || 'Business').trim();
      const amount = Number(inv.balanceDue);

      if (!vpa) {
        return { configured: false, number: inv.number, amount, customer: inv.customer?.name };
      }

      const note = 'Invoice ' + inv.number;
      const upiUrl =
        'upi://pay?pa=' + encodeURIComponent(vpa) +
        '&pn=' + encodeURIComponent(payeeName) +
        '&am=' + amount.toFixed(2) +
        '&cu=INR' +
        '&tn=' + encodeURIComponent(note);

      const qrDataUrl = await QRCode.toDataURL(upiUrl, { margin: 1, width: 320 });

      return {
        configured: true,
        upiUrl,
        qrDataUrl,
        vpa,
        payeeName,
        amount,
        number: inv.number,
        customer: inv.customer?.name,
      };
    });
  }

  /** Collections list: overdue first, sorted by due date (uses the composite index). */
  listOpen() {
    return this.prisma.withTenant((tx) =>
      tx.invoice.findMany({
        where: { status: { in: ['OPEN', 'OVERDUE', 'PARTIALLY_PAID'] }, deletedAt: null },
        include: { customer: true },
        orderBy: [{ status: 'asc' }, { dueDate: 'asc' }],
        take: 200,
      }),
    );
  }

  /** The set the overdue-scan worker drafts reminders for. */
  findNewlyOverdue() {
    return this.prisma.withTenant((tx) =>
      tx.invoice.findMany({
        where: { status: 'OPEN', dueDate: { lt: new Date() }, deletedAt: null },
        select: { id: true },
      }),
    );
  }

  /**
   * Add a new bill (balance owed). Finds the customer by name or creates one,
   * then creates the invoice and bumps the customer's cached outstanding total.
   */
  create(dto: { customerName: string; amount: number; dueDate?: string }) {
    const tenantId = requireTenant().tenantId;
    return this.prisma.withTenant(async (tx) => {
      const name = (dto.customerName || '').trim() || 'Customer';
      let customer = await tx.customer.findFirst({ where: { name, deletedAt: null } });
      if (!customer) {
        customer = await tx.customer.create({ data: { tenantId, name, type: 'RETAILER' } });
      }

      const due = dto.dueDate ? new Date(dto.dueDate) : new Date(Date.now() + 15 * 86_400_000);
      const overdue = due.getTime() < Date.now();
      const amount = Number(dto.amount) || 0;
      const number = 'INV-' + Date.now().toString().slice(-6);

      const invoice = await tx.invoice.create({
        data: {
          tenantId,
          customerId: customer.id,
          number,
          amount,
          balanceDue: amount,
          status: overdue ? 'OVERDUE' : 'OPEN',
          issueDate: new Date(),
          dueDate: due,
        },
      });

      await tx.customer.update({
        where: { id: customer.id },
        data: { outstandingCached: { increment: amount } },
      });

      return invoice;
    });
  }

  /**
   * Record money received against a bill. Defaults to paying the full balance.
   * Reduces the balance, updates status, drops the customer's outstanding total,
   * and cancels any open reminders for that bill (the reconciliation loop).
   */
  recordPayment(invoiceId: string, amount?: number) {
    const tenantId = requireTenant().tenantId;
    return this.prisma.withTenant(async (tx) => {
      const inv = await tx.invoice.findFirst({ where: { id: invoiceId, deletedAt: null } });
      if (!inv) throw new NotFoundException('Invoice not found');

      const balance = Number(inv.balanceDue);
      const pay = amount && amount > 0 ? Math.min(amount, balance) : balance;
      const newBalance = balance - pay;

      const payment = await tx.payment.create({
        data: {
          tenantId,
          customerId: inv.customerId,
          amount: pay,
          method: 'CASH',
          reconStatus: 'MANUAL_MATCHED',
        },
      });

      await tx.paymentAllocation.create({
        data: { tenantId, paymentId: payment.id, invoiceId: inv.id, amountApplied: pay },
      });

      await tx.invoice.update({
        where: { id: inv.id },
        data: { balanceDue: newBalance, status: newBalance <= 0 ? 'PAID' : 'PARTIALLY_PAID' },
      });

      await tx.customer.update({
        where: { id: inv.customerId },
        data: { outstandingCached: { decrement: pay } },
      });

      // Close any open reminders — no need to chase a paid bill.
      await tx.reminder.updateMany({
        where: { invoiceId: inv.id, status: { in: ['DRAFTED', 'APPROVED', 'QUEUED'] } },
        data: { status: 'CANCELLED' },
      });

      return { paid: pay, balanceDue: newBalance, status: newBalance <= 0 ? 'PAID' : 'PARTIALLY_PAID' };
    });
  }
}
