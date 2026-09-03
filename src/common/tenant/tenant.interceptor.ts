import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable } from 'rxjs';
import { tenantStorage } from './tenant-context';

/**
 * Establishes the request's tenant context AFTER the auth guard has populated
 * req.user. (A NestMiddleware can't do this — middleware runs before guards, so
 * req.user isn't set yet. Interceptors run after guards, which is what we need.)
 *
 * We subscribe to the downstream handler INSIDE tenantStorage.run(...) so the
 * whole handler executes within the AsyncLocalStorage context, and
 * PrismaService.withTenant() can read the tenant to set `app.tenant_id`.
 */
@Injectable()
export class TenantInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = context.switchToHttp().getRequest();
    const user = req.user as { userId: string; tenantId: string; roleKey: string } | undefined;

    if (!user?.tenantId) {
      return next.handle(); // public route (e.g. login) — no tenant context
    }

    return new Observable((subscriber) => {
      tenantStorage.run(
        { tenantId: user.tenantId, userId: user.userId, roleKey: user.roleKey },
        () => {
          next.handle().subscribe({
            next: (v) => subscriber.next(v),
            error: (e) => subscriber.error(e),
            complete: () => subscriber.complete(),
          });
        },
      );
    });
  }
}
