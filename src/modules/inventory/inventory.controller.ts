import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../common/auth/jwt-auth.guard';
import { RolesGuard } from '../../common/auth/roles.guard';
import { Roles } from '../../common/auth/roles.decorator';
import { InventoryService } from './inventory.service';

@Controller('inventory')
@UseGuards(JwtAuthGuard, RolesGuard)
export class InventoryController {
  constructor(private readonly inventory: InventoryService) {}

  @Get()
  @Roles('OWNER', 'MANAGER', 'ACCOUNTANT', 'VIEWER')
  list() {
    return this.inventory.list();
  }

  @Post()
  @Roles('OWNER', 'MANAGER')
  create(@Body() body: { name: string; stock?: number; lowStockAt?: number; price?: number; unit?: string }) {
    return this.inventory.create(body);
  }

  @Post(':id/adjust')
  @Roles('OWNER', 'MANAGER')
  adjust(@Param('id') id: string, @Body() body: { delta: number }) {
    return this.inventory.adjust(id, body?.delta ?? 0);
  }
}
