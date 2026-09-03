import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../common/prisma/prisma.service';

/**
 * Phone-first auth. The token carries userId + the ACTIVE tenant + roleKey, so a
 * user who belongs to multiple businesses gets a token per tenant. Auth lookups
 * are cross-tenant (Membership resolves the tenant) so they use the raw client,
 * NOT prisma.withTenant().
 */
@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  /** Exchange a (verified) phone for tokens scoped to one of the user's tenants. */
  async issueTokens(phone: string, tenantId?: string) {
    const user = await this.prisma.user.findUnique({
      where: { phone },
      include: { memberships: { include: { role: true, tenant: true } } },
    });
    if (!user || user.memberships.length === 0) {
      throw new UnauthorizedException('No account for this phone');
    }

    const membership =
      user.memberships.find((m) => !tenantId || m.tenantId === tenantId) ??
      user.memberships[0];

    const payload = { sub: user.id, tenantId: membership.tenantId, roleKey: membership.role.key };
    return {
      accessToken: await this.jwt.signAsync(payload, {
        secret: this.config.getOrThrow('jwt.secret'),
        expiresIn: this.config.get('jwt.accessTtl'),
      }),
      tenant: membership.tenant.name,
      role: membership.role.key,
    };
  }
}
