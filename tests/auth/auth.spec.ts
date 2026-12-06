import { environment } from '../../config/environment';
import { test, expect } from '../../src/fixtures/api.fixture';
import { expectJsonResponse } from '../../src/helpers/assertions';
import { uniqueSuffix } from '../../src/helpers/booking.factory';
import type { AuthResponse } from '../../src/types/booking.types';

test.describe('POST /auth', { tag: '@regression' }, () => {
  test('returns a token for valid credentials', { tag: '@smoke' }, async ({ authClient }) => {
    const response = await authClient.createToken({
      username: environment.username,
      password: environment.password,
    });

    const body = await expectJsonResponse<AuthResponse>(response, 200);
    expect(Object.keys(body)).toEqual(['token']);
    expect(typeof body.token).toBe('string');
    expect(body.token.length).toBeGreaterThan(0);
  });

  test('issues a different token on each login', async ({ authClient }) => {
    const first = await authClient.getValidToken();
    const second = await authClient.getValidToken();

    expect(first).not.toBe(second);
  });

  test('issued token authorises a protected request', async ({ bookingClient, createBooking, token }) => {
    const { id } = await createBooking();

    const response = await bookingClient.partialUpdateBooking(id, { firstname: 'TokenCheck' }, token);

    expect(response.status()).toBe(200);
  });

  // The API answers 200 with a "reason" instead of 401 for bad credentials (see README observations).
  const invalidCredentials: Array<[string, () => unknown]> = [
    ['wrong password', () => ({ username: environment.username, password: `wrong-${uniqueSuffix()}` })],
    ['unknown username', () => ({ username: `nobody-${uniqueSuffix()}`, password: environment.password })],
    ['missing password', () => ({ username: environment.username })],
    ['missing username', () => ({ password: environment.password })],
    ['empty strings', () => ({ username: '', password: '' })],
    ['empty object', () => ({})],
    ['null values', () => ({ username: null, password: null })],
  ];

  for (const [name, payload] of invalidCredentials) {
    test(`does not issue a token for ${name}`, async ({ authClient }) => {
      const response = await authClient.createToken(payload());

      const body = await expectJsonResponse<Record<string, unknown>>(response, 200);
      expect(body).toEqual({ reason: 'Bad credentials' });
      expect(body).not.toHaveProperty('token');
    });
  }
});
