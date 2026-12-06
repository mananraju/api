import { test, expect } from '../../src/fixtures/api.fixture';
import { expectJsonResponse, expectRejected } from '../../src/helpers/assertions';
import { buildBooking, withoutField } from '../../src/helpers/booking.factory';
import { LONG_TEXT, SPECIAL_TEXT } from '../../src/helpers/test-data';
import { expectBookingShape } from '../../src/schemas/booking.schema';
import type { Booking, CreateBookingResponse } from '../../src/types/booking.types';

test.describe('POST /booking', { tag: '@regression' }, () => {
  test.describe('positive scenarios', () => {
    test('creates a booking and echoes the submitted data', { tag: '@smoke' }, async ({ bookingClient, trackBooking }) => {
      const payload = buildBooking();

      const response = await bookingClient.createBooking(payload);

      const body = await expectJsonResponse<CreateBookingResponse>(response, 200);
      trackBooking(body.bookingid);
      expect(Number.isInteger(body.bookingid)).toBe(true);
      expect(body.bookingid).toBeGreaterThan(0);
      expectBookingShape(body.booking);
      expect(body.booking).toEqual(payload);
    });

    test('persists the created booking so it can be retrieved', async ({ bookingClient, createBooking }) => {
      const { id, booking } = await createBooking();

      const response = await bookingClient.getBooking(id);

      expect(await expectJsonResponse(response, 200)).toEqual(booking);
    });

    test('creates a booking without the optional additionalneeds field', async ({ bookingClient, trackBooking }) => {
      const payload = withoutField(buildBooking(), 'additionalneeds');

      const response = await bookingClient.createBooking(payload);

      const body = await expectJsonResponse<CreateBookingResponse>(response, 200);
      trackBooking(body.bookingid);
      expectBookingShape(body.booking);
      expect(body.booking).toEqual(payload);
      expect(body.booking).not.toHaveProperty('additionalneeds');
    });

    test('assigns a unique id to each of two identical submissions', async ({ createBooking }) => {
      const payload = buildBooking();

      const first = await createBooking(payload);
      const second = await createBooking(payload);

      expect(first.id).not.toBe(second.id);
    });

    const boundaryCases: Array<[string, Partial<Booking>]> = [
      ['special characters and unicode in names', { firstname: SPECIAL_TEXT, lastname: SPECIAL_TEXT }],
      ['a long additionalneeds value', { additionalneeds: LONG_TEXT }],
      ['empty-string names', { firstname: '', lastname: '' }],
      ['an empty additionalneeds value', { additionalneeds: '' }],
      ['depositpaid set to false', { depositpaid: false }],
      ['a zero totalprice', { totalprice: 0 }],
      ['a very large totalprice', { totalprice: 1_000_000_000 }],
    ];

    for (const [name, overrides] of boundaryCases) {
      test(`accepts and stores ${name}`, async ({ bookingClient, createBooking }) => {
        const { id, booking } = await createBooking(overrides);

        const stored = await expectJsonResponse(await bookingClient.getBooking(id), 200);
        expect(stored).toEqual(booking);
      });
    }

    test('accepts a single-night stay where checkin equals checkout', async ({ bookingClient, createBooking }) => {
      const { id, booking } = await createBooking({
        bookingdates: { checkin: '2032-06-01', checkout: '2032-06-01' },
      });

      const stored = await expectJsonResponse(await bookingClient.getBooking(id), 200);
      expect(stored).toEqual(booking);
    });
  });

  test.describe('negative scenarios', () => {
    const requiredFields: Array<keyof Booking> = [
      'firstname',
      'lastname',
      'totalprice',
      'depositpaid',
      'bookingdates',
    ];

    for (const field of requiredFields) {
      test(`rejects a booking missing required field "${field}"`, async ({ bookingClient }) => {
        const response = await bookingClient.createBooking(withoutField(buildBooking(), field));

        expectRejected(response);
        expect(await response.text()).not.toContain('bookingid');
      });
    }

    test('rejects an empty JSON object', async ({ bookingClient }) => {
      expectRejected(await bookingClient.createBooking({}));
    });

    test('rejects null for a required field', async ({ bookingClient }) => {
      expectRejected(await bookingClient.createBooking({ ...buildBooking(), firstname: null }));
    });

    test('rejects null bookingdates', async ({ bookingClient }) => {
      expectRejected(await bookingClient.createBooking({ ...buildBooking(), bookingdates: null }));
    });

    test('rejects malformed JSON with 400', async ({ bookingClient }) => {
      const response = await bookingClient.createBookingRaw('{"firstname": ', 'application/json');

      expect(response.status()).toBe(400);
    });

    test('rejects a body sent with an unsupported content type', async ({ bookingClient }) => {
      const response = await bookingClient.createBookingRaw(JSON.stringify(buildBooking()), 'text/plain');

      expectRejected(response);
    });

    test('rejects an oversized payload with 413', async ({ bookingClient }) => {
      const response = await bookingClient.createBooking({ ...buildBooking(), additionalneeds: 'a'.repeat(200_000) });

      expect(response.status()).toBe(413);
    });
  });
});
