import { describe, expect, it } from 'vitest';
import { MfaCrypto, base32, matchingStep, newRecoveryCodes, recoveryHash, totp } from './mfa-crypto.js';
import type { ConfigService } from '@nestjs/config';

describe('TOTP and MFA encryption', () => {
  it('matches the RFC 6238 SHA1 vectors truncated to six digits', () => {
    const secret = base32(Buffer.from('12345678901234567890'));
    expect(totp(secret, Math.floor(59 / 30))).toBe('287082');
    expect(totp(secret, Math.floor(1111111109 / 30))).toBe('081804');
  });
  it('rejects invalid and previously used time steps', () => {
    const secret = base32(Buffer.from('12345678901234567890'));
    const code = totp(secret, 10);
    expect(matchingStep(secret, code, null, 10 * 30_000)).toBe(10n);
    expect(matchingStep(secret, code, 10n, 10 * 30_000)).toBeNull();
    expect(matchingStep(secret, '12345', null, 10 * 30_000)).toBeNull();
  });
  it('encrypts secrets with unique nonces and authenticated ciphertext', () => {
    const config = { get: () => '11'.repeat(32) } as unknown as ConfigService;
    const crypto = new MfaCrypto(config);
    const a = crypto.encrypt('ABC123'); const b = crypto.encrypt('ABC123');
    expect(a).not.toBe(b);
    expect(a).not.toContain('ABC123');
    expect(crypto.decrypt(a)).toBe('ABC123');
    expect(() => crypto.decrypt(a.slice(0, -1) + (a.endsWith('0') ? '1' : '0'))).toThrow();
  });
  it('generates unique one-time recovery codes', () => {
    const codes = newRecoveryCodes();
    expect(codes).toHaveLength(10);
    expect(new Set(codes).size).toBe(10);
    expect(recoveryHash(codes[0]!)).toBe(recoveryHash(codes[0]!.toLowerCase()));
  });
});
