import { test, expect } from '../../src/fixtures/api.fixture';
import { expectJsonResponse, expectPlainTextResponse, expectRejected } from '../../src/helpers/assertions';
import { buildBooking, withoutField } from '../../src/helpers/booking.factory';
import { INVALID_IDS, INVALID_TOKEN, NON_EXISTENT_ID, SPECIAL_TEXT } from '../../src/helpers/test-data';
import { expectBookingShape } from '../../src/schemas/booking.schema';
import type { Booking } from '../../src/types/booking.types';

test.describe('PATCH /booking/{id}', { tag: '@regression' }, () => {
  test.describe('positive scenarios', () => {
    test('updates one field and leaves all others unchanged', { tag: '@smoke' }, async ({
      bookingClient,
      createBooking,
      token,
    }) => {
      const { id, booking } = await createBooking();
      const expected: Booking = { ...booking, firstname: 'Updated' };

      const response = await bookingClient.partialUpdateBooking(id, { firstname: 'Updated' }, token);

      const body = await expectJsonResponse(response, 200);
      expectBookingShape(body);
      expect(body).toEqual(expected);
      expect(await expectJsonResponse(await bookingClient.getBooking(id), 200)).toEqual(expected);
    });

    test('updates several fields at once', async ({ bookingClient, createBooking, token }) => {
      const { id, booking } = await createBooking();
      const changes = { lastname: 'Changed', totalprice: 4321, depositpaid: false };

      const response = await bookingClient.partialUpdateBooking(id, changes, token);

      const expected = { ...booking, ...changes };
      expect(await expectJsonResponse(response, 200)).toEqual(expected);
      expect(await expectJsonResponse(await bookingClient.getBooking(id), 200)).toEqual(expected);
    });

    test('updates the booking dates', async ({ bookingClient, createBooking, token }) => {
      const { id, booking } = await createBooking();
      const bookingdates = { checkin: '2035-02-02', checkout: '2035-02-09' };

      const response = await bookingClient.partialUpdateBooking(id, { bookingdates }, token);

      const expected = { ...booking, bookingdates };
      expect(await expectJsonResponse(response, 200)).toEqual(expected);
      expect(await expectJsonResponse(await bookingClient.getBooking(id), 200)).toEqual(expected);
    });

    test('adds additionalneeds to a booking created without it', async ({ bookingClient, trackBooking, token }) => {
      const payload = withoutField(buildBooking(), 'additionalneeds');
      const created = await expectJsonResponse<{ bookingid: number }>(await bookingClient.createBooking(payload), 200);
      trackBooking(created.bookingid);

      const response = await bookingClient.partialUpdateBooking(created.bookingid, { additionalneeds: 'Late checkout' }, token);

      expect(await expectJsonResponse(response, 200)).toEqual({ ...payload, additionalneeds: 'Late checkout' });
    });

    test('stores special characters and unicode', async ({ bookingClient, createBooking, token }) => {
      const { id } = await createBooking();

      const response = await bookingClient.partialUpdateBooking(id, { additionalneeds: SPECIAL_TEXT }, token);

      expect(await expectJsonResponse(response, 200)).toMatchObject({ additionalneeds: SPECIAL_TEXT });
    });

    test('leaves the booking unchanged for an empty body', async ({ bookingClient, createBooking, token }) => {
      const { id, booking } = await createBooking();

      const response = await bookingClient.partialUpdateBooking(id, {}, token);

      expect(await expectJsonResponse(response, 200)).toEqual(booking);
    });

    test('ignores unknown properties', async ({ bookingClient, createBooking, token }) => {
      const { id, booking } = await createBooking();

      const response = await bookingClient.partialUpdateBooking(id, { notAField: 'x' }, token);

      const body = await expectJsonResponse(response, 200);
      expect(body).toEqual(booking);
      expect(body).not.toHaveProperty('notAField');
    });
  });

  test.describe('authentication', () => {
    test('returns 403 when no credentials are sent and leaves the booking unchanged', async ({
      bookingClient,
      createBooking,
    }) => {
      const { id, booking } = await createBooking();

      const response = await bookingClient.partialUpdateBooking(id, { firstname: 'Hacker' });

      await expectPlainTextResponse(response, 403, 'Forbidden');
      expect(await expectJsonResponse(await bookingClient.getBooking(id), 200)).toEqual(booking);
    });

    test('returns 403 for an invalid token and leaves the booking unchanged', async ({
      bookingClient,
      createBooking,
    }) => {
      const { id, booking } = await createBooking();

      const response = await bookingClient.partialUpdateBooking(id, { firstname: 'Hacker' }, INVALID_TOKEN);

      await expectPlainTextResponse(response, 403, 'Forbidden');
      expect(await expectJsonResponse(await bookingClient.getBooking(id), 200)).toEqual(booking);
    });
  });

  test.describe('invalid ids', () => {
    for (const invalidId of [NON_EXISTENT_ID, ...INVALID_IDS]) {
      test(`rejects a partial update for id "${invalidId}"`, async ({ bookingClient, token }) => {
        const response = await bookingClient.partialUpdateBooking(invalidId, { firstname: 'Ghost' }, token);

        expectRejected(response);
      });
    }
  });
});
