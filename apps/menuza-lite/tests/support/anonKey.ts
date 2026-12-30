import { createHmac } from 'node:crypto';

/** Signs tokens for the local test database only. */
export const TEST_SECRET = 'test-only';

export function sign(claims: object): string {
  const part = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const body = `${part({ alg: 'HS256', typ: 'JWT' })}.${part(claims)}`;
  return `${body}.${createHmac('sha256', TEST_SECRET).update(body).digest('base64url')}`;
}

export const TEST_ANON_KEY = sign({ role: 'anon' });
