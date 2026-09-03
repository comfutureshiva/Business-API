import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../common/auth/jwt-auth.guard';
import { RolesGuard } from '../../common/auth/roles.guard';
import { Roles } from '../../common/auth/roles.decorator';
import { QuotationsService } from './quotations.service';

@Controller('quotations')
@UseGuards(JwtAuthGuard, RolesGuard)
export class QuotationsController {
  constructor(private readonly quotations: QuotationsService) {}

  @Get()
  @Roles('OWNER', 'MANAGER', 'ACCOUNTANT', 'VIEWER')
  list() {
    return this.quotations.list();
  }

  @Post()
  @Roles('OWNER', 'MANAGER')
  create(@Body() body: { customerName: string; amount: number; validUntil?: string }) {
    return this.quotations.create(body);
  }

  @Post(':id/convert')
  @Roles('OWNER', 'MANAGER')
  convert(@Param('id') id: string) {
    return this.quotations.convert(id);
  }
}
