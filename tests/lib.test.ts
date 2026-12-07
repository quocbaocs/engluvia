import { describe, expect, it } from 'vitest';
import { code, decodeBase32, encodeBase32, newSecret, safeEqual, stepAt, verify } from '../src/lib/totp';
import { hashPassword, validPassword, verifyPassword, sameOrigin, sha256 } from '../src/lib/auth';
import { slugify } from '../src/lib/slug';
import { imageType } from '../src/lib/image';

// RFC 6238 test secret "12345678901234567890"
const SECRET = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';

describe('totp', () => {
  it('matches the RFC 6238 vectors', async () => {
    expect(await code(SECRET, stepAt(59))).toBe('287082');
    expect(await code(SECRET, stepAt(1111111109))).toBe('081804');
    expect(await code(SECRET, stepAt(1111111111))).toBe('050471');
  });
  it('accepts drift, refuses reuse and far-off codes', async () => {
    const now = 1111111109;
    const step = stepAt(now);
    expect(await verify(SECRET, '081804', now, -1)).toBe(step);
    expect(await verify(SECRET, '081 804', now, -1)).toBe(step);
    expect(await verify(SECRET, '081804', now, step)).toBe(-1);
    expect(await verify(SECRET, '081804', now + 300, -1)).toBe(-1);
    expect(await verify(SECRET, 'abcdef', now, -1)).toBe(-1);
    expect(await verify(null, '081804', now, -1)).toBe(-1);
  });
  it('base32 round-trips and new secrets work', async () => {
    const bytes = new Uint8Array([0, 1, 2, 250, 251, 252, 253, 254, 255, 7]);
    expect([...decodeBase32(encodeBase32(bytes))]).toEqual([...bytes]);
    const s = newSecret();
    expect(s).toMatch(/^[A-Z2-7]{32}$/);
    const t = stepAt(1_700_000_000);
    expect(await verify(s, await code(s, t), 1_700_000_000, -1)).toBe(t);
  });
  it('compares strings in constant time without false matches', () => {
    expect(safeEqual('abc', 'abc')).toBe(true);
    expect(safeEqual('abc', 'abd')).toBe(false);
    expect(safeEqual('abc', 'abcd')).toBe(false);
  });
});

describe('passwords', () => {
  it('hashes, verifies and rejects', async () => {
    const hash = await hashPassword('correct horse battery');
    expect(hash.startsWith('pbkdf2$100000$')).toBe(true);
    expect(await verifyPassword('correct horse battery', hash)).toBe(true);
    expect(await verifyPassword('wrong password!!', hash)).toBe(false);
    expect(await verifyPassword('x', 'garbage')).toBe(false);
    expect(await hashPassword('correct horse battery')).not.toBe(hash);
  });
  it('requires 10 characters', () => {
    expect(validPassword('short')).toBe(false);
    expect(validPassword('long enough password')).toBe(true);
  });
  it('hashes tokens', async () => {
    expect(await sha256('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });
});

describe('same origin', () => {
  const url = new URL('https://engluvia.com/api/admin/login');
  it('needs a matching Origin header', () => {
    expect(sameOrigin(new Request(url, { method: 'POST', headers: { Origin: 'https://engluvia.com' } }), url)).toBe(true);
    expect(sameOrigin(new Request(url, { method: 'POST', headers: { Origin: 'https://evil.example' } }), url)).toBe(false);
    expect(sameOrigin(new Request(url, { method: 'POST' }), url)).toBe(false);
  });
});

describe('slug and image type', () => {
  it('makes plain addresses', () => {
    expect(slugify('  Present Simple: Habits & Facts! ')).toBe('present-simple-habits-facts');
    expect(slugify('Café au lait')).toBe('cafe-au-lait');
    expect(slugify('???')).toBe('');
  });
  it('detects images by their first bytes', () => {
    const pad = (a: number[]) => new Uint8Array([...a, ...new Array(20).fill(0)]);
    expect(imageType(pad([0xff, 0xd8, 0xff]))?.ext).toBe('jpg');
    expect(imageType(pad([0x89, 0x50, 0x4e, 0x47]))?.ext).toBe('png');
    expect(imageType(new TextEncoder().encode('<svg onload=alert(1)></svg>'))).toBeNull();
    expect(imageType(new TextEncoder().encode('RIFF....WEBPVP8 '))?.ext).toBe('webp');
  });
});

import { audioType } from '../src/lib/image';
describe('audio type', () => {
  it('detects audio by its first bytes', () => {
    const pad = (a: number[]) => new Uint8Array([...a, ...new Array(20).fill(0)]);
    expect(audioType(pad([0x49, 0x44, 0x33]))?.ext).toBe('mp3');
    expect(audioType(pad([0x4f, 0x67, 0x67, 0x53]))?.ext).toBe('ogg');
    expect(audioType(new TextEncoder().encode('RIFF....WAVEfmt '))?.ext).toBe('wav');
    expect(audioType(new TextEncoder().encode('<html>not audio at all</html>'))).toBeNull();
  });
});
