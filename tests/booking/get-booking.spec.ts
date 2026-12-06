import { test, expect } from '../../src/fixtures/api.fixture';
import { expectJsonResponse, expectPlainTextResponse } from '../../src/helpers/assertions';
import { uniqueSuffix } from '../../src/helpers/booking.factory';
import { INVALID_IDS, NON_EXISTENT_ID } from '../../src/helpers/test-data';
import { expectBookingShape } from '../../src/schemas/booking.schema';
import type { BookingIdEntry } from '../../src/types/booking.types';

const idsOf = (entries: BookingIdEntry[]): number[] => entries.map((entry) => entry.bookingid);

test.describe('GET /booking', { tag: '@regression' }, () => {
  test('returns a list of booking ids', { tag: '@smoke' }, async ({ bookingClient }) => {
    const response = await bookingClient.getBookingIds();

    const body = await expectJsonResponse<BookingIdEntry[]>(response, 200);
    expect(Array.isArray(body)).toBe(true);
    expect(body.length).toBeGreaterThan(0);
    for (const entry of body.slice(0, 50)) {
      expect(Object.keys(entry)).toEqual(['bookingid']);
      expect(Number.isInteger(entry.bookingid)).toBe(true);
    }
  });

  test('includes a newly created booking in the list', async ({ bookingClient, createBooking }) => {
    const { id } = await createBooking();

    const body = await expectJsonResponse<BookingIdEntry[]>(await bookingClient.getBookingIds(), 200);

    expect(idsOf(body)).toContain(id);
  });

  test.describe('filters', () => {
    test('filters by lastname', async ({ bookingClient, createBooking }) => {
      const { id, booking } = await createBooking();

      const body = await expectJsonResponse<BookingIdEntry[]>(
        await bookingClient.getBookingIds({ lastname: booking.lastname }),
        200,
      );

      expect(idsOf(body)).toEqual([id]);
    });

    test('filters by firstname', async ({ bookingClient, createBooking }) => {
      const { id, booking } = await createBooking();

      const body = await expectJsonResponse<BookingIdEntry[]>(
        await bookingClient.getBookingIds({ firstname: booking.firstname }),
        200,
      );

      expect(idsOf(body)).toEqual([id]);
    });

    test('filters by firstname and lastname together', async ({ bookingClient, createBooking }) => {
      const { id, booking } = await createBooking();
      await createBooking({ firstname: booking.firstname }); // same first name, different last name

      const body = await expectJsonResponse<BookingIdEntry[]>(
        await bookingClient.getBookingIds({ firstname: booking.firstname, lastname: booking.lastname }),
        200,
      );

      expect(idsOf(body)).toEqual([id]);
    });

    test('returns an empty list when no booking matches', async ({ bookingClient }) => {
      const body = await expectJsonResponse<BookingIdEntry[]>(
        await bookingClient.getBookingIds({ lastname: `NoSuchGuest${uniqueSuffix()}` }),
        200,
      );

      expect(body).toEqual([]);
    });

    test('includes a booking when filtering by an earlier checkin date', async ({ bookingClient, createBooking }) => {
      const { id } = await createBooking({ bookingdates: { checkin: '2033-03-15', checkout: '2033-03-20' } });

      const body = await expectJsonResponse<BookingIdEntry[]>(
        await bookingClient.getBookingIds({ checkin: '2033-03-10' }),
        200,
      );

      expect(idsOf(body)).toContain(id);
    });

    test('excludes a booking when filtering by a later checkin date', async ({ bookingClient, createBooking }) => {
      const { id } = await createBooking({ bookingdates: { checkin: '2033-03-15', checkout: '2033-03-20' } });

      const body = await expectJsonResponse<BookingIdEntry[]>(
        await bookingClient.getBookingIds({ checkin: '2099-01-01' }),
        200,
      );

      expect(idsOf(body)).not.toContain(id);
    });
  });
});

test.describe('GET /booking/{id}', { tag: '@regression' }, () => {
  test('returns the booking for an existing id', { tag: '@smoke' }, async ({ bookingClient, createBooking }) => {
    const { id, booking } = await createBooking();

    const response = await bookingClient.getBooking(id);

    const body = await expectJsonResponse(response, 200);
    expectBookingShape(body);
    expect(body).toEqual(booking);
  });

  test('returns the same data on repeated requests', async ({ bookingClient, createBooking }) => {
    const { id } = await createBooking();

    const first = await expectJsonResponse(await bookingClient.getBooking(id), 200);
    const second = await expectJsonResponse(await bookingClient.getBooking(id), 200);

    expect(second).toEqual(first);
  });

  test('returns 404 for a non-existent id', async ({ bookingClient }) => {
    const response = await bookingClient.getBooking(NON_EXISTENT_ID);

    await expectPlainTextResponse(response, 404, 'Not Found');
  });

  for (const invalidId of INVALID_IDS) {
    test(`returns 404 for invalid id "${invalidId}"`, async ({ bookingClient }) => {
      const response = await bookingClient.getBooking(invalidId);

      await expectPlainTextResponse(response, 404, 'Not Found');
    });
  }
});
