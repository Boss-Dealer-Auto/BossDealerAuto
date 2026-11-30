import { createCipheriv, createDecipheriv, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { ConfigService } from '@nestjs/config';
import { Injectable } from '@nestjs/common';
import { hashToken } from './admin-auth.service.js';

const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export function base32(bytes: Buffer) {
  let bits = 0, value = 0, output = '';
  for (const byte of bytes) { value = (value << 8) | byte; bits += 8; while (bits >= 5) { output += alphabet[(value >>> (bits -= 5)) & 31]; } }
  if (bits) output += alphabet[(value << (5 - bits)) & 31];
  return output;
}
function decode32(input: string) {
  let bits = 0, value = 0;
  const out: number[] = [];
  for (const char of input.toUpperCase()) { const index = alphabet.indexOf(char); if (index < 0) throw new Error('Invalid stored TOTP secret'); value = (value << 5) | index; bits += 5; if (bits >= 8) out.push((value >>> (bits -= 8)) & 255); }
  return Buffer.from(out);
}
export function totp(secret: string, step: number) {
  const counter = Buffer.alloc(8); counter.writeBigUInt64BE(BigInt(step));
  const digest = createHmac('sha1', decode32(secret)).update(counter).digest();
  const offset = digest[digest.length - 1]! & 15;
  const number = (digest.readUInt32BE(offset) & 0x7fffffff) % 1_000_000;
  return String(number).padStart(6, '0');
}
export function matchingStep(secret: string, code: unknown, last: bigint | null, now = Date.now()) {
  if (typeof code !== 'string' || !/^\d{6}$/.test(code)) return null;
  const current = Math.floor(now / 30_000);
  for (const step of [current - 1, current, current + 1]) {
    if (last !== null && BigInt(step) <= last) continue;
    if (timingSafeEqual(Buffer.from(totp(secret, step)), Buffer.from(code))) return BigInt(step);
  }
  return null;
}
export const newRecoveryCodes = () => Array.from({ length: 10 }, () => randomBytes(12).toString('hex').toUpperCase());
export const recoveryHash = (code: string) => hashToken(code.replace(/[-\s]/g, '').toUpperCase());

@Injectable()
export class MfaCrypto {
  private readonly key: Buffer;
  constructor(config: ConfigService) {
    const value = config.get<string>('ADMIN_MFA_ENCRYPTION_KEY');
    if (!value || !/^[0-9a-f]{64}$/i.test(value)) throw new Error('ADMIN_MFA_ENCRYPTION_KEY must be 32 random bytes encoded as 64 hex characters');
    this.key = Buffer.from(value, 'hex');
  }
  generate() { return base32(randomBytes(20)); }
  hashEmailCode(id: string, code: string) { return createHmac('sha256', this.key).update(`${id}:${code}`).digest('hex'); }
  encrypt(plain: string) {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.key, iv);
    const ciphertext = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
    return `v1:${iv.toString('hex')}:${cipher.getAuthTag().toString('hex')}:${ciphertext.toString('hex')}`;
  }
  decrypt(encoded: string) {
    const [version, iv, tag, ciphertext] = encoded.split(':');
    if (version !== 'v1' || !iv || !tag || !ciphertext) throw new Error('Invalid encrypted MFA secret');
    const decipher = createDecipheriv('aes-256-gcm', this.key, Buffer.from(iv, 'hex'));
    decipher.setAuthTag(Buffer.from(tag, 'hex'));
    return Buffer.concat([decipher.update(Buffer.from(ciphertext, 'hex')), decipher.final()]).toString('utf8');
  }
}
