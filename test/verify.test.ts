import { describe, expect, it } from 'vitest';
import { timingSafeEqual, verifySignature } from '../src/github/verify.js';

const SECRET = 'shhh-super-secret';

async function sign(body: string, secret = SECRET): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const mac = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(body));
  const hex = Array.from(new Uint8Array(mac))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return `sha256=${hex}`;
}

describe('timingSafeEqual', () => {
  it('compares by value and rejects length mismatches', () => {
    expect(timingSafeEqual('abc', 'abc')).toBe(true);
    expect(timingSafeEqual('abc', 'abd')).toBe(false);
    expect(timingSafeEqual('abc', 'abcd')).toBe(false);
    expect(timingSafeEqual('', '')).toBe(true);
  });
});

describe('verifySignature', () => {
  const body = '{"ref":"refs/heads/main"}';

  it('accepts a correct signature', async () => {
    expect(await verifySignature(body, await sign(body), SECRET)).toBe(true);
  });

  it('rejects a tampered body', async () => {
    const header = await sign(body);
    expect(await verifySignature(`${body} `, header, SECRET)).toBe(false);
  });

  it('rejects a signature made with a different secret', async () => {
    expect(await verifySignature(body, await sign(body, 'wrong'), SECRET)).toBe(false);
  });

  it('rejects a missing, unprefixed, or empty header', async () => {
    expect(await verifySignature(body, null, SECRET)).toBe(false);
    expect(await verifySignature(body, 'deadbeef', SECRET)).toBe(false);
    expect(await verifySignature(body, '', SECRET)).toBe(false);
  });

  it('rejects everything when no secret is configured', async () => {
    expect(await verifySignature(body, await sign(body), '')).toBe(false);
  });
});
