import { afterEach, describe, expect, it, vi } from 'vitest';
import { generateKeyPairSync, sign } from 'node:crypto';
import { verifyGoogleToken } from './google-token.js';
const pair = generateKeyPairSync('rsa', { modulusLength: 2048 });
const jwk = { ...pair.publicKey.export({ format: 'jwk' }), kid: 'test-key', alg: 'RS256', use: 'sig' };
function token(overrides = {}) {
  const header = Buffer.from(JSON.stringify({ alg: 'RS256', kid: 'test-key' })).toString('base64url');
  const body = Buffer.from(JSON.stringify({ sub: '123', email: 'test@gmail.com', email_verified: true, aud: 'client', iss: 'https://accounts.google.com', iat: Math.floor(Date.now()/1000), exp: Math.floor(Date.now()/1000)+300, ...overrides })).toString('base64url');
  return header + '.' + body + '.' + sign('RSA-SHA256', Buffer.from(header + '.' + body), pair.privateKey).toString('base64url');
}
afterEach(() => vi.unstubAllGlobals());
describe('Google token verification', () => {
  it('accepts signed tokens and rejects wrong audience, expiry and tampering', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ keys: [jwk] }), { headers: { 'cache-control': 'max-age=300' } })));
    await expect(verifyGoogleToken(token(), 'client')).resolves.toMatchObject({ sub: '123' });
    await expect(verifyGoogleToken(token({ aud: 'other' }), 'client')).rejects.toThrow('Invalid claims');
    await expect(verifyGoogleToken(token({ exp: 1 }), 'client')).rejects.toThrow('Invalid claims');
    await expect(verifyGoogleToken(token({ iss: 'https://attacker.example' }), 'client')).rejects.toThrow('Invalid claims');
    const parts = token().split('.'); parts[1] = Buffer.from(JSON.stringify({ aud: 'client', email: 'victim@gmail.com' })).toString('base64url');
    await expect(verifyGoogleToken(parts.join('.'), 'client')).rejects.toThrow('Invalid signature');
  });
});
