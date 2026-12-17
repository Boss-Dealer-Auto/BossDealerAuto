import { createPublicKey, verify, type JsonWebKey } from 'node:crypto';

type Claims = { sub?: string; email?: string; email_verified?: boolean; name?: string; hd?: string; aud?: string; iss?: string; exp?: number; iat?: number };
let cached: { keys: (JsonWebKey & { kid?: string; alg?: string; use?: string })[]; until: number } | undefined;
export async function verifyGoogleToken(token: string, audience: string): Promise<Claims> {
  const parts = token.split('.');
  if (parts.length !== 3) throw new Error('Invalid token');
  const header = JSON.parse(Buffer.from(parts[0]!, 'base64url').toString('utf8')) as { alg?: string; kid?: string };
  if (header.alg !== 'RS256' || typeof header.kid !== 'string') throw new Error('Invalid algorithm');
  if (!cached || cached.until <= Date.now()) {
    const response = await fetch('https://www.googleapis.com/oauth2/v3/certs', { signal: AbortSignal.timeout(10000) });
    if (!response.ok) throw new Error('Cannot verify Google token');
    const body = await response.json() as { keys: (JsonWebKey & { kid?: string; alg?: string; use?: string })[] };
    if (!Array.isArray(body.keys)) throw new Error('Invalid keys');
    const ttl = Number(/max-age=(\d+)/.exec(response.headers.get('cache-control') || '')?.[1] || 300);
    cached = { keys: body.keys, until: Date.now() + Math.min(ttl, 3600) * 1000 };
  }
  const key = cached.keys.find(key => key.kid === header.kid && key.kty === 'RSA' && key.alg === 'RS256' && key.use === 'sig');
  if (!key || !verify('RSA-SHA256', Buffer.from(parts[0] + '.' + parts[1]), createPublicKey({ key, format: 'jwk' }), Buffer.from(parts[2]!, 'base64url'))) throw new Error('Invalid signature');
  const claims = JSON.parse(Buffer.from(parts[1]!, 'base64url').toString('utf8')) as Claims;
  const now = Date.now() / 1000;
  if (claims.aud !== audience || !['https://accounts.google.com', 'accounts.google.com'].includes(claims.iss || '') || typeof claims.exp !== 'number' || claims.exp <= now || typeof claims.iat !== 'number' || claims.iat > now + 60) throw new Error('Invalid claims');
  return claims;
}
