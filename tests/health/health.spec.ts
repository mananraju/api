import { test, expect } from '../../src/fixtures/api.fixture';
import { expectPlainTextResponse } from '../../src/helpers/assertions';

test.describe('GET /ping', { tag: '@regression' }, () => {
  test('reports the service as healthy', { tag: '@smoke' }, async ({ healthClient }) => {
    const response = await healthClient.ping();

    await expectPlainTextResponse(response, 201, 'Created');
  });

  test('returns the same result on repeated calls', async ({ healthClient }) => {
    for (let attempt = 0; attempt < 3; attempt++) {
      const response = await healthClient.ping();
      expect(response.status()).toBe(201);
    }
  });

  test('does not require authentication', async ({ playwright, baseURL }) => {
    const anonymous = await playwright.request.newContext({ baseURL });
    try {
      const response = await anonymous.get('/ping');
      expect(response.status()).toBe(201);
    } finally {
      await anonymous.dispose();
    }
  });
});
