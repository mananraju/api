import type { APIRequestContext, APIResponse } from '@playwright/test';
import type { BookingFilters } from '../types/booking.types';

type BookingId = number | string;

export function tokenCookie(token: string): Record<string, string> {
  return { Cookie: `token=${token}` };
}

export class BookingClient {
  constructor(private readonly request: APIRequestContext) {}

  getBookingIds(filters: BookingFilters | Record<string, string> = {}): Promise<APIResponse> {
    return this.request.get('/booking', { params: { ...filters } });
  }

  getBooking(id: BookingId): Promise<APIResponse> {
    return this.request.get(`/booking/${id}`);
  }

  createBooking(payload: unknown): Promise<APIResponse> {
    return this.request.post('/booking', { data: payload });
  }

  updateBooking(id: BookingId, payload: unknown, token?: string): Promise<APIResponse> {
    return this.request.put(`/booking/${id}`, { data: payload, headers: this.authHeaders(token) });
  }

  partialUpdateBooking(id: BookingId, payload: unknown, token?: string): Promise<APIResponse> {
    return this.request.patch(`/booking/${id}`, { data: payload, headers: this.authHeaders(token) });
  }

  deleteBooking(id: BookingId, token?: string): Promise<APIResponse> {
    return this.request.delete(`/booking/${id}`, { headers: this.authHeaders(token) });
  }

  // Sends a raw string body, used to simulate malformed JSON.
  createBookingRaw(body: string, contentType: string): Promise<APIResponse> {
    return this.request.post('/booking', { data: body, headers: { 'Content-Type': contentType } });
  }

  private authHeaders(token?: string): Record<string, string> {
    return token ? tokenCookie(token) : {};
  }
}
