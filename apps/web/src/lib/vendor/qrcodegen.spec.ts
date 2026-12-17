import { describe, expect, it } from 'vitest';
import { qrcodegen } from './qrcodegen.js';

// Independently read byte-mode QR payloads using the standard's v9/v10 M block layouts.
// This checks the actual encoded URI, including version information, masking and interleaving.
function readUri(text: string, version: 9 | 10, blockSizes: number[]) {
  const qr = qrcodegen.QrCode.encodeText(text, qrcodegen.QrCode.Ecc.MEDIUM);
  expect(qr.version).toBe(version);
  expect(qr.errorCorrectionLevel.ordinal).toBe(1);
  const size = qr.size;
  const reserved = Array.from({ length: size }, () => Array<boolean>(size).fill(false));
  const mark = (x: number, y: number) => { if (x >= 0 && x < size && y >= 0 && y < size) reserved[y]![x] = true; };
  for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]]) {
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) mark(cx! + dx, cy! + dy);
  }
  for (let i = 0; i < size; i++) { mark(6, i); mark(i, 6); }
  const positions = version === 9 ? [6, 26, 46] : [6, 28, 50];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    if ((i === 0 && (j === 0 || j === 2)) || (i === 2 && j === 0)) continue;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) mark(positions[i]! + dx, positions[j]! + dy);
  }
  for (let i = 0; i < 9; i++) { mark(8, i); mark(i, 8); }
  for (let i = 0; i < 8; i++) { mark(size - 1 - i, 8); mark(8, size - 1 - i); }
  for (let a = 0; a < 3; a++) for (let b = 0; b < 6; b++) { mark(size - 11 + a, b); mark(b, size - 11 + a); }
  const masks = [
    (x: number, y: number) => (x + y) % 2 === 0,
    (_x: number, y: number) => y % 2 === 0,
    (x: number) => x % 3 === 0,
    (x: number, y: number) => (x + y) % 3 === 0,
    (x: number, y: number) => (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0,
    (x: number, y: number) => (x * y) % 2 + (x * y) % 3 === 0,
    (x: number, y: number) => ((x * y) % 2 + (x * y) % 3) % 2 === 0,
    (x: number, y: number) => ((x + y) % 2 + (x * y) % 3) % 2 === 0,
  ];
  const bits: number[] = [];
  let upward = true;
  for (let right = size - 1; right > 0; right -= 2) {
    if (right === 6) right--;
    for (let row = 0; row < size; row++) {
      const y = upward ? size - 1 - row : row;
      for (const x of [right, right - 1]) if (!reserved[y]![x]) bits.push(Number(qr.getModule(x, y) !== masks[qr.mask]!(x, y)));
    }
    upward = !upward;
  }
  const bytes: number[] = [];
  for (let i = 0; i + 7 < bits.length; i += 8) bytes.push(bits.slice(i, i + 8).reduce((n, bit) => n * 2 + bit, 0));
  const blocks = blockSizes.map(() => [] as number[]);
  let offset = 0;
  for (let i = 0; i < Math.max(...blockSizes); i++) {
    for (let b = 0; b < blocks.length; b++) if (i < blockSizes[b]!) blocks[b]!.push(bytes[offset++]!);
  }
  const data = blocks.flat().flatMap(byte => Array.from({ length: 8 }, (_, i) => (byte >> (7 - i)) & 1));
  let cursor = 0;
  const read = (length: number) => { const value = data.slice(cursor, cursor + length).reduce((n, bit) => n * 2 + bit, 0); cursor += length; return value; };
  expect(read(4)).toBe(4); // Byte mode
  const count = read(version < 10 ? 8 : 16);
  return new TextDecoder().decode(Uint8Array.from({ length: count }, () => read(8)));
}

describe('authenticator QR encoding', () => {
  it.each([
    { length: 180, version: 9 as const, blocks: [36, 36, 36, 37, 37] },
    { length: 210, version: 10 as const, blocks: [43, 43, 43, 43, 44] },
  ])('preserves the exact enrollment URI in QR version $version', ({ length, version, blocks }) => {
    const uri = 'otpauth://totp/Boss%20Dealer%20Autos:test@example.com?secret=JBSWY3DPEHPK3PXP&issuer=Boss%20Dealer%20Autos&algorithm=SHA1&digits=6&period=30&label=';
    const input = uri.padEnd(length, 'x');
    expect(readUri(input, version, blocks)).toBe(input);
  });
});
