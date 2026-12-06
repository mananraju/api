import { randomUUID } from 'node:crypto';
import type { Booking, BookingOverrides } from '../types/booking.types';

function formatDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function daysFromNow(days: number): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  return formatDate(date);
}

// Short unique suffix so tests can find "their" booking when filtering by name.
export function uniqueSuffix(): string {
  return randomUUID().replace(/-/g, '').slice(0, 10);
}

export function buildBooking(overrides: BookingOverrides = {}): Booking {
  const { bookingdates, ...rest } = overrides;
  return {
    firstname: `Auto${uniqueSuffix()}`,
    lastname: `Tester${uniqueSuffix()}`,
    totalprice: 150,
    depositpaid: true,
    bookingdates: { checkin: daysFromNow(30), checkout: daysFromNow(35), ...bookingdates },
    additionalneeds: 'Breakfast',
    ...rest,
  };
}

// Same booking with one property removed, for required-field negative tests.
export function withoutField(booking: Booking, field: keyof Booking): Partial<Booking> {
  const copy: Partial<Booking> = { ...booking };
  delete copy[field];
  return copy;
}
