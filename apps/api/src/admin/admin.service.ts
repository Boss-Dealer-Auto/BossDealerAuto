import { CustomerUpdateMailService } from '../customers/customer-update-mail.service.js';
import { BadRequestException, ConflictException, Injectable, NotFoundException, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { PrismaService } from '../prisma/prisma.service.js';
import { AdminAuthService, hashToken } from './admin-auth.service.js';
import { Prisma } from '../generated/prisma/client.js';
import { MfaService } from './mfa.service.js';
import { PasswordMailService } from './password-mail.service.js';
import { MfaCrypto, newRecoveryCodes, recoveryHash } from './mfa-crypto.js';

const scrypt = promisify(scryptCallback);
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
function body(input: unknown): Record<string, unknown> {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new BadRequestException('Expected a JSON object');
  return input as Record<string, unknown>;
}
function exact(input: Record<string, unknown>, keys: string[]) {
  if (Object.keys(input).some(key => !keys.includes(key))) throw new BadRequestException('Unknown field');
}
function text(value: unknown, key: string, max: number) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) throw new BadRequestException(`${key} must be a nonempty string of at most ${max} characters`);
  return value.trim();
}
function email(value: unknown) {
  const result = text(value, 'email', 254).toLowerCase();
  if (!emailPattern.test(result)) throw new BadRequestException('Invalid email');
  return result;
}
function password(value: unknown) {
  if (typeof value !== 'string' || value.length < 12 || value.length > 128) throw new BadRequestException('Password must be 12 to 128 characters');
  return value;
}
function id(value: string) { if (!uuid.test(value)) throw new BadRequestException('Invalid ID'); return value; }

export async function hashPassword(value: string) {
  const salt = randomBytes(16);
  const key = (await scrypt(value, salt, 64)) as Buffer;
  return `scrypt:${salt.toString('hex')}:${key.toString('hex')}`;
}
export async function verifyPassword(value: string, encoded: string) {
  const [algorithm, saltHex, keyHex] = encoded.split(':');
  if (algorithm !== 'scrypt' || !saltHex || !keyHex || !/^[0-9a-f]{32}$/i.test(saltHex) || !/^[0-9a-f]{128}$/i.test(keyHex)) return false;
  const expected = Buffer.from(keyHex, 'hex');
  const actual = (await scrypt(value, Buffer.from(saltHex, 'hex'), expected.length)) as Buffer;
  return timingSafeEqual(actual, expected);
}

@Injectable()
export class AdminService {
  constructor(private readonly db: PrismaService, private readonly auth: AdminAuthService, private readonly mfa: MfaService, private readonly mail: PasswordMailService, private readonly crypto: MfaCrypto) {}

  private async audit(actorId: string, action: string, entityId: string, oldValues: object, newValues: object) {
    await this.db.auditLog.create({ data: { actorId, action, entityType: 'AdminUser', entityId, oldValues, newValues } });
  }
  private account(user: { id: string; fullName: string; email: string; isActive: boolean; mfaMethod: string; createdAt: Date; updatedAt: Date; roles: { role: { code: string; name: string; permissions: { permission: { code: string } }[] } }[] }) {
    return { id: user.id, fullName: user.fullName, email: user.email, isActive: user.isActive, mfaMethod: user.mfaMethod, createdAt: user.createdAt, updatedAt: user.updatedAt, roles: user.roles.map(x => ({ code: x.role.code, name: x.role.name })), permissions: [...new Set(user.roles.flatMap(x => x.role.permissions.map(p => p.permission.code)))].sort() };
  }
  private readonly userInclude = { roles: { include: { role: { include: { permissions: { include: { permission: true } } } } } } } as const;

