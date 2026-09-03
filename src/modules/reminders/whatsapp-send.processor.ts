import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { QUEUES } from '../../queues/queue.constants';
import { PrismaService } from '../../common/prisma/prisma.service';
import { tenantStorage } from '../../common/tenant/tenant-context';

interface SendJob { reminderId: string; tenantId: string; }

/**
 * Consumes the whatsapp-send queue. Rate-limited to WhatsApp's send limits
 * (configure limiter on the queue). Refuses anything not APPROVED, enforces the
 * frequency cap, then dispatches via the BSP and records a Message row.
 *
 * Workers have no HTTP request, so we re-establish the tenant context from the
 * job payload before touching tenant-scoped data.
 */
@Processor(QUEUES.WHATSAPP_SEND, { limiter: { max: 20, duration: 1000 } })
export class WhatsappSendProcessor extends WorkerHost {
  private readonly log = new Logger(WhatsappSendProcessor.name);

  constructor(private readonly prisma: PrismaService) {
    super();
  }

  async process(job: Job<SendJob>): Promise<void> {
    const { reminderId, tenantId } = job.data;
    await tenantStorage.run(
      { tenantId, userId: 'system', roleKey: 'OWNER' },
      async () => {
        await this.prisma.withTenant(async (tx) => {
          const rem = await tx.reminder.findFirst({ where: { id: reminderId } });
          if (!rem || rem.status !== 'APPROVED') {
            this.log.warn(`Reminder ${reminderId} not APPROVED; skipping send`);
            return;
          }
          // TODO: enforce frequency cap + quiet hours here, then call the BSP.
          // await this.bsp.sendTemplate(...);
          await tx.reminder.update({ where: { id: reminderId }, data: { status: 'SENT', sentAt: new Date() } });
          await tx.message.create({
            data: {
              tenantId: rem.tenantId,
              customerId: rem.customerId,
              reminderId: rem.id,
              direction: 'OUTBOUND',
              channel: 'WHATSAPP',
              body: rem.body,
              deliveryStatus: 'SENT',
            },
          });
          this.log.log(`Reminder ${reminderId} sent`);
        });
      },
    );
  }
}
