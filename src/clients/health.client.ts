import type { APIRequestContext, APIResponse } from '@playwright/test';

export class HealthClient {
  constructor(private readonly request: APIRequestContext) {}

  ping(): Promise<APIResponse> {
    return this.request.get('/ping');
  }
}
