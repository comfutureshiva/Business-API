import { Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../common/auth/jwt-auth.guard';
import { RolesGuard } from '../../common/auth/roles.guard';
import { Roles } from '../../common/auth/roles.decorator';
import { RemindersService } from './reminders.service';

@Controller('reminders')
@UseGuards(JwtAuthGuard, RolesGuard)
export class RemindersController {
  constructor(private readonly reminders: RemindersService) {}

  /** The owner's approval queue (the Session 3 "review drafted reminders" screen). */
  @Get('drafted')
  @Roles('OWNER', 'MANAGER')
  listDrafted() {
    return this.reminders.listDrafted();
  }

  /** One-tap approve → send. */
  @Post(':id/approve')
  @Roles('OWNER', 'MANAGER')
  approve(@Param('id') id: string) {
    return this.reminders.approve(id);
  }
}
