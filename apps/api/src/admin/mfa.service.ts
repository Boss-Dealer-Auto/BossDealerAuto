import { BadRequestException, ForbiddenException, HttpException, HttpStatus, Injectable, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { randomBytes, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service.js';
import { AdminAuthService, hashToken } from './admin-auth.service.js';
import { MfaCrypto, matchingStep, newRecoveryCodes, recoveryHash } from './mfa-crypto.js';
import { PasswordMailService } from './password-mail.service.js';

const invalid = () => new UnauthorizedException('Invalid or expired challenge or code');
function object(value: unknown, keys: string[]) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new BadRequestException('Expected a JSON object');
  const record = value as Record<string, unknown>;
  if (Object.keys(record).some(key => !keys.includes(key))) throw new BadRequestException('Unknown field');
  return record;
}
function token(value: unknown) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]{40,100}$/.test(value)) throw invalid();
  return value;
}

@Injectable()
export class MfaService {
  constructor(private readonly db: PrismaService, private readonly auth: AdminAuthService, private readonly crypto: MfaCrypto, private readonly mail: PasswordMailService) {}

  async limit(kind: string, identifier: string, max: number, minutes: number) {
    const keyHash = hashToken(`${kind}:${identifier}`);
    const windowMs = minutes * 60_000;
    const windowStart = new Date(Math.floor(Date.now() / windowMs) * windowMs);
    // One statement serializes concurrent increments on the bucket's unique key.
    const rows = await this.db.$queryRaw<{ count: number }[]>`
      INSERT INTO admin_rate_buckets (id, key_hash, window_start, count)
      VALUES (${randomUUID()}::uuid, ${keyHash}, ${windowStart}, 1)
      ON CONFLICT (key_hash, window_start)
      DO UPDATE SET count = admin_rate_buckets.count + 1
      RETURNING count
    `;
    if (!rows[0] || rows[0].count > max) throw new HttpException('Try again later', HttpStatus.TOO_MANY_REQUESTS);
  }

