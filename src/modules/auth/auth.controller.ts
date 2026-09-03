import { Body, Controller, Post } from '@nestjs/common';
import { AuthService } from './auth.service';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  /**
   * Demo login. In production this comes AFTER OTP verification of the phone.
   * body: { phone, tenantId? }
   */
  @Post('login')
  login(@Body() body: { phone: string; tenantId?: string }) {
    return this.auth.issueTokens(body.phone, body.tenantId);
  }
}
