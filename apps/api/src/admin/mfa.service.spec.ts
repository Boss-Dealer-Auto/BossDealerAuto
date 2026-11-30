import { describe, expect, it, vi } from 'vitest';
import { HttpException, UnauthorizedException } from '@nestjs/common';
import { MfaService } from './mfa.service.js';
import { hashToken } from './admin-auth.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { AdminAuthService } from './admin-auth.service.js';
import type { MfaCrypto } from './mfa-crypto.js';
import type { PasswordMailService } from './password-mail.service.js';
import { totp } from './mfa-crypto.js';

describe('MFA challenge security', () => {
  const raw = 'a'.repeat(43);
  function setup(overrides: Record<string, unknown> = {}) {
    const challenge = { id: 'challenge-id', adminUserId: '11111111-1111-4111-8111-111111111111', purpose: 'MFA_VERIFY', expiresAt: new Date(Date.now() + 60_000), attempts: 0, consumedAt: null, adminUser: { isActive: true, mfaMethod: 'TOTP', mfaEnrolledAt: new Date(), totpSecretEncrypted: 'encrypted', lastTotpStep: null }, ...overrides };
    const db = { adminChallenge: { findUnique: vi.fn().mockResolvedValue(challenge), updateMany: vi.fn() }, $queryRaw: vi.fn().mockResolvedValue([{ count: 1 }]), $transaction: vi.fn(async (callback: (tx: unknown) => Promise<unknown>) => callback(db)) };
    const service = new MfaService(db as unknown as PrismaService, {} as AdminAuthService, { decrypt: () => 'JBSWY3DPEHPK3PXP' } as unknown as MfaCrypto, {} as PasswordMailService);
    return { service, db };
  }
  it.each([{ consumedAt: new Date() }, { expiresAt: new Date(Date.now() - 1000) }, { attempts: 5 }, { adminUser: { isActive: false, totpSecretEncrypted: 'encrypted' } }])('rejects used, expired, exhausted or suspended challenge: %o', async override => {
    const { service, db } = setup(override);
    await expect(service.verify({ challenge: raw, code: '123456' }, '127.0.0.1', 'totp')).rejects.toThrow(UnauthorizedException);
    expect(db.adminChallenge.findUnique).toHaveBeenCalledWith(expect.objectContaining({ where: { tokenHash: hashToken(raw) } }));
  });
  it('enforces database-backed rate limit before accepting another attempt', async () => {
    const { service, db } = setup();
    db.$queryRaw.mockResolvedValue([{ count: 26 }]);
    await expect(service.verify({ challenge: raw, code: '123456' }, '127.0.0.1', 'totp')).rejects.toThrow(HttpException);
    expect(db.adminChallenge.findUnique).not.toHaveBeenCalled();
  });
  it('does not issue a session when a recovery code was already consumed', async () => {
    const { service, db } = setup();
    const createSession = vi.fn();
    const transaction = { $queryRaw: vi.fn(), adminChallenge: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) }, adminRecoveryCode: { updateMany: vi.fn().mockResolvedValue({ count: 0 }) }, adminSession: { create: createSession } };
    db.$transaction.mockImplementation(async (callback: (tx: unknown) => Promise<unknown>) => callback(transaction));
    await expect(service.verify({ challenge: raw, code: 'A'.repeat(24) }, '127.0.0.1', 'recovery')).rejects.toThrow(UnauthorizedException);
    expect(createSession).not.toHaveBeenCalled();
  });
  it('rejects a TOTP step already claimed by another challenge', async () => {
    const { service, db } = setup();
    const createSession = vi.fn();
    const transaction = { $queryRaw: vi.fn(), adminChallenge: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) }, adminUser: { updateMany: vi.fn().mockResolvedValue({ count: 0 }) }, adminSession: { create: createSession } };
    db.$transaction.mockImplementation(async (callback: (tx: unknown) => Promise<unknown>) => callback(transaction));
    const code = totp('JBSWY3DPEHPK3PXP', Math.floor(Date.now() / 30_000));
    await expect(service.verify({ challenge: raw, code }, '127.0.0.1', 'totp')).rejects.toThrow(UnauthorizedException);
    expect(transaction.adminUser.updateMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ OR: expect.any(Array) }) }));
    expect(createSession).not.toHaveBeenCalled();
  });
  it('does not issue a session when an emailed code is already consumed by another request', async () => {
    const { service, db } = setup({ adminUser: { isActive: true, mfaMethod: 'EMAIL', mfaEnrolledAt: new Date(), totpSecretEncrypted: null } });
    const createSession = vi.fn();
    const record = { id: 'email-code', codeHash: '0'.repeat(64) };
    (db as typeof db & { adminEmailCode: { findFirst: ReturnType<typeof vi.fn> } }).adminEmailCode = { findFirst: vi.fn().mockResolvedValue(record) };
    const crypto = (service as unknown as { crypto: { hashEmailCode: (id: string, code: string) => string } }).crypto;
    crypto.hashEmailCode = () => '0'.repeat(64);
    const transaction = { $queryRaw: vi.fn(), adminChallenge: { updateMany: vi.fn().mockResolvedValue({ count: 1 }) }, adminEmailCode: { updateMany: vi.fn().mockResolvedValue({ count: 0 }) }, adminSession: { create: createSession } };
    db.$transaction.mockImplementation(async (callback: (tx: unknown) => Promise<unknown>) => callback(transaction));
    await expect(service.verify({ challenge: raw, code: '123456' }, '127.0.0.1', 'email')).rejects.toThrow(UnauthorizedException);
    expect(createSession).not.toHaveBeenCalled();
  });
});

