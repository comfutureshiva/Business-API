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

  /**
   * Self-serve sign-up for a new business.
   * body: { phone, businessName, ownerName? }
   * In production this comes AFTER OTP verification of the phone.
   */
  @Post('signup')
  signup(@Body() body: { phone: string; businessName: string; ownerName?: string }) {
    return this.auth.signup(body);
  }
}
