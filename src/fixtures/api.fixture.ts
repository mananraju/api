import { test as base, expect } from '@playwright/test';
import { AuthClient } from '../clients/auth.client';
import { BookingClient } from '../clients/booking.client';
import { HealthClient } from '../clients/health.client';
import { buildBooking } from '../helpers/booking.factory';
import { isApiLoggingEnabled, withApiLogging } from '../helpers/api-logger';
import type { Booking, BookingOverrides, CreateBookingResponse } from '../types/booking.types';

export interface CreatedBooking {
  id: number;
  booking: Booking;
}

interface ApiFixtures {
  authClient: AuthClient;
  bookingClient: BookingClient;
  healthClient: HealthClient;
  token: string;
  /** Registers a booking id for automatic deletion after the test. */
  trackBooking: (id: number) => void;
  /** Creates a booking via the API and deletes it automatically after the test. */
  createBooking: (overrides?: BookingOverrides) => Promise<CreatedBooking>;
}

export const test = base.extend<ApiFixtures>({
  // Overrides Playwright's built-in `request` so every API call can be logged (see LOG_API in the README).
  request: async ({ request }, use) => use(isApiLoggingEnabled() ? withApiLogging(request) : request),

  authClient: async ({ request }, use) => use(new AuthClient(request)),
  bookingClient: async ({ request }, use) => use(new BookingClient(request)),
  healthClient: async ({ request }, use) => use(new HealthClient(request)),

  token: async ({ authClient }, use) => use(await authClient.getValidToken()),

  trackBooking: async ({ bookingClient, authClient }, use) => {
    const ids: number[] = [];

    await use((id) => {
      ids.push(id);
    });

    // Safe teardown: never fail a test because cleanup could not run.
    if (ids.length === 0) return;
    try {
      const token = await authClient.getValidToken();
      for (const id of ids) {
        await bookingClient.deleteBooking(id, token);
      }
    } catch (error) {
      console.warn(`Booking cleanup skipped: ${(error as Error).message}`);
    }
  },

  createBooking: async ({ bookingClient, trackBooking }, use) => {
    await use(async (overrides = {}) => {
      const payload = buildBooking(overrides);
      const response = await bookingClient.createBooking(payload);
      expect(response.status(), 'booking setup should succeed').toBe(200);
      const body = (await response.json()) as CreateBookingResponse;
      trackBooking(body.bookingid);
      return { id: body.bookingid, booking: payload };
    });
  },
});

export { expect };
