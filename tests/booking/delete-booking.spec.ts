import { environment } from '../../config/environment';
import { test, expect } from '../../src/fixtures/api.fixture';
import { expectJsonResponse, expectPlainTextResponse, expectRejected } from '../../src/helpers/assertions';
import { buildBooking } from '../../src/helpers/booking.factory';
import { INVALID_IDS, INVALID_TOKEN, NON_EXISTENT_ID } from '../../src/helpers/test-data';
import type { BookingIdEntry } from '../../src/types/booking.types';

test.describe('DELETE /booking/{id}', { tag: '@regression' }, () => {
  test('deletes a booking and it can no longer be retrieved', { tag: '@smoke' }, async ({
    bookingClient,
    createBooking,
    token,
  }) => {
    const { id } = await createBooking();

    const response = await bookingClient.deleteBooking(id, token);

    await expectPlainTextResponse(response, 201, 'Created');
    await expectPlainTextResponse(await bookingClient.getBooking(id), 404, 'Not Found');
  });

  test('removes the booking from the id list', async ({ bookingClient, createBooking, token }) => {
    const { id, booking } = await createBooking();

    await bookingClient.deleteBooking(id, token);

    const body = await expectJsonResponse<BookingIdEntry[]>(
      await bookingClient.getBookingIds({ lastname: booking.lastname }),
      200,
    );
    expect(body).toEqual([]);
  });

  test('accepts HTTP Basic authentication as documented', async ({ bookingClient, createBooking, request }) => {
    const { id } = await createBooking();
    const basic = Buffer.from(`${environment.username}:${environment.password}`).toString('base64');

    const response = await request.delete(`/booking/${id}`, { headers: { Authorization: `Basic ${basic}` } });

    await expectPlainTextResponse(response, 201, 'Created');
    await expectPlainTextResponse(await bookingClient.getBooking(id), 404, 'Not Found');
  });

  test('only deletes the targeted booking', async ({ bookingClient, createBooking, token }) => {
    const target = await createBooking();
    const other = await createBooking();

    await bookingClient.deleteBooking(target.id, token);

    expect(await expectJsonResponse(await bookingClient.getBooking(other.id), 200)).toEqual(other.booking);
  });

  test('rejects a second delete of the same booking', async ({ bookingClient, createBooking, token }) => {
    const { id } = await createBooking();
    await bookingClient.deleteBooking(id, token);

    const response = await bookingClient.deleteBooking(id, token);

    expectRejected(response);
  });

  test('rejects an update of a deleted booking', async ({ bookingClient, createBooking, token }) => {
    const { id } = await createBooking();
    await bookingClient.deleteBooking(id, token);

    const response = await bookingClient.updateBooking(id, buildBooking(), token);

    expectRejected(response);
    await expectPlainTextResponse(await bookingClient.getBooking(id), 404, 'Not Found');
  });

  test.describe('authentication', () => {
    test('returns 403 without credentials and keeps the booking', async ({ bookingClient, createBooking }) => {
      const { id, booking } = await createBooking();

      const response = await bookingClient.deleteBooking(id);

      await expectPlainTextResponse(response, 403, 'Forbidden');
      expect(await expectJsonResponse(await bookingClient.getBooking(id), 200)).toEqual(booking);
    });

    test('returns 403 for an invalid token and keeps the booking', async ({ bookingClient, createBooking }) => {
      const { id, booking } = await createBooking();

      const response = await bookingClient.deleteBooking(id, INVALID_TOKEN);

      await expectPlainTextResponse(response, 403, 'Forbidden');
      expect(await expectJsonResponse(await bookingClient.getBooking(id), 200)).toEqual(booking);
    });
  });

  test.describe('invalid ids', () => {
    for (const invalidId of [NON_EXISTENT_ID, ...INVALID_IDS]) {
      test(`rejects a delete for id "${invalidId}"`, async ({ bookingClient, token }) => {
        const response = await bookingClient.deleteBooking(invalidId, token);

        expectRejected(response);
      });
    }
  });
});
