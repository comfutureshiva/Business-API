import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../common/auth/jwt-auth.guard';
import { RolesGuard } from '../../common/auth/roles.guard';
import { Roles } from '../../common/auth/roles.decorator';
import { SuppliersService } from './suppliers.service';

@Controller('suppliers')
@UseGuards(JwtAuthGuard, RolesGuard)
export class SuppliersController {
  constructor(private readonly suppliers: SuppliersService) {}

  @Get()
  @Roles('OWNER', 'MANAGER', 'ACCOUNTANT', 'VIEWER')
  listSuppliers() {
    return this.suppliers.listSuppliers();
  }

  @Get('purchases')
  @Roles('OWNER', 'MANAGER', 'ACCOUNTANT', 'VIEWER')
  listPurchases() {
    return this.suppliers.listPurchases();
  }

  @Post('purchases')
  @Roles('OWNER', 'MANAGER', 'ACCOUNTANT')
  createPurchase(
    @Body() body: { supplierName: string; amount: number; description: string; productName?: string; qty?: number },
  ) {
    return this.suppliers.createPurchase(body);
  }
}