  async login(input: unknown, ip: string) {
    const data = body(input); exact(data, ['email', 'password']);
    const address = email(data.email);
    // Consume a slot even for unknown accounts. Neither branch reveals account existence.
    await this.mfa.limit('login-ip', ip, 30, 15);
    await this.mfa.limit('login-email', address, 8, 15);
    const secret = typeof data.password === 'string' ? data.password : '';
    const user = await this.db.adminUser.findUnique({ where: { email: address }, include: this.userInclude });
    // Dummy scrypt keeps unknown users from taking a cheaper path.
    const valid = await verifyPassword(secret, user?.passwordHash ?? 'scrypt:00000000000000000000000000000000:' + '0'.repeat(128));
    if (!user || !user.isActive || !valid) throw new UnauthorizedException('Invalid credentials');
    await this.audit(user.id, 'admin.password.verified', user.id, {}, {});
    const challenge = await this.mfa.challenge(user.id, !user.mfaEnrolledAt, user.mfaMethod === 'EMAIL' ? 'EMAIL' : 'TOTP');
    if (challenge.state === 'MFA_REQUIRED' && challenge.method === 'EMAIL') {
      await this.mfa.sendChallengeCode({ challenge: challenge.challenge }, ip);
      return { ...challenge, emailSent: true };
    }
    return challenge;
  }
  async me(header: string | undefined) { return this.account((await this.auth.session(header)).adminUser); }
  async logout(header: string | undefined) {
    const session = await this.auth.session(header);
    await this.db.adminSession.update({ where: { id: session.id }, data: { revokedAt: new Date() } });
    return { success: true };
  }
  async sessions(header: string | undefined) {
    const session = await this.auth.session(header);
    const items = await this.db.adminSession.findMany({ where: { adminUserId: session.adminUserId, revokedAt: null, expiresAt: { gt: new Date() } }, select: { id: true, createdAt: true, expiresAt: true }, orderBy: { createdAt: 'desc' } });
    return items.map(item => ({ ...item, current: item.id === session.id }));
  }
  async revokeSession(header: string | undefined, sessionId: string) {
    const current = await this.auth.session(header);
    const result = await this.db.adminSession.updateMany({ where: { id: id(sessionId), adminUserId: current.adminUserId, revokedAt: null }, data: { revokedAt: new Date() } });
    if (!result.count) throw new NotFoundException('Session not found');
    return { revoked: true };
  }
  async logoutAll(header: string | undefined) {
    const session = await this.auth.session(header);
    await this.db.adminSession.updateMany({ where: { adminUserId: session.adminUserId, revokedAt: null }, data: { revokedAt: new Date() } });
    return { revoked: true };
  }

