import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../common/auth/jwt-auth.guard';
import { RolesGuard } from '../../common/auth/roles.guard';
import { Roles } from '../../common/auth/roles.decorator';
import { CustomersService } from './customers.service';

@Controller('customers')
@UseGuards(JwtAuthGuard, RolesGuard)
export class CustomersController {
  constructor(private readonly customers: CustomersService) {}

  @Get()
  @Roles('OWNER', 'MANAGER', 'ACCOUNTANT', 'VIEWER')
  list(@Query('q') q?: string) {
    return this.customers.list(q);
  }

  @Get(':id')
  @Roles('OWNER', 'MANAGER', 'ACCOUNTANT', 'VIEWER')
  get(@Param('id') id: string) {
    return this.customers.get(id);
  }

  @Post()
  @Roles('OWNER', 'MANAGER')
  create(@Body() body: { name: string; type?: 'RETAILER' | 'DISTRIBUTOR' | 'INDIVIDUAL' | 'BUSINESS' }) {
    return this.customers.create(body);
  }
}
