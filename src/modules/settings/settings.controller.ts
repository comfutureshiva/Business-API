import { Body, Controller, Get, Patch, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../common/auth/jwt-auth.guard';
import { RolesGuard } from '../../common/auth/roles.guard';
import { Roles } from '../../common/auth/roles.decorator';
import { SettingsService } from './settings.service';

@Controller('settings')
@UseGuards(JwtAuthGuard, RolesGuard)
export class SettingsController {
  constructor(private readonly settings: SettingsService) {}

  @Get()
  @Roles('OWNER', 'MANAGER', 'ACCOUNTANT', 'VIEWER')
  get() {
    return this.settings.get();
  }

  @Patch()
  @Roles('OWNER', 'MANAGER')
  update(@Body() body: { name?: string; upiVpa?: string; upiName?: string }) {
    return this.settings.update(body);
  }
}
