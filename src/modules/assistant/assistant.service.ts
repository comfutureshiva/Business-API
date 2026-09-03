import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { InventoryService } from '../inventory/inventory.service';

const inr = (v: number) => '₹' + Math.round(v).toLocaleString('en-IN');

/**
 * The AI Business Assistant (natural-language query, Session 4).
 *
 * This version answers the common questions deterministically from the tenant's
 * real data — fast, free, and always correct on the numbers. It is structured so
 * a live LLM can be dropped in later: gather the same facts, then let the model
 * phrase the answer. (Design invariant: the system supplies the facts.)
 */
@Injectable()
export class AssistantService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly inventory: InventoryService,
  ) {}

  ask(question: string) {
    return this.prisma.withTenant(async (tx) => {
      const invoices = await tx.invoice.findMany({
        where: { status: { in: ['OPEN', 'OVERDUE', 'PARTIALLY_PAID'] }, deletedAt: null },
        include: { customer: true },
      });
      const customers = await tx.customer.findMany({
        where: { deletedAt: null },
        orderBy: { outstandingCached: 'desc' },
      });
      const drafts = await tx.reminder.count({ where: { status: 'DRAFTED', deletedAt: null } });

      const startToday = new Date();
      startToday.setHours(0, 0, 0, 0);
      const paidTodayAgg = await tx.payment.aggregate({
        _sum: { amount: true },
        where: { receivedAt: { gte: startToday }, deletedAt: null },
      });
      const collectedToday = Number(paidTodayAgg._sum.amount ?? 0);

      const now = Date.now();
      const outstanding = invoices.reduce((s, i) => s + Number(i.balanceDue), 0);
      const overdue = invoices.filter((i) => new Date(i.dueDate).getTime() < now);
      const overdueTotal = overdue.reduce((s, i) => s + Number(i.balanceDue), 0);
      const owing = customers.filter((c) => Number(c.outstandingCached) > 0);
      const top = owing.slice(0, 3);

      const q = (question || '').toLowerCase();
      let answer: string;

      if (/(most|top|biggest|highest)/.test(q)) {
        answer = top.length
          ? 'Your biggest outstanding balances:\n' +
            top.map((c, i) => `${i + 1}. ${c.name} — ${inr(Number(c.outstandingCached))}`).join('\n') +
            (top[0] ? `\n\nI'd chase ${top[0].name} first.` : '')
          : 'No one owes you anything right now — all clear!';
      } else if (/overdue/.test(q)) {
        answer = overdue.length
          ? `${inr(overdueTotal)} is overdue across ${overdue.length} bill${overdue.length > 1 ? 's' : ''}. That's the money to focus on today.`
          : 'Nothing is overdue right now. Nicely on top of it.';
      } else if (/(owe|owes|owing|pending|collect|balance|money)/.test(q)) {
        answer =
          `You're owed ${inr(outstanding)} across ${owing.length} customer${owing.length === 1 ? '' : 's'}.` +
          (overdueTotal > 0 ? ` ${inr(overdueTotal)} of that is overdue.` : '') +
          (top.length ? ` The biggest is ${top[0].name} (${inr(Number(top[0].outstandingCached))}).` : '');
      } else if (/(collected|received|paid|revenue|today)/.test(q)) {
        answer =
          `You collected ${inr(collectedToday)} today. You're still owed ${inr(outstanding)} in total` +
          (overdueTotal > 0 ? `, with ${inr(overdueTotal)} overdue.` : '.');
      } else {
        // "How is my business today?" and everything else → the daily summary.
        answer =
          `Here's your business right now:\n` +
          `• Owed to you: ${inr(outstanding)} across ${owing.length} customers\n` +
          `• Overdue: ${inr(overdueTotal)} (${overdue.length} bills)\n` +
          `• Collected today: ${inr(collectedToday)}\n` +
          `• Reminders waiting for you: ${drafts}\n\n` +
          (top.length ? `Focus first on ${top[0].name} — they owe the most.` : 'You have no outstanding balances. 🎉');
      }

      return { answer, facts: { outstanding, overdueTotal, collectedToday, drafts, owing: owing.length } };
    });
  }

  /** The "Good Morning" brief — the dashboard that tells the owner what to do. */
  brief() {
    return this.prisma.withTenant(async (tx) => {
      const invoices = await tx.invoice.findMany({
        where: { status: { in: ['OPEN', 'OVERDUE', 'PARTIALLY_PAID'] }, deletedAt: null },
        include: { customer: true },
      });
      const customers = await tx.customer.findMany({
        where: { deletedAt: null },
        orderBy: { outstandingCached: 'desc' },
      });
      const drafts = await tx.reminder.count({ where: { status: 'DRAFTED', deletedAt: null } });

      const start = new Date();
      start.setHours(0, 0, 0, 0);
      const paidAgg = await tx.payment.aggregate({
        _sum: { amount: true },
        where: { receivedAt: { gte: start }, deletedAt: null },
      });
      const newCustomers = await tx.customer.count({
        where: { createdAt: { gte: start }, deletedAt: null },
      });

      const now = Date.now();
      const weekEnd = now + 7 * 86_400_000;
      const outstanding = invoices.reduce((s, i) => s + Number(i.balanceDue), 0);
      const overdue = invoices.filter((i) => new Date(i.dueDate).getTime() < now);
      const overdueTotal = overdue.reduce((s, i) => s + Number(i.balanceDue), 0);
      const expectedThisWeek =
        invoices
          .filter((i) => {
            const d = new Date(i.dueDate).getTime();
            return d >= now && d <= weekEnd;
          })
          .reduce((s, i) => s + Number(i.balanceDue), 0) + overdueTotal;

      const lowInventory = await this.inventory.lowStockCount();

      const hour = new Date().getHours();
      const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';

      let recommendation: string;
      if (overdue.length) {
        const worst = overdue.slice().sort((a, b) => Number(b.balanceDue) - Number(a.balanceDue))[0];
        const days = Math.floor((now - new Date(worst.dueDate).getTime()) / 86_400_000);
        recommendation = `Chase ${worst.customer.name} first — ${inr(Number(worst.balanceDue))} is ${days} day${days === 1 ? '' : 's'} overdue.`;
      } else {
        const top = customers.find((c) => Number(c.outstandingCached) > 0);
        recommendation = top
          ? `Follow up with ${top.name} — they owe the most (${inr(Number(top.outstandingCached))}).`
          : 'All caught up. Nothing needs chasing today.';
      }

      return {
        greeting,
        collectedToday: Number(paidAgg._sum.amount ?? 0),
        pendingCollections: outstanding,
        overdueTotal,
        overdueCount: overdue.length,
        newCustomers,
        remindersToApprove: drafts,
        expectedThisWeek,
        lowInventory,
        recommendation,
      };
    });
  }
}
