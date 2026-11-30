import { describe, expect, it, vi } from 'vitest';
import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { AdminAuthService } from './admin-auth.service.js';
import type { PrismaService } from '../prisma/prisma.service.js';

describe('protected admin sessions', () => {
  const enrolled = new Date('2026-11-24T10:00:00Z');
  function auth(createdAt: Date, revokedAt: Date | null, active: boolean, roles = [{ role: { code: 'content_admin', permissions: [{ permission: { code: 'blog.read' } }] } }]) {
    const db = { adminSession: { findUnique: vi.fn().mockResolvedValue({ id: 'session', adminUserId: 'user', createdAt, revokedAt, expiresAt: new Date(Date.now() + 60_000), adminUser: { isActive: active, mfaEnrolledAt: enrolled, totpSecretEncrypted: 'encrypted', roles } }) } };
    return new AdminAuthService(db as unknown as PrismaService);
  }
  it('rejects password-only sessions minted before MFA enrollment', async () => {
    await expect(auth(new Date('2026-11-24T09:00:00Z'), null, true).session('Bearer token')).rejects.toThrow(UnauthorizedException);
  });
  it('rejects revoked and suspended sessions', async () => {
    await expect(auth(new Date('2026-11-24T10:01:00Z'), new Date(), true).session('Bearer token')).rejects.toThrow(UnauthorizedException);
    await expect(auth(new Date('2026-11-24T10:01:00Z'), null, false).session('Bearer token')).rejects.toThrow(UnauthorizedException);
  });
  it('checks current roles on every request', async () => {
    await expect(auth(new Date('2026-11-24T10:01:00Z'), null, true).require('Bearer token', 'vehicles.manage')).rejects.toThrow(ForbiddenException);
    await expect(auth(new Date('2026-11-24T10:01:00Z'), null, true).require('Bearer token', 'blog.read')).resolves.toBe('user');
  });
  it('accepts an enrolled email MFA session without a TOTP secret', async () => {
    const db = { adminSession: { findUnique: vi.fn().mockResolvedValue({ id: 'session', adminUserId: 'user', createdAt: new Date('2026-11-24T10:01:00Z'), revokedAt: null, expiresAt: new Date(Date.now() + 60_000), adminUser: { isActive: true, mfaMethod: 'EMAIL', mfaEnrolledAt: enrolled, totpSecretEncrypted: null, roles: [] } }) } };
    await expect(new AdminAuthService(db as unknown as PrismaService).session('Bearer token')).resolves.toMatchObject({ id: 'session' });
  });
});