  async requestReset(input: unknown, ip: string) {
    const data = body(input); exact(data, ['email']);
    const address = email(data.email);
    await this.mfa.limit('reset-ip', ip, 10, 60);
    await this.mfa.limit('reset-email', address, 3, 60);
    const result = { message: 'If the account exists, reset instructions will be sent.' };
    if (!this.mail.configured) return result;
    const user = await this.db.adminUser.findUnique({ where: { email: address } });
    if (!user?.isActive) return result;
    const resetToken = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + 30 * 60_000);
    const record = await this.db.adminPasswordReset.create({ data: { adminUserId: user.id, tokenHash: hashToken(resetToken), expiresAt } });
    try { await this.mail.sendReset(address, resetToken); }
    catch { await this.db.adminPasswordReset.delete({ where: { id: record.id } }); return result; }
    await this.audit(user.id, 'admin.password.reset-request', user.id, {}, {});
    return result;
  }
  async resetPassword(input: unknown, ip: string) {
    const data = body(input); exact(data, ['token', 'newPassword']);
    await this.mfa.limit('reset-confirm-ip', ip, 10, 60);
    const raw = text(data.token, 'token', 256);
    const newPassword = password(data.newPassword);
    const record = await this.db.adminPasswordReset.findUnique({ where: { tokenHash: hashToken(raw) }, include: { adminUser: true } });
    if (!record || record.consumedAt || record.expiresAt <= new Date() || !record.adminUser.isActive) throw new BadRequestException('Invalid or expired reset link');
    const passwordHash = await hashPassword(newPassword);
    await this.db.$transaction(async tx => {
      const claimed = await tx.adminPasswordReset.updateMany({ where: { id: record.id, consumedAt: null, expiresAt: { gt: new Date() } }, data: { consumedAt: new Date() } });
      if (!claimed.count) throw new BadRequestException('Invalid or expired reset link');
      await tx.adminUser.update({ where: { id: record.adminUserId }, data: { passwordHash } });
      await tx.adminSession.updateMany({ where: { adminUserId: record.adminUserId, revokedAt: null }, data: { revokedAt: new Date() } });
      await tx.adminChallenge.updateMany({ where: { adminUserId: record.adminUserId, consumedAt: null }, data: { consumedAt: new Date() } });
      await tx.auditLog.create({ data: { actorId: record.adminUserId, action: 'admin.password.reset', entityType: 'AdminUser', entityId: record.adminUserId } });
    });
    await new CustomerUpdateMailService(this.db).notice(record.adminUser.email, 'Your password was reset', 'Your staff password was reset. If you did not make this change, contact your administrator immediately.', `password-reset:${record.id}`);
    return { reset: true, next: 'LOGIN_MFA_REQUIRED' };
  }

  private async recentProof(header: string | undefined, input: unknown, ip: string) {
    const session = await this.auth.session(header);
    await this.mfa.limit('security-ip', ip, 15, 15);
    const data = body(input); exact(data, ['password', 'code', 'newPassword']);
    await this.mfa.verifyRecent(session.adminUserId, typeof data.password === 'string' && await verifyPassword(data.password, session.adminUser.passwordHash), data.code);
    return { session, data };
  }
  async changePassword(header: string | undefined, input: unknown, ip: string) {
    const { session, data } = await this.recentProof(header, input, ip);
    const passwordHash = await hashPassword(password(data.newPassword));
    await this.db.$transaction(async tx => {
      await tx.adminUser.update({ where: { id: session.adminUserId }, data: { passwordHash } });
      await tx.adminSession.updateMany({ where: { adminUserId: session.adminUserId, id: { not: session.id }, revokedAt: null }, data: { revokedAt: new Date() } });
      await tx.auditLog.create({ data: { actorId: session.adminUserId, action: 'admin.password.changed', entityType: 'AdminUser', entityId: session.adminUserId } });
    });
    await new CustomerUpdateMailService(this.db).notice(session.adminUser.email, 'Your password changed', 'Your staff password was changed. If you did not make this change, contact your administrator immediately.', `password-change:${session.adminUserId}:${Date.now()}`);
    return { changed: true };
  }
  async startRotation(header: string | undefined, input: unknown, ip: string) {
    const { session } = await this.recentProof(header, input, ip);
    const manualKey = this.crypto.generate();
    await this.db.adminUser.update({ where: { id: session.adminUserId }, data: { pendingTotpEncrypted: this.crypto.encrypt(manualKey), pendingTotpCreatedAt: new Date() } });
    const label = encodeURIComponent(`Boss Dealer Autos:${session.adminUser.email}`);
    return { manualKey, otpauthUri: `otpauth://totp/${label}?secret=${manualKey}&issuer=${encodeURIComponent('Boss Dealer Autos')}&algorithm=SHA1&digits=6&period=30` };
  }
  async rotateRecoveryCodes(header: string | undefined, input: unknown, ip: string) {
    const { session } = await this.recentProof(header, input, ip);
    const recoveryCodes = newRecoveryCodes();
    await this.db.$transaction(async tx => {
      await tx.adminRecoveryCode.deleteMany({ where: { adminUserId: session.adminUserId } });
      await tx.adminRecoveryCode.createMany({ data: recoveryCodes.map(code => ({ adminUserId: session.adminUserId, codeHash: recoveryHash(code) })) });
      await tx.adminSession.updateMany({ where: { adminUserId: session.adminUserId, id: { not: session.id }, revokedAt: null }, data: { revokedAt: new Date() } });
      await tx.auditLog.create({ data: { actorId: session.adminUserId, action: 'admin.mfa.recovery-rotated', entityType: 'AdminUser', entityId: session.adminUserId } });
    });
    return { recoveryCodes };
  }
  async startMethodChange(header: string | undefined, input: unknown, ip: string) {
    const data = body(input); exact(data, ['password', 'code', 'method']);
    if (data.method !== 'EMAIL' && data.method !== 'TOTP') throw new BadRequestException('Invalid verification method');
    const { session } = await this.recentProof(header, { password: data.password, code: data.code }, ip);
    if (data.method === session.adminUser.mfaMethod) throw new ConflictException('This method is already active');
    if (data.method === 'EMAIL') {
      await this.mfa.sendMethodCode(session.adminUserId, session.adminUser.email, ip);
      return { method: 'EMAIL', sent: true };
    }
    const manualKey = this.crypto.generate();
    await this.db.adminUser.update({ where: { id: session.adminUserId }, data: { pendingTotpEncrypted: this.crypto.encrypt(manualKey), pendingTotpCreatedAt: new Date() } });
    const label = encodeURIComponent(`Boss Dealer Autos:${session.adminUser.email}`);
    return { method: 'TOTP', manualKey, otpauthUri: `otpauth://totp/${label}?secret=${manualKey}&issuer=${encodeURIComponent('Boss Dealer Autos')}&algorithm=SHA1&digits=6&period=30` };
  }
  async confirmMethodChange(header: string | undefined, input: unknown, ip: string) {
    const session = await this.auth.session(header);
    await this.mfa.limit('method-confirm-ip', ip, 10, 15);
    const data = body(input); exact(data, ['method', 'code']);
    if (data.method !== 'EMAIL' && data.method !== 'TOTP' || data.method === session.adminUser.mfaMethod) throw new BadRequestException('Invalid verification method');
    const user = await this.db.adminUser.findUnique({ where: { id: session.adminUserId } });
    if (!user?.isActive || user.mfaMethod !== session.adminUser.mfaMethod || user.mfaEnrolledAt?.getTime() !== session.adminUser.mfaEnrolledAt?.getTime()) throw new UnauthorizedException('Invalid verification');
    const method = data.method as 'EMAIL' | 'TOTP';
    const emailRecord = method === 'EMAIL' ? await this.mfa.methodEmailCode(user.id, data.code) : null;
    const { matchingStep } = await import('./mfa-crypto.js');
    const pending = user.pendingTotpEncrypted && user.pendingTotpCreatedAt && user.pendingTotpCreatedAt > new Date(Date.now() - 10 * 60_000);
    const step = data.method === 'TOTP' && pending ? matchingStep(this.crypto.decrypt(user.pendingTotpEncrypted!), data.code, null) : null;
    if (data.method === 'TOTP' && step === null) throw new UnauthorizedException('Invalid verification');
    const recoveryCodes = newRecoveryCodes();
    await this.db.$transaction(async tx => {
      if (emailRecord) {
        const claimed = await tx.adminEmailCode.updateMany({ where: { id: emailRecord.id, consumedAt: null, attempts: { lt: 5 }, expiresAt: { gt: new Date() } }, data: { consumedAt: new Date() } });
        if (!claimed.count) throw new UnauthorizedException('Invalid verification');
      }
      const changed = await tx.adminUser.updateMany({ where: { id: user.id, mfaMethod: user.mfaMethod, isActive: true, ...(method === 'TOTP' ? { pendingTotpEncrypted: user.pendingTotpEncrypted, pendingTotpCreatedAt: { gt: new Date(Date.now() - 10 * 60_000) } } : {}) }, data: { mfaMethod: method, mfaEnrolledAt: new Date(), totpSecretEncrypted: method === 'TOTP' ? user.pendingTotpEncrypted : null, pendingTotpEncrypted: null, pendingTotpCreatedAt: null, lastTotpStep: step } });
      if (!changed.count) throw new UnauthorizedException('Invalid verification');
      await tx.adminRecoveryCode.deleteMany({ where: { adminUserId: user.id } });
      await tx.adminRecoveryCode.createMany({ data: recoveryCodes.map(code => ({ adminUserId: user.id, codeHash: recoveryHash(code) })) });
      await tx.adminSession.updateMany({ where: { adminUserId: user.id, revokedAt: null }, data: { revokedAt: new Date() } });
      await tx.adminChallenge.updateMany({ where: { adminUserId: user.id, consumedAt: null }, data: { consumedAt: new Date() } });
      await tx.adminEmailCode.updateMany({ where: { adminUserId: user.id, consumedAt: null }, data: { consumedAt: new Date() } });
      await tx.auditLog.create({ data: { actorId: user.id, action: 'admin.mfa.method-changed', entityType: 'AdminUser', entityId: user.id, newValues: { method } } });
    });
    await new CustomerUpdateMailService(this.db).notice(user.email, 'Your sign-in security changed', 'Your staff verification method was changed. If you did not make this change, contact your administrator immediately.', `mfa-change:${user.id}:${Date.now()}`);
    return { changed: true, method: data.method, recoveryCodes, next: 'LOGIN_MFA_REQUIRED' };
  }
  async confirmRotation(header: string | undefined, input: unknown, ip: string) {
    const session = await this.auth.session(header);
    await this.mfa.limit('rotate-ip', ip, 10, 15);
    const data = body(input); exact(data, ['code']);
    const user = await this.db.adminUser.findUnique({ where: { id: session.adminUserId } });
    if (!user?.pendingTotpEncrypted || !user.pendingTotpCreatedAt || user.pendingTotpCreatedAt < new Date(Date.now() - 10 * 60_000)) throw new BadRequestException('No recent rotation pending');
    const { matchingStep } = await import('./mfa-crypto.js');
    const step = matchingStep(this.crypto.decrypt(user.pendingTotpEncrypted), data.code, null);
    if (step === null) throw new UnauthorizedException('Invalid code');
    const recoveryCodes = newRecoveryCodes();
    await this.db.$transaction(async tx => {
      const changed = await tx.adminUser.updateMany({ where: { id: user.id, pendingTotpEncrypted: user.pendingTotpEncrypted, pendingTotpCreatedAt: { gt: new Date(Date.now() - 10 * 60_000) }, isActive: true }, data: { totpSecretEncrypted: user.pendingTotpEncrypted, pendingTotpEncrypted: null, pendingTotpCreatedAt: null, lastTotpStep: step, mfaEnrolledAt: new Date() } });
      if (!changed.count) throw new ConflictException('Rotation already completed');
      await tx.adminRecoveryCode.deleteMany({ where: { adminUserId: user.id } });
      await tx.adminRecoveryCode.createMany({ data: recoveryCodes.map(code => ({ adminUserId: user.id, codeHash: recoveryHash(code) })) });
      await tx.adminSession.updateMany({ where: { adminUserId: user.id, revokedAt: null }, data: { revokedAt: new Date() } });
      await tx.auditLog.create({ data: { actorId: user.id, action: 'admin.mfa.rotated', entityType: 'AdminUser', entityId: user.id } });
    });
    // The current session is also invalid after mfaEnrolledAt advances. Sign in again.
    return { rotated: true, recoveryCodes, next: 'LOGIN_MFA_REQUIRED' };
  }
  async resetMfa(header: string | undefined, targetId: string, input: unknown) {
    const session = await this.auth.session(header);
    const actor = await this.auth.superAdmin(header);
    if (session.createdAt < new Date(Date.now() - 10 * 60_000)) throw new UnauthorizedException('Fresh MFA sign-in required');
    const data = body(input); exact(data, ['reason']);
    const reason = text(data.reason, 'reason', 1000);
    if (actor === id(targetId)) throw new ConflictException('Self-approval is not allowed');
    const target = await this.db.adminUser.findUnique({ where: { id: targetId }, include: { roles: { include: { role: true } } } });
    if (!target) throw new NotFoundException('Staff member not found');
    await this.db.$transaction(async tx => {
      if (target.isActive && target.roles.some(x => x.role.code === 'super_admin')) {
        const count = await tx.adminUser.count({ where: { isActive: true, roles: { some: { role: { code: 'super_admin' } } } } });
        if (count <= 1) throw new ConflictException('Cannot reset the last active Super Admin');
      }
      await tx.adminUser.update({ where: { id: targetId }, data: { totpSecretEncrypted: null, pendingTotpEncrypted: null, pendingTotpCreatedAt: null, lastTotpStep: null, mfaEnrolledAt: null } });
      await tx.adminRecoveryCode.deleteMany({ where: { adminUserId: targetId } });
      await tx.adminSession.updateMany({ where: { adminUserId: targetId, revokedAt: null }, data: { revokedAt: new Date() } });
      await tx.adminChallenge.updateMany({ where: { adminUserId: targetId, consumedAt: null }, data: { consumedAt: new Date() } });
        await tx.adminEmailCode.updateMany({ where: { adminUserId: targetId, consumedAt: null }, data: { consumedAt: new Date() } });
      await tx.auditLog.create({ data: { actorId: actor, action: 'admin.mfa.assisted-reset', entityType: 'AdminUser', entityId: targetId, newValues: { reason } } });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    return { reset: true, next: 'MFA_SETUP_REQUIRED' };
  }

  async roles() {
    return this.db.role.findMany({ orderBy: { name: 'asc' }, select: { id: true, code: true, name: true, permissions: { select: { permission: { select: { code: true, description: true } } } } } });
  }
  async staff(query: Record<string, string>) {
    const page = query.page === undefined ? 1 : Number(query.page);
    const pageSize = query.pageSize === undefined ? 20 : Number(query.pageSize);
    if (!Number.isInteger(page) || page < 1 || !Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) throw new BadRequestException('Invalid pagination');
    if (query.role && !['super_admin', 'sales_admin_staff', 'content_admin'].includes(query.role)) throw new BadRequestException('Invalid role');
    if (query.status && !['active', 'suspended'].includes(query.status)) throw new BadRequestException('Invalid status');
    const where = {
      ...(query.role ? { roles: { some: { role: { code: query.role } } } } : {}),
      ...(query.status ? { isActive: query.status === 'active' } : {}),
      ...(query.search ? { OR: [{ fullName: { contains: text(query.search, 'search', 100), mode: 'insensitive' as const } }, { email: { contains: text(query.search, 'search', 100), mode: 'insensitive' as const } }] } : {}),
    };
    const [users, total] = await this.db.$transaction([
      this.db.adminUser.findMany({ where, include: { ...this.userInclude, sessions: { orderBy: { createdAt: 'desc' }, take: 1, select: { createdAt: true } } }, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], skip: (page - 1) * pageSize, take: pageSize }),
      this.db.adminUser.count({ where }),
    ]);
    return { items: users.map(user => ({ ...this.account(user), lastSignInAt: user.sessions[0]?.createdAt ?? null })), total, page, pageSize };
  }
  async staffSummary() {
    const [total, active, pending] = await Promise.all([
      this.db.adminUser.count(), this.db.adminUser.count({ where: { isActive: true } }),
      this.db.adminInvitation.count({ where: { acceptedAt: null, revokedAt: null, expiresAt: { gt: new Date() } } }),
    ]);
    return { total, active, suspended: total - active, pendingInvitations: pending };
  }
  async profile(userId: string) {
    const user = await this.db.adminUser.findUnique({ where: { id: id(userId) }, include: { ...this.userInclude, sessions: { orderBy: { createdAt: 'desc' }, take: 1, select: { createdAt: true } } } });
    if (!user) throw new NotFoundException('Staff member not found');
    return { ...this.account(user), lastSignInAt: user.sessions[0]?.createdAt ?? null };
  }
  async invitations() {
    return this.db.adminInvitation.findMany({ where: { acceptedAt: null, revokedAt: null, expiresAt: { gt: new Date() } }, select: { id: true, fullName: true, email: true, createdAt: true, expiresAt: true, role: { select: { code: true, name: true } }, invitedById: true }, orderBy: { createdAt: 'desc' } });
  }
  async invite(input: unknown, actor: string) {
    if (!this.mail.configured) throw new ServiceUnavailableException('Staff invitation email delivery is not configured');
    const data = body(input); exact(data, ['fullName', 'email', 'roleCode']);
    const fullName = text(data.fullName, 'fullName', 180), address = email(data.email), code = text(data.roleCode, 'roleCode', 80);
    if (!['sales_admin_staff', 'content_admin'].includes(code)) throw new BadRequestException('Only operational roles can be invited');
    const role = await this.db.role.findUnique({ where: { code } });
    if (!role) throw new NotFoundException('Role not seeded');
    if (await this.db.adminUser.findUnique({ where: { email: address } })) throw new ConflictException('Staff account already exists');
    const token = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000);
    const invitation = await this.db.$transaction(async tx => {
      await tx.adminInvitation.updateMany({ where: { email: address, acceptedAt: null, revokedAt: null }, data: { revokedAt: new Date() } });
      const created = await tx.adminInvitation.create({ data: { fullName, email: address, roleId: role.id, tokenHash: hashToken(token), invitedById: actor, expiresAt } });
      await tx.auditLog.create({ data: { actorId: actor, action: 'staff.invite', entityType: 'AdminInvitation', entityId: created.id, newValues: { email: address, roleCode: code } } });
      return created;
    });
    try { await this.mail.sendInvitation(address, token, fullName, expiresAt); }
    catch {
      await this.db.adminInvitation.update({ where: { id: invitation.id }, data: { revokedAt: new Date() } });
      throw new ServiceUnavailableException('Invitation email could not be delivered. Please retry.');
    }
    return { id: invitation.id, fullName, email: address, roleCode: code, expiresAt, delivered: true };
  }
  async revokeInvitation(invitationId: string, actor: string) {
    const result = await this.db.adminInvitation.updateMany({ where: { id: id(invitationId), acceptedAt: null, revokedAt: null }, data: { revokedAt: new Date() } });
    if (!result.count) throw new NotFoundException('Pending invitation not found');
    await this.db.auditLog.create({ data: { actorId: actor, action: 'staff.invitation.revoke', entityType: 'AdminInvitation', entityId: invitationId } });
    return { revoked: true };
  }
  async accept(input: unknown, ip: string) {
    const data = body(input); exact(data, ['token', 'password']);
    await this.mfa.limit('invitation-ip', ip, 10, 60);
    const token = text(data.token, 'token', 256);
    const secret = password(data.password);
    const invitation = await this.db.adminInvitation.findUnique({ where: { tokenHash: hashToken(token) } });
    if (!invitation || invitation.revokedAt || invitation.acceptedAt || invitation.expiresAt <= new Date()) throw new BadRequestException('Invitation is invalid or expired');
    if (await this.db.adminUser.findUnique({ where: { email: invitation.email } })) throw new ConflictException('Staff account already exists');
    const passwordHash = await hashPassword(secret);
    const user = await this.db.$transaction(async tx => {
      const claimed = await tx.adminInvitation.updateMany({ where: { id: invitation.id, acceptedAt: null, revokedAt: null, expiresAt: { gt: new Date() } }, data: { acceptedAt: new Date() } });
      if (!claimed.count) throw new ConflictException('Invitation has already been used');
      const created = await tx.adminUser.create({ data: { fullName: invitation.fullName, email: invitation.email, passwordHash, roles: { create: { roleId: invitation.roleId } } } });
      await tx.auditLog.create({ data: { actorId: invitation.invitedById, action: 'staff.invitation.accept', entityType: 'AdminUser', entityId: created.id, newValues: { email: invitation.email } } });
      return created;
    });
    return { id: user.id, fullName: user.fullName, email: user.email };
  }
  async updateStaff(userId: string, input: unknown, actor: string) {
    const data = body(input); exact(data, ['fullName', 'roleCode', 'isActive']);
    if (!Object.keys(data).length) throw new BadRequestException('No changes supplied');
    const before = await this.db.adminUser.findUnique({ where: { id: id(userId) }, include: { roles: { include: { role: true } } } });
    if (!before) throw new NotFoundException('Staff member not found');
    if (before.id === actor && data.isActive === false) throw new ConflictException('Cannot suspend your own account');
    const previousRoles = before.roles.map(r => r.role.code);
    if (data.fullName !== undefined) data.fullName = text(data.fullName, 'fullName', 180);
    if (data.isActive !== undefined && typeof data.isActive !== 'boolean') throw new BadRequestException('isActive must be boolean');
    let roleId: string | undefined;
    if (data.roleCode !== undefined) {
      const roleCode = text(data.roleCode, 'roleCode', 80);
      if (!['super_admin', 'sales_admin_staff', 'content_admin'].includes(roleCode)) throw new BadRequestException('Invalid role');
      if (before.id === actor && roleCode !== 'super_admin' && previousRoles.includes('super_admin')) throw new ConflictException('Cannot remove your own Super Admin role');
      roleId = (await this.db.role.findUnique({ where: { code: roleCode } }))?.id;
      if (!roleId) throw new NotFoundException('Role not seeded');
    }
    const updated = await this.db.$transaction(async tx => {
      if (before.isActive && previousRoles.includes('super_admin') && (data.isActive === false || (data.roleCode && data.roleCode !== 'super_admin'))) {
        const admins = await tx.adminUser.count({ where: { isActive: true, roles: { some: { role: { code: 'super_admin' } } } } });
        if (admins <= 1) throw new ConflictException('Cannot remove the last active Super Admin');
      }
      const user = await tx.adminUser.update({ where: { id: before.id }, data: { ...(data.fullName !== undefined ? { fullName: data.fullName as string } : {}), ...(data.isActive !== undefined ? { isActive: data.isActive as boolean } : {}) } });
      if (roleId) {
        await tx.adminUserRole.deleteMany({ where: { adminUserId: before.id } });
        await tx.adminUserRole.create({ data: { adminUserId: before.id, roleId } });
      }
      if (data.isActive === false || roleId) await tx.adminSession.updateMany({ where: { adminUserId: before.id, revokedAt: null }, data: { revokedAt: new Date() } });
      await tx.auditLog.create({ data: { actorId: actor, action: 'staff.update', entityType: 'AdminUser', entityId: before.id, oldValues: { fullName: before.fullName, isActive: before.isActive, roles: previousRoles }, newValues: { fullName: user.fullName, isActive: user.isActive, roles: data.roleCode ? [data.roleCode as string] : previousRoles } } });
      return user;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    return this.profile(updated.id);
  }
  async auditHistory(query: Record<string, string>) {
    const page = query.page === undefined ? 1 : Number(query.page);
    const pageSize = query.pageSize === undefined ? 20 : Number(query.pageSize);
    if (!Number.isInteger(page) || page < 1 || !Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) throw new BadRequestException('Invalid pagination');
    const where = { ...(query.actorId ? { actorId: id(query.actorId) } : {}), ...(query.entityType ? { entityType: text(query.entityType, 'entityType', 100) } : {}) };
    const [items, total] = await this.db.$transaction([
      this.db.auditLog.findMany({ where, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], skip: (page - 1) * pageSize, take: pageSize, include: { actor: { select: { id: true, fullName: true, email: true } } } }),
      this.db.auditLog.count({ where }),
    ]);
    return { items, total, page, pageSize };
  }
}
