import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../common/auth/jwt-auth.guard';
import { RolesGuard } from '../../common/auth/roles.guard';
import { Roles } from '../../common/auth/roles.decorator';
import { ExpensesService } from './expenses.service';

type Category = 'STOCK' | 'RENT' | 'SALARY' | 'TRANSPORT' | 'UTILITIES' | 'OTHER';

@Controller('expenses')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ExpensesController {
  constructor(private readonly expenses: ExpensesService) {}

  @Get()
  @Roles('OWNER', 'MANAGER', 'ACCOUNTANT', 'VIEWER')
  list() {
    return this.expenses.list();
  }

  @Get('summary')
  @Roles('OWNER', 'MANAGER', 'ACCOUNTANT', 'VIEWER')
  summary() {
    return this.expenses.summary();
  }

  @Post()
  @Roles('OWNER', 'MANAGER', 'ACCOUNTANT')
  create(@Body() body: { description: string; amount: number; category?: Category; spentAt?: string }) {
    return this.expenses.create(body);
  }
}
