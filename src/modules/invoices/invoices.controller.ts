import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../common/auth/jwt-auth.guard';
import { RolesGuard } from '../../common/auth/roles.guard';
import { Roles } from '../../common/auth/roles.decorator';
import { InvoicesService } from './invoices.service';
import { RemindersService } from '../reminders/reminders.service';

@Controller('invoices')
@UseGuards(JwtAuthGuard, RolesGuard)
export class InvoicesController {
  constructor(
    private readonly invoices: InvoicesService,
    private readonly reminders: RemindersService,
  ) {}

  @Get('open')
  @Roles('OWNER', 'MANAGER', 'ACCOUNTANT', 'VIEWER')
  listOpen() {
    return this.invoices.listOpen();
  }

  /** Add a new bill. If it's already overdue, ask the AI clerk to draft a reminder. */
  @Post()
  @Roles('OWNER', 'MANAGER')
  async create(@Body() body: { customerName: string; amount: number; dueDate?: string }) {
    const inv = await this.invoices.create(body);
    if (new Date(inv.dueDate).getTime() < Date.now()) {
      try {
        await this.reminders.draftForInvoice(inv.id);
      } catch {
        // best-effort: a failed draft shouldn't block adding the bill
      }
    }
    return inv;
  }

  /** UPI collection link + QR for a bill, so the customer can pay you directly. */
  @Get(':id/payment-link')
  @Roles('OWNER', 'MANAGER', 'ACCOUNTANT', 'VIEWER')
  paymentLink(@Param('id') id: string) {
    return this.invoices.paymentLink(id);
  }

  /** Record a payment against a bill (defaults to the full balance). */
  @Post(':id/pay')
  @Roles('OWNER', 'MANAGER', 'ACCOUNTANT')
  recordPayment(@Param('id') id: string, @Body() body: { amount?: number }) {
    return this.invoices.recordPayment(id, body?.amount);
  }
}
