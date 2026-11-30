import { ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service.js';

export const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

@Injectable()
export class AdminAuthService {
  constructor(private readonly db: PrismaService) {}

  async session(header: string | undefined) {
    const match = /^Bearer (\S+)$/i.exec(header ?? '');
    if (!match) throw new UnauthorizedException('Staff session required');
    const session = await this.db.adminSession.findUnique({
      where: { tokenHash: hashToken(match[1]!) },
      include: { adminUser: { include: { roles: { include: { role: { include: { permissions: { include: { permission: true } } } } } } } } },
    });
    if (!session || session.revokedAt || session.expiresAt <= new Date() || !session.adminUser.isActive || !session.adminUser.mfaEnrolledAt || (session.adminUser.mfaMethod === 'TOTP' && !session.adminUser.totpSecretEncrypted) || session.createdAt < session.adminUser.mfaEnrolledAt) throw new UnauthorizedException('Staff session expired or revoked');
    return session;
  }

  async require(header: string | undefined, permission: string) {
    const session = await this.session(header);
    if (!session.adminUser.roles.some(entry => entry.role.permissions.some(item => item.permission.code === permission))) throw new ForbiddenException('Insufficient permission');
    return session.adminUserId;
  }

  async superAdmin(header: string | undefined) {
    const session = await this.session(header);
    if (!session.adminUser.roles.some(entry => entry.role.code === 'super_admin')) throw new ForbiddenException('Super Admin required');
    return session.adminUserId;
  }
}
