import { describe, expect, it, vi } from 'vitest';
import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { AdminService, hashPassword } from './admin.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { AdminAuthService } from './admin-auth.service.js';

describe('Admin foundation', () => {
  it('hashes passwords with per-password salt', async () => {
    const first = await hashPassword('a secure password 123');
    const second = await hashPassword('a secure password 123');
    expect(first).not.toBe(second);
    expect(first).not.toContain('a secure password 123');
  });

  it('rejects inactive staff without issuing a session', async () => {
    const createSession = vi.fn();
    const db = { adminUser: { findUnique: vi.fn().mockResolvedValue({ isActive: false, passwordHash: 'invalid' }) }, adminSession: { create: createSession } };
    const service = new AdminService(db as unknown as PrismaService, {} as AdminAuthService, { limit: vi.fn() } as never, {} as never, {} as never);
    await expect(service.login({ email: 'admin@example.com', password: 'a secure password 123' }, '127.0.0.1')).rejects.toThrow(UnauthorizedException);
    expect(createSession).not.toHaveBeenCalled();
  });
  it('returns only an MFA challenge after valid password, without creating a full session', async () => {
    const createSession = vi.fn();
    const passwordHash = await hashPassword('a secure password 123');
    const db = { adminUser: { findUnique: vi.fn().mockResolvedValue({ id: 'user-id', isActive: true, passwordHash, totpSecretEncrypted: null }) }, adminSession: { create: createSession }, auditLog: { create: vi.fn() } };
    const challenge = vi.fn().mockResolvedValue({ challenge: 'single-purpose-token', state: 'MFA_SETUP_REQUIRED', expiresAt: new Date() });
    const service = new AdminService(db as unknown as PrismaService, {} as AdminAuthService, { limit: vi.fn(), challenge } as never, {} as never, {} as never);
    const result = await service.login({ email: 'admin@example.com', password: 'a secure password 123' }, '127.0.0.1');
    expect(result).toMatchObject({ state: 'MFA_SETUP_REQUIRED' });
    expect(result).not.toHaveProperty('token');
    expect(createSession).not.toHaveBeenCalled();
    expect(challenge).toHaveBeenCalledWith('user-id', true, 'TOTP');
  });
  it('emails a code for an enrolled email user while returning only a challenge', async () => {
    const passwordHash = await hashPassword('a secure password 123');
    const createSession = vi.fn();
    const db = { adminUser: { findUnique: vi.fn().mockResolvedValue({ id: 'user-id', isActive: true, passwordHash, mfaMethod: 'EMAIL', mfaEnrolledAt: new Date() }) }, adminSession: { create: createSession }, auditLog: { create: vi.fn() } };
    const challenge = vi.fn().mockResolvedValue({ challenge: 'single-purpose-token', state: 'MFA_REQUIRED', method: 'EMAIL', expiresAt: new Date() });
    const sendChallengeCode = vi.fn().mockResolvedValue({ sent: true });
    const service = new AdminService(db as unknown as PrismaService, {} as AdminAuthService, { limit: vi.fn(), challenge, sendChallengeCode } as never, {} as never, {} as never);
    const result = await service.login({ email: 'admin@example.com', password: 'a secure password 123' }, '127.0.0.1');
    expect(result).toMatchObject({ state: 'MFA_REQUIRED', method: 'EMAIL', emailSent: true });
    expect(result).not.toHaveProperty('token');
    expect(sendChallengeCode).toHaveBeenCalledWith({ challenge: 'single-purpose-token' }, '127.0.0.1');
    expect(createSession).not.toHaveBeenCalled();
  });

  it('prevents a Super Admin from suspending their own account', async () => {
    const actor = '11111111-1111-4111-8111-111111111111';
    const db = { adminUser: { findUnique: vi.fn().mockResolvedValue({ id: actor, roles: [{ role: { code: 'super_admin' } }] }) }, $transaction: vi.fn() };
    const service = new AdminService(db as unknown as PrismaService, {} as AdminAuthService, {} as never, {} as never, {} as never);
    await expect(service.updateStaff(actor, { isActive: false }, actor)).rejects.toThrow(ConflictException);
    expect(db.$transaction).not.toHaveBeenCalled();
  });
  it('returns generic password reset response and issues no token when delivery is unconfigured', async () => {
    const createReset = vi.fn();
    const db = { adminPasswordReset: { create: createReset }, adminUser: { findUnique: vi.fn() } };
    const service = new AdminService(db as unknown as PrismaService, {} as AdminAuthService, { limit: vi.fn() } as never, { configured: false } as never, {} as never);
    await expect(service.requestReset({ email: 'admin@example.com' }, '127.0.0.1')).resolves.toEqual({ message: 'If the account exists, reset instructions will be sent.' });
    expect(createReset).not.toHaveBeenCalled();
    expect(db.adminUser.findUnique).not.toHaveBeenCalled();
  });
});


describe('MFA method changes', () => {
  it('rejects confirmation when the account method changed after session verification', async () => {
    const enrolled = new Date();
    const transaction = vi.fn();
    const db = { adminUser: { findUnique: vi.fn().mockResolvedValue({ id: 'user', isActive: true, mfaMethod: 'TOTP', mfaEnrolledAt: enrolled }) }, $transaction: transaction };
    const auth = { session: vi.fn().mockResolvedValue({ adminUserId: 'user', adminUser: { mfaMethod: 'EMAIL', mfaEnrolledAt: enrolled } }) };
    const service = new AdminService(db as unknown as PrismaService, auth as unknown as AdminAuthService, { limit: vi.fn() } as never, {} as never, {} as never);
    await expect(service.confirmMethodChange('Bearer token', { method: 'TOTP', code: '123456' }, '127.0.0.1')).rejects.toThrow(UnauthorizedException);
    expect(transaction).not.toHaveBeenCalled();
  });
});
