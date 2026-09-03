import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { PrismaService } from '../../common/prisma/prisma.service';
import { ClerkService } from '../ai/clerk.service';
import { QUEUES } from '../../queues/queue.constants';

@Injectable()
export class RemindersService {
  private readonly log = new Logger(RemindersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly clerk: ClerkService,
    @InjectQueue(QUEUES.WHATSAPP_SEND) private readonly sendQueue: Queue,
  ) {}

  /** Owner's approval queue: reminders the AI drafted, awaiting a tap. */
  listDrafted() {
    return this.prisma.withTenant((tx) =>
      tx.reminder.findMany({
        where: { status: 'DRAFTED', deletedAt: null },
        include: { customer: true, invoice: true },
        orderBy: { createdAt: 'asc' },
      }),
    );
  }

  /** Approve a drafted reminder → mark APPROVED → enqueue the send job. */
  async approve(reminderId: string) {
    return this.prisma.withTenant(async (tx) => {
      const rem = await tx.reminder.findFirst({ where: { id: reminderId, status: 'DRAFTED' } });
      if (!rem) throw new NotFoundException('No drafted reminder with that id');
      const updated = await tx.reminder.update({
        where: { id: reminderId },
        data: { status: 'APPROVED' },
      });
      await this.sendQueue.add(
        'send',
        { reminderId, tenantId: rem.tenantId },
        { attempts: 5, backoff: { type: 'exponential', delay: 5000 } },
      );
      this.log.log(`Reminder ${reminderId} approved and queued for send`);
      return updated;
    });
  }

  /** Draft a reminder for one overdue invoice (called by the ai-draft worker). */
  async draftForInvoice(invoiceId: string) {
    return this.prisma.withTenant(async (tx) => {
      const inv = await tx.invoice.findFirst({
        where: { id: invoiceId, deletedAt: null },
        include: { customer: true, paymentLink: true },
      });
      if (!inv) throw new NotFoundException('Invoice not found');

      const daysOverdue = Math.max(
        0,
        Math.floor((Date.now() - inv.dueDate.getTime()) / 86_400_000),
      );
      const level = this.clerk.nextEscalationLevel(daysOverdue);

      const draft = await this.clerk.draftReminder({
        invoiceId: inv.id,
        escalationLevel: level,
        language: 'hi-IN',
        facts: {
          customerName: inv.customer.name,
          amount: `₹${inv.balanceDue.toString()}`,
          number: inv.number,
          dueDate: inv.dueDate.toISOString().slice(0, 10),
          payUrl: inv.paymentLink?.upiUrl ?? 'https://pay.businessos.ai/…',
        },
      });
      if (!draft) return null; // guardrail rejected → flagged for human elsewhere

      const autopilot = this.clerk.isAutopilotEligible({
        autopilot: inv.customer.autopilot,
        trustScore: inv.customer.trustScore ?? 0,
        approvedUnedited: 0,
        disputesInLast10: 0,
      });

      return tx.reminder.create({
        data: {
          tenantId: inv.tenantId,
          invoiceId: inv.id,
          customerId: inv.customerId,
          channel: 'WHATSAPP',
          escalationLevel: level,
          status: autopilot ? 'APPROVED' : 'DRAFTED',
          body: draft.body,
        },
      });
    });
  }
}
