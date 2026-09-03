import { Injectable, NestMiddleware } from '@nestjs/common';
import { NextFunction, Request, Response } from 'express';
import { tenantStorage } from './tenant-context';

/**
 * Opens an AsyncLocalStorage store for the request once auth has populated
 * req.user (userId + tenantId + roleKey). Everything downstream — services,
 * PrismaService.withTenant() — reads the tenant from this store.
 *
 * Register AFTER the auth guard has run so req.user is present.
 */
@Injectable()
export class TenantMiddleware implements NestMiddleware {
  use(req: Request & { user?: { userId: string; tenantId: string; roleKey: string } }, _res: Response, next: NextFunction): void {
    const user = req.user;
    if (!user?.tenantId) {
      return next(); // unauthenticated / public route — no tenant context
    }
    tenantStorage.run(
      { tenantId: user.tenantId, userId: user.userId, roleKey: user.roleKey },
      () => next(),
    );
  }
}
