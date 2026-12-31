import { Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { AdminGuard } from './admin.guard';
import { AdminService } from './admin.service';

@Controller('admin')
@UseGuards(AdminGuard)
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  /** Lets the admin panel validate the key before loading. */
  @Get('ping')
  ping() {
    return { ok: true };
  }

  @Get('stats')
  stats() {
    return this.admin.stats();
  }

  @Get('businesses')
  businesses() {
    return this.admin.businesses();
  }

  @Post('businesses/:id/approve')
  approve(@Param('id') id: string) {
    return this.admin.setStatus(id, 'APPROVED');
  }

  @Post('businesses/:id/suspend')
  suspend(@Param('id') id: string) {
    return this.admin.setStatus(id, 'SUSPENDED');
  }

  @Post('businesses/:id/pending')
  pending(@Param('id') id: string) {
    return this.admin.setStatus(id, 'PENDING');
  }
}
