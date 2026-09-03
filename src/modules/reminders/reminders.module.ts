import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { RemindersService } from './reminders.service';
import { RemindersController } from './reminders.controller';
import { WhatsappSendProcessor } from './whatsapp-send.processor';
import { AiModule } from '../ai/ai.module';
import { QUEUES } from '../../queues/queue.constants';

@Module({
  imports: [AiModule, BullModule.registerQueue({ name: QUEUES.WHATSAPP_SEND })],
  controllers: [RemindersController],
  providers: [RemindersService, WhatsappSendProcessor],
  exports: [RemindersService],
})
export class RemindersModule {}
