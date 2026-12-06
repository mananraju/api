import { expect } from '@playwright/test';
import { ISO_DATE } from '../helpers/test-data';
import type { Booking } from '../types/booking.types';

// Validates field presence and types of a booking object returned by the API.
export function expectBookingShape(booking: unknown): asserts booking is Booking {
  expect(booking).toMatchObject({
    firstname: expect.any(String),
    lastname: expect.any(String),
    totalprice: expect.any(Number),
    depositpaid: expect.any(Boolean),
    bookingdates: {
      checkin: expect.stringMatching(ISO_DATE),
      checkout: expect.stringMatching(ISO_DATE),
    },
  });
  const { additionalneeds } = booking as Booking;
  if (additionalneeds !== undefined) {
    expect(typeof additionalneeds).toBe('string');
  }
}
