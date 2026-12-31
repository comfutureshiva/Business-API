import { BadRequestException, ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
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

  /**
   * Self-serve onboarding: a new shop owner registers their business.
   * Creates the tenant, an OWNER role, the user, and the membership, then logs
   * them straight in. Cross-tenant creation, so it uses the raw client (no
   * withTenant) — same pattern as the seed.
   *
   * NOTE: no OTP yet. In production, verify the phone with a one-time code
   * BEFORE calling this.
   */
  async signup(input: { phone: string; businessName: string; ownerName?: string }) {
    const phone = (input.phone || '').trim();
    const businessName = (input.businessName || '').trim();
    if (!phone) throw new BadRequestException('Phone number is required');
    if (!businessName) throw new BadRequestException('Business name is required');

    const existing = await this.prisma.user.findUnique({
      where: { phone },
      include: { memberships: true },
    });
    if (existing && existing.memberships.length > 0) {
      throw new ConflictException('An account already exists for this phone — please log in instead.');
    }

    const tenant = await this.prisma.tenant.create({
      data: { name: businessName, plan: 'FREE', upiName: businessName, status: 'PENDING' },
    });
    const ownerRole = await this.prisma.role.create({
      data: { tenantId: tenant.id, key: 'OWNER', permissions: ['*'] },
    });
    const user =
      existing ??
      (await this.prisma.user.create({
        data: { phone, name: (input.ownerName || '').trim() || businessName },
      }));
    await this.prisma.membership.create({
      data: { tenantId: tenant.id, userId: user.id, roleId: ownerRole.id },
    });

    // No tokens yet — a new business waits for admin approval before it can log in.
    return {
      status: 'PENDING',
      message: 'Account created! Your business is awaiting approval. We’ll let you in shortly.',
      business: tenant.name,
    };
  }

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

    // Approval gate: a business can log in only once an admin approves it.
    const status = membership.tenant.status;
    if (status === 'PENDING') {
      throw new UnauthorizedException('Your business is awaiting approval. Please try again later.');
    }
    if (status === 'SUSPENDED') {
      throw new UnauthorizedException('This account has been suspended. Contact support.');
    }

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
