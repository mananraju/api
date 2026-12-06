import { environment } from '../../config/environment';
import { test, expect } from '../../src/fixtures/api.fixture';
import { expectJsonResponse, expectPlainTextResponse, expectRejected } from '../../src/helpers/assertions';
import { buildBooking, withoutField } from '../../src/helpers/booking.factory';
import { INVALID_IDS, INVALID_TOKEN, NON_EXISTENT_ID, SPECIAL_TEXT } from '../../src/helpers/test-data';
import { expectBookingShape } from '../../src/schemas/booking.schema';

test.describe('PUT /booking/{id}', { tag: '@regression' }, () => {
  test.describe('positive scenarios', () => {
    test('replaces the whole booking and persists the change', { tag: '@smoke' }, async ({
      bookingClient,
      createBooking,
      token,
    }) => {
      const { id } = await createBooking();
      const replacement = buildBooking({
        totalprice: 999,
        depositpaid: false,
        bookingdates: { checkin: '2034-01-10', checkout: '2034-01-15' },
        additionalneeds: 'Late checkout',
      });

      const response = await bookingClient.updateBooking(id, replacement, token);

      const body = await expectJsonResponse(response, 200);
      expectBookingShape(body);
      expect(body).toEqual(replacement);
      expect(await expectJsonResponse(await bookingClient.getBooking(id), 200)).toEqual(replacement);
    });

    test('accepts HTTP Basic authentication as documented', async ({ bookingClient, createBooking, request }) => {
      const { id } = await createBooking();
      const replacement = buildBooking();
      const basic = Buffer.from(`${environment.username}:${environment.password}`).toString('base64');

      const response = await request.put(`/booking/${id}`, {
        data: replacement,
        headers: { Authorization: `Basic ${basic}` },
      });

      expect(await expectJsonResponse(response, 200)).toEqual(replacement);
      expect(await expectJsonResponse(await bookingClient.getBooking(id), 200)).toEqual(replacement);
    });

    test('is idempotent when the same update is sent twice', async ({ bookingClient, createBooking, token }) => {
      const { id } = await createBooking();
      const replacement = buildBooking();

      const first = await expectJsonResponse(await bookingClient.updateBooking(id, replacement, token), 200);
      const second = await expectJsonResponse(await bookingClient.updateBooking(id, replacement, token), 200);

      expect(second).toEqual(first);
    });

    test('stores special characters and unicode', async ({ bookingClient, createBooking, token }) => {
      const { id } = await createBooking();
      const replacement = buildBooking({ firstname: SPECIAL_TEXT, additionalneeds: SPECIAL_TEXT });

      await bookingClient.updateBooking(id, replacement, token);

      expect(await expectJsonResponse(await bookingClient.getBooking(id), 200)).toEqual(replacement);
    });
  });

  test.describe('authentication', () => {
    test('returns 403 when no credentials are sent and leaves the booking unchanged', async ({
      bookingClient,
      createBooking,
    }) => {
      const { id, booking } = await createBooking();

      const response = await bookingClient.updateBooking(id, buildBooking({ firstname: 'Hacker' }));

      await expectPlainTextResponse(response, 403, 'Forbidden');
      expect(await expectJsonResponse(await bookingClient.getBooking(id), 200)).toEqual(booking);
    });

    test('returns 403 for an invalid token and leaves the booking unchanged', async ({
      bookingClient,
      createBooking,
    }) => {
      const { id, booking } = await createBooking();

      const response = await bookingClient.updateBooking(id, buildBooking({ firstname: 'Hacker' }), INVALID_TOKEN);

      await expectPlainTextResponse(response, 403, 'Forbidden');
      expect(await expectJsonResponse(await bookingClient.getBooking(id), 200)).toEqual(booking);
    });
  });

  test.describe('invalid ids', () => {
    for (const invalidId of [NON_EXISTENT_ID, ...INVALID_IDS]) {
      test(`rejects an update for id "${invalidId}"`, async ({ bookingClient, token }) => {
        const response = await bookingClient.updateBooking(invalidId, buildBooking(), token);

        expectRejected(response);
      });
    }
  });

  test.describe('invalid payloads', () => {
    const requiredFields = ['firstname', 'lastname', 'totalprice', 'depositpaid', 'bookingdates'] as const;

    for (const field of requiredFields) {
      test(`returns 400 when required field "${field}" is missing`, async ({
        bookingClient,
        createBooking,
        token,
      }) => {
        const { id, booking } = await createBooking();

        const response = await bookingClient.updateBooking(id, withoutField(buildBooking(), field), token);

        expect(response.status()).toBe(400);
        expect(await expectJsonResponse(await bookingClient.getBooking(id), 200)).toEqual(booking);
      });
    }

    test('returns 400 for an empty body', async ({ bookingClient, createBooking, token }) => {
      const { id } = await createBooking();

      const response = await bookingClient.updateBooking(id, {}, token);

      expect(response.status()).toBe(400);
    });

    test('returns 400 when a required field is null', async ({ bookingClient, createBooking, token }) => {
      const { id } = await createBooking();

      const response = await bookingClient.updateBooking(id, { ...buildBooking(), firstname: null }, token);

      expect(response.status()).toBe(400);
    });
  });
});
