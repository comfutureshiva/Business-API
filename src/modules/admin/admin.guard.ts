import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';

/**
 * Platform super-admin guard. Protects cross-tenant admin routes with a single
 * shared secret supplied via the ADMIN_KEY env var, sent as `x-admin-key`.
 * If ADMIN_KEY is not configured, admin access is denied outright.
 */
@Injectable()
export class AdminGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest();
    const key = req.headers['x-admin-key'];
    const expected = process.env.ADMIN_KEY;
    if (!expected) {
      throw new UnauthorizedException('Admin access is not configured (set ADMIN_KEY).');
    }
    if (!key || key !== expected) {
      throw new UnauthorizedException('Invalid admin key.');
    }
    return true;
  }
}
