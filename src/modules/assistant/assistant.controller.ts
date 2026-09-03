import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../common/auth/jwt-auth.guard';
import { RolesGuard } from '../../common/auth/roles.guard';
import { Roles } from '../../common/auth/roles.decorator';
import { AssistantService } from './assistant.service';

@Controller('assistant')
@UseGuards(JwtAuthGuard, RolesGuard)
export class AssistantController {
  constructor(private readonly assistant: AssistantService) {}

  /** Ask a natural-language question about the business. */
  @Post('ask')
  @Roles('OWNER', 'MANAGER', 'ACCOUNTANT', 'VIEWER')
  ask(@Body() body: { question: string }) {
    return this.assistant.ask(body?.question ?? '');
  }

  /** The "Good Morning" brief for the home dashboard. */
  @Get('brief')
  @Roles('OWNER', 'MANAGER', 'ACCOUNTANT', 'VIEWER')
  brief() {
    return this.assistant.brief();
  }
}
