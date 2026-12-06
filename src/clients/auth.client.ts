import type { APIRequestContext, APIResponse } from '@playwright/test';
import { environment } from '../../config/environment';
import type { AuthResponse, Credentials } from '../types/booking.types';

export class AuthClient {
  constructor(private readonly request: APIRequestContext) {}

  // Payload is `unknown` so negative tests can send malformed bodies.
  createToken(payload: unknown): Promise<APIResponse> {
    return this.request.post('/auth', { data: payload });
  }

  async getValidToken(credentials?: Credentials): Promise<string> {
    const response = await this.createToken(
      credentials ?? { username: environment.username, password: environment.password },
    );
    if (!response.ok()) {
      throw new Error(`Unable to obtain auth token, status ${response.status()}`);
    }
    const body = (await response.json()) as Partial<AuthResponse>;
    if (!body.token) {
      throw new Error('Auth response did not contain a token. Check API_USERNAME / API_PASSWORD.');
    }
    return body.token;
  }
}