  async challenge(userId: string, setup: boolean, method: 'EMAIL' | 'TOTP' = 'TOTP') {
    const challenge = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + 5 * 60_000);
    await this.db.adminChallenge.create({ data: { adminUserId: userId, tokenHash: hashToken(challenge), purpose: setup ? 'MFA_SETUP' : 'MFA_VERIFY', expiresAt } });
    return { challenge, state: setup ? 'MFA_SETUP_REQUIRED' : 'MFA_REQUIRED', method: setup ? null : method, expiresAt };
  }

  private async checkChallenge(raw: unknown, purpose: 'MFA_SETUP' | 'MFA_VERIFY') {
    const entry = await this.db.adminChallenge.findUnique({ where: { tokenHash: hashToken(token(raw)) }, include: { adminUser: true } });
    if (!entry || entry.purpose !== purpose || entry.consumedAt || entry.expiresAt <= new Date() || entry.attempts >= 5 || !entry.adminUser.isActive) throw invalid();
    return entry;
  }
  private async failed(challengeId: string) {
    await this.db.adminChallenge.updateMany({ where: { id: challengeId, consumedAt: null }, data: { attempts: { increment: 1 } } });
    throw invalid();
  }
  private async sendCode(userId: string, email: string, purpose: string, challengeId?: string) {
    if (!this.mail.mfaConfigured) throw new ServiceUnavailableException('Email verification is not configured');
    const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
    const id = randomUUID();
    await this.db.adminEmailCode.updateMany({ where: { adminUserId: userId, purpose, consumedAt: null }, data: { consumedAt: new Date() } });
    await this.db.adminEmailCode.create({ data: { id, adminUserId: userId, challengeId, purpose, codeHash: this.crypto.hashEmailCode(id, code), expiresAt: new Date(Date.now() + 5 * 60_000) } });
    try { await this.mail.sendMfaCode(email, code); }
    catch { await this.db.adminEmailCode.update({ where: { id }, data: { consumedAt: new Date() } }); throw new ServiceUnavailableException('Could not send verification email'); }
    return { sent: true, expiresInSeconds: 300 };
  }
  private async emailCode(userId: string, purpose: string, code: unknown, challengeId?: string) {
    if (typeof code !== 'string' || !/^\d{6}$/.test(code)) throw invalid();
    const record = await this.db.adminEmailCode.findFirst({ where: { adminUserId: userId, challengeId: challengeId ?? null, purpose, consumedAt: null, expiresAt: { gt: new Date() }, attempts: { lt: 5 } }, orderBy: { createdAt: 'desc' } });
    if (!record) throw invalid();
    const expected = Buffer.from(record.codeHash, 'hex');
    const actual = Buffer.from(this.crypto.hashEmailCode(record.id, code), 'hex');
    if (!timingSafeEqual(expected, actual)) {
      await this.db.adminEmailCode.updateMany({ where: { id: record.id, consumedAt: null }, data: { attempts: { increment: 1 } } });
      throw invalid();
    }
    return record;
  }
  async sendChallengeCode(input: unknown, ip: string) {
    const data = object(input, ['challenge']);
    await this.limit('email-mfa-ip', ip, 10, 15);
    const raw = token(data.challenge);
    const entry = await this.db.adminChallenge.findUnique({ where: { tokenHash: hashToken(raw) }, include: { adminUser: true } });
    if (!entry || !['MFA_SETUP', 'MFA_VERIFY'].includes(entry.purpose) || entry.consumedAt || entry.expiresAt <= new Date() || entry.attempts >= 5 || !entry.adminUser.isActive) throw invalid();
    if (entry.purpose === 'MFA_SETUP' ? entry.adminUser.mfaEnrolledAt !== null : entry.adminUser.mfaMethod !== 'EMAIL' || !entry.adminUser.mfaEnrolledAt) throw invalid();
    await this.limit('email-mfa-account', entry.adminUserId, 4, 15);
    return this.sendCode(entry.adminUserId, entry.adminUser.email, entry.purpose, entry.id);
  }
  async confirmEmail(input: unknown, ip: string) {
    const data = object(input, ['challenge', 'code']);
    await this.limit('email-setup-ip', ip, 15, 15);
    const entry = await this.checkChallenge(data.challenge, 'MFA_SETUP');
    if (entry.adminUser.mfaEnrolledAt) throw invalid();
    const record = await this.emailCode(entry.adminUserId, 'MFA_SETUP', data.code, entry.id);
    const recoveryCodes = newRecoveryCodes();
    await this.db.$transaction(async tx => {
      const claimed = await tx.adminChallenge.updateMany({ where: { id: entry.id, consumedAt: null, expiresAt: { gt: new Date() } }, data: { consumedAt: new Date() } });
      const used = await tx.adminEmailCode.updateMany({ where: { id: record.id, consumedAt: null, attempts: { lt: 5 }, expiresAt: { gt: new Date() } }, data: { consumedAt: new Date() } });
      if (!claimed.count || !used.count) throw invalid();
      const activated = await tx.adminUser.updateMany({ where: { id: entry.adminUserId, isActive: true, mfaEnrolledAt: null }, data: { mfaMethod: 'EMAIL', mfaEnrolledAt: new Date(), pendingTotpEncrypted: null, pendingTotpCreatedAt: null } });
      if (!activated.count) throw invalid();
      await tx.adminRecoveryCode.createMany({ data: recoveryCodes.map(code => ({ adminUserId: entry.adminUserId, codeHash: recoveryHash(code) })) });
      await tx.auditLog.create({ data: { actorId: entry.adminUserId, action: 'admin.mfa.email-enrolled', entityType: 'AdminUser', entityId: entry.adminUserId } });
    });
    return { enrolled: true, recoveryCodes };
  }
  async sendSecurityCode(header: string | undefined, ip: string) {
    const session = await this.auth.session(header);
    if (session.adminUser.mfaMethod !== 'EMAIL') throw new ForbiddenException('Email is not the current verification method');
    await this.limit('security-email-ip', ip, 10, 15);
    await this.limit('security-email-account', session.adminUserId, 4, 15);
    return this.sendCode(session.adminUserId, session.adminUser.email, 'SECURITY');
  }
  async sendMethodCode(userId: string, email: string, ip: string) {
    await this.limit('method-email-ip', ip, 10, 15);
    await this.limit('method-email-account', userId, 4, 15);
    return this.sendCode(userId, email, 'METHOD_EMAIL');
  }
  async methodEmailCode(userId: string, code: unknown) { return this.emailCode(userId, 'METHOD_EMAIL', code); }
  async setup(input: unknown, ip: string) {
    const data = object(input, ['challenge']);
    const entry = await this.checkChallenge(data.challenge, 'MFA_SETUP');
    await this.limit('setup-ip', ip, 20, 15);
    if (entry.adminUser.mfaEnrolledAt) throw new ForbiddenException('MFA already enabled');
    // Reuse a still-valid pending key so a repeated page load cannot replace a key already scanned.
    const pendingValid = entry.adminUser.pendingTotpEncrypted && entry.adminUser.pendingTotpCreatedAt && entry.adminUser.pendingTotpCreatedAt > new Date(Date.now() - 10 * 60_000);
    const manualKey = pendingValid ? this.crypto.decrypt(entry.adminUser.pendingTotpEncrypted!) : this.crypto.generate();
    if (!pendingValid) await this.db.adminUser.update({ where: { id: entry.adminUserId }, data: { pendingTotpEncrypted: this.crypto.encrypt(manualKey), pendingTotpCreatedAt: new Date() } });
    const label = encodeURIComponent(`Boss Dealer Autos:${entry.adminUser.email}`);
    const otpauthUri = `otpauth://totp/${label}?secret=${manualKey}&issuer=${encodeURIComponent('Boss Dealer Autos')}&algorithm=SHA1&digits=6&period=30`;
    return { otpauthUri, manualKey };
  }

  async confirm(input: unknown, ip: string) {
    const data = object(input, ['challenge', 'code']);
    await this.limit('setup-confirm-ip', ip, 15, 15);
    const entry = await this.checkChallenge(data.challenge, 'MFA_SETUP');
    if (!entry.adminUser.pendingTotpEncrypted || !entry.adminUser.pendingTotpCreatedAt || entry.adminUser.pendingTotpCreatedAt < new Date(Date.now() - 10 * 60_000) || entry.adminUser.mfaEnrolledAt) throw invalid();
    const step = matchingStep(this.crypto.decrypt(entry.adminUser.pendingTotpEncrypted), data.code, null);
    if (step === null) return this.failed(entry.id);
    const recoveryCodes = newRecoveryCodes();
    await this.db.$transaction(async tx => {
      const claimed = await tx.adminChallenge.updateMany({ where: { id: entry.id, consumedAt: null, expiresAt: { gt: new Date() }, attempts: { lt: 5 } }, data: { consumedAt: new Date() } });
      if (!claimed.count) throw invalid();
      const activated = await tx.adminUser.updateMany({ where: { id: entry.adminUserId, isActive: true, mfaEnrolledAt: null, pendingTotpEncrypted: entry.adminUser.pendingTotpEncrypted, pendingTotpCreatedAt: { gt: new Date(Date.now() - 10 * 60_000) } }, data: { mfaMethod: 'TOTP', totpSecretEncrypted: entry.adminUser.pendingTotpEncrypted, pendingTotpEncrypted: null, pendingTotpCreatedAt: null, lastTotpStep: step, mfaEnrolledAt: new Date() } });
      if (!activated.count) throw invalid();
      await tx.adminRecoveryCode.createMany({ data: recoveryCodes.map(code => ({ adminUserId: entry.adminUserId, codeHash: recoveryHash(code) })) });
      await tx.adminSession.updateMany({ where: { adminUserId: entry.adminUserId, revokedAt: null }, data: { revokedAt: new Date() } });
      await tx.auditLog.create({ data: { actorId: entry.adminUserId, action: 'admin.mfa.enrolled', entityType: 'AdminUser', entityId: entry.adminUserId } });
    });
    // Setup confirmation does not grant access. The user signs in again and verifies MFA.
    return { enrolled: true, recoveryCodes };
  }

  async verify(input: unknown, ip: string, method: 'totp' | 'email' | 'recovery') {
    const data = object(input, ['challenge', 'code']);
    await this.limit('mfa-ip', ip, 25, 15);
    const entry = await this.checkChallenge(data.challenge, 'MFA_VERIFY');
    await this.limit('mfa-account', entry.adminUserId, 15, 15);
    if (!entry.adminUser.mfaEnrolledAt) throw invalid();
    if (method === 'totp' && (entry.adminUser.mfaMethod === 'EMAIL' || !entry.adminUser.totpSecretEncrypted)) throw invalid();
    if (method === 'email' && entry.adminUser.mfaMethod !== 'EMAIL') throw invalid();
    let step: bigint | null = null;
    let codeHash: string | undefined;
    let emailRecordId: string | undefined;
    if (method === 'totp') {
      step = matchingStep(this.crypto.decrypt(entry.adminUser.totpSecretEncrypted!), data.code, entry.adminUser.lastTotpStep);
      if (step === null) return this.failed(entry.id);
    } else if (method === 'email') {
      try { emailRecordId = (await this.emailCode(entry.adminUserId, 'MFA_VERIFY', data.code, entry.id)).id; }
      catch { return this.failed(entry.id); }
    } else {
      if (typeof data.code !== 'string' || !/^[A-Fa-f0-9\s-]{24,32}$/.test(data.code)) return this.failed(entry.id);
      codeHash = recoveryHash(data.code);
    }
    const sessionToken = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + 12 * 60 * 60_000);
    try {
      await this.db.$transaction(async tx => {
        // Serialize attempts against this account, including parallel challenges and recovery uses.
        await tx.$queryRaw`SELECT id FROM admin_users WHERE id = ${entry.adminUserId}::uuid FOR UPDATE`;
        const claimed = await tx.adminChallenge.updateMany({ where: { id: entry.id, consumedAt: null, attempts: { lt: 5 }, expiresAt: { gt: new Date() } }, data: { consumedAt: new Date() } });
        if (!claimed.count) throw invalid();
        if (method === 'totp') {
          const used = await tx.adminUser.updateMany({ where: { id: entry.adminUserId, isActive: true, totpSecretEncrypted: { not: null }, OR: [{ lastTotpStep: null }, { lastTotpStep: { lt: step! } }] }, data: { lastTotpStep: step! } });
          if (!used.count) throw invalid();
        } else if (method === 'email') {
          const used = await tx.adminEmailCode.updateMany({ where: { id: emailRecordId!, consumedAt: null, attempts: { lt: 5 }, expiresAt: { gt: new Date() } }, data: { consumedAt: new Date() } });
          if (!used.count) throw invalid();
          const active = await tx.adminUser.count({ where: { id: entry.adminUserId, isActive: true, mfaMethod: 'EMAIL' } });
          if (!active) throw invalid();
        } else {
          const used = await tx.adminRecoveryCode.updateMany({ where: { adminUserId: entry.adminUserId, codeHash: codeHash!, consumedAt: null }, data: { consumedAt: new Date() } });
          if (!used.count) throw invalid();
        }
        await tx.adminSession.create({ data: { adminUserId: entry.adminUserId, tokenHash: hashToken(sessionToken), expiresAt } });
        await tx.auditLog.create({ data: { actorId: entry.adminUserId, action: method === 'totp' ? 'admin.mfa.login' : method === 'email' ? 'admin.mfa.email-login' : 'admin.mfa.recovery-login', entityType: 'AdminUser', entityId: entry.adminUserId } });
      });
    } catch (error) {
      if (error instanceof UnauthorizedException) await this.failed(entry.id);
      throw error;
    }
    const user = await this.auth.session(`Bearer ${sessionToken}`);
    return { token: sessionToken, tokenType: 'Bearer', expiresAt, user: { id: user.adminUser.id, fullName: user.adminUser.fullName, email: user.adminUser.email, roles: user.adminUser.roles.map(x => ({ code: x.role.code, name: x.role.name })), permissions: [...new Set(user.adminUser.roles.flatMap(x => x.role.permissions.map(p => p.permission.code)))].sort() } };
  }

  async verifyRecent(userId: string, passwordValid: boolean, code: unknown) {
    if (!passwordValid) throw new UnauthorizedException('Invalid credentials');
    const user = await this.db.adminUser.findUnique({ where: { id: userId } });
    if (!user?.isActive || !user.mfaEnrolledAt) throw new UnauthorizedException('Invalid credentials');
    if (user.mfaMethod === 'EMAIL') {
      const record = await this.emailCode(userId, 'SECURITY', code);
      const used = await this.db.adminEmailCode.updateMany({ where: { id: record.id, consumedAt: null, expiresAt: { gt: new Date() }, attempts: { lt: 5 } }, data: { consumedAt: new Date() } });
      if (!used.count) throw new UnauthorizedException('Invalid credentials');
      return;
    }
    if (!user.totpSecretEncrypted) throw new UnauthorizedException('Invalid credentials');
    const step = matchingStep(this.crypto.decrypt(user.totpSecretEncrypted), code, user.lastTotpStep);
    if (step === null) throw new UnauthorizedException('Invalid credentials');
    const updated = await this.db.adminUser.updateMany({ where: { id: userId, isActive: true, OR: [{ lastTotpStep: null }, { lastTotpStep: { lt: step } }] }, data: { lastTotpStep: step } });
    if (!updated.count) throw new UnauthorizedException('Invalid credentials');
  }
}
