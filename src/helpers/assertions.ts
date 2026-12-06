import { expect, type APIResponse } from '@playwright/test';

export async function expectJsonResponse<T = unknown>(response: APIResponse, status: number): Promise<T> {
  expect(response.status()).toBe(status);
  expect(response.headers()['content-type']).toContain('application/json');
  return (await response.json()) as T;
}

export async function expectPlainTextResponse(
  response: APIResponse,
  status: number,
  body: string,
): Promise<void> {
  expect(response.status()).toBe(status);
  expect(response.headers()['content-type']).toContain('text/plain');
  expect(await response.text()).toBe(body);
}

// For cases where the API rejects a request but its exact error code is not documented.
export function expectRejected(response: APIResponse): void {
  expect(response.status()).toBeGreaterThanOrEqual(400);
  expect(response.status()).toBeLessThan(600);
}
