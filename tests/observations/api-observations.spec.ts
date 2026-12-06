import { test, expect } from '../../src/fixtures/api.fixture';
import { expectJsonResponse, expectPlainTextResponse } from '../../src/helpers/assertions';
import { buildBooking, withoutField } from '../../src/helpers/booking.factory';
import { NON_EXISTENT_ID } from '../../src/helpers/test-data';
import type { BookingIdEntry, CreateBookingResponse } from '../../src/types/booking.types';

/**
 * These tests pin down behavior that is surprising or differs from the API documentation.
 * They document what the API does TODAY, not what is correct. If one fails, the API behavior
 * changed: re-evaluate it and update the README "API Observations and Unexpected Behaviors" section.
 */
test.describe('API observations (current, possibly unintended behavior)', { tag: ['@observation', '@regression'] }, () => {
  test('POST /auth answers 200 with a "reason" instead of a 4xx for bad credentials', async ({ authClient }) => {
    const response = await authClient.createToken({ username: 'nobody', password: 'nothing' });

    expect(await expectJsonResponse(response, 200)).toEqual({ reason: 'Bad credentials' });
  });

  test('POST /booking answers 500 (not 400) when required fields are missing', async ({ bookingClient }) => {
    const response = await bookingClient.createBooking({ lastname: 'OnlyLastName' });

    await expectPlainTextResponse(response, 500, 'Internal Server Error');
  });

  for (const method of ['put', 'patch', 'delete'] as const) {
    test(`${method.toUpperCase()} /booking/{id} answers 405 (not 404) for a non-existent id`, async ({
      bookingClient,
      token,
    }) => {
      const response =
        method === 'put'
          ? await bookingClient.updateBooking(NON_EXISTENT_ID, buildBooking(), token)
          : method === 'patch'
            ? await bookingClient.partialUpdateBooking(NON_EXISTENT_ID, { firstname: 'Ghost' }, token)
            : await bookingClient.deleteBooking(NON_EXISTENT_ID, token);

      await expectPlainTextResponse(response, 405, 'Method Not Allowed');
    });
  }

  test('POST /booking silently coerces a non-numeric totalprice to null', async ({ bookingClient, trackBooking }) => {
    const response = await bookingClient.createBooking({ ...buildBooking(), totalprice: 'not-a-number' });

    const body = await expectJsonResponse<CreateBookingResponse>(response, 200);
    trackBooking(body.bookingid);
    expect(body.booking.totalprice).toBeNull();
  });

  test('POST /booking truncates a fractional totalprice to an integer', async ({ bookingClient, trackBooking }) => {
    const response = await bookingClient.createBooking({ ...buildBooking(), totalprice: 99.99 });

    const body = await expectJsonResponse<CreateBookingResponse>(response, 200);
    trackBooking(body.bookingid);
    expect(body.booking.totalprice).toBe(99);
  });

  test('POST /booking stores unparseable dates as "0NaN-aN-aN"', async ({ bookingClient, trackBooking }) => {
    const payload = buildBooking({ bookingdates: { checkin: 'not-a-date', checkout: 'also-not-a-date' } });

    const response = await bookingClient.createBooking(payload);

    const body = await expectJsonResponse<CreateBookingResponse>(response, 200);
    trackBooking(body.bookingid);
    expect(body.booking.bookingdates).toEqual({ checkin: '0NaN-aN-aN', checkout: '0NaN-aN-aN' });
  });

  test('POST /booking accepts a checkout date that is before the checkin date', async ({ createBooking }) => {
    const { id } = await createBooking({ bookingdates: { checkin: '2036-05-05', checkout: '2036-01-01' } });

    expect(id).toBeGreaterThan(0);
  });

  test('POST /booking silently drops unknown properties', async ({ bookingClient, trackBooking }) => {
    const response = await bookingClient.createBooking({ ...buildBooking(), unknownField: 'x' });

    const body = await expectJsonResponse<CreateBookingResponse>(response, 200);
    trackBooking(body.bookingid);
    expect(body.booking).not.toHaveProperty('unknownField');
  });

  test('PUT keeps the previous additionalneeds when the field is omitted instead of clearing it', async ({
    bookingClient,
    createBooking,
    token,
  }) => {
    const { id } = await createBooking({ additionalneeds: 'Breakfast' });
    const replacement = withoutField(buildBooking(), 'additionalneeds');

    const response = await bookingClient.updateBooking(id, replacement, token);

    expect(await expectJsonResponse(response, 200)).toEqual({ ...replacement, additionalneeds: 'Breakfast' });
    expect(await expectJsonResponse(await bookingClient.getBooking(id), 200)).toMatchObject({
      additionalneeds: 'Breakfast',
    });
  });

  test('PATCH accepts null for firstname while PUT rejects it with 400', async ({
    bookingClient,
    createBooking,
    token,
  }) => {
    const { id, booking } = await createBooking();

    const put = await bookingClient.updateBooking(id, { ...booking, firstname: null }, token);
    const patch = await bookingClient.partialUpdateBooking(id, { firstname: null }, token);

    expect(put.status()).toBe(400);
    expect(await expectJsonResponse(patch, 200)).toMatchObject({ firstname: null });
  });

  test('GET /booking/{id} treats "<id>.5" and "<id>abc" as the integer id', async ({ bookingClient, createBooking }) => {
    const { id, booking } = await createBooking();

    expect(await expectJsonResponse(await bookingClient.getBooking(`${id}.5`), 200)).toEqual(booking);
    expect(await expectJsonResponse(await bookingClient.getBooking(`${id}abc`), 200)).toEqual(booking);
  });

  test('GET /booking name filters are case-sensitive and unknown query parameters are ignored', async ({
    bookingClient,
    createBooking,
  }) => {
    const { id, booking } = await createBooking();

    const wrongCase = await expectJsonResponse<BookingIdEntry[]>(
      await bookingClient.getBookingIds({ lastname: booking.lastname.toLowerCase() }),
      200,
    );
    const unknownParam = await expectJsonResponse<BookingIdEntry[]>(
      await bookingClient.getBookingIds({ unknown: 'x' }),
      200,
    );

    expect(wrongCase).toEqual([]);
    expect(unknownParam.map((entry) => entry.bookingid)).toContain(id);
  });

  test('GET /booking checkin filter is exclusive, contradicting the documented "greater than or equal"', async ({
    bookingClient,
    createBooking,
  }) => {
    const { id } = await createBooking({ bookingdates: { checkin: '2037-03-15', checkout: '2037-03-20' } });

    const sameDay = await expectJsonResponse<BookingIdEntry[]>(
      await bookingClient.getBookingIds({ checkin: '2037-03-15' }),
      200,
    );

    expect(sameDay.map((entry) => entry.bookingid)).not.toContain(id);
  });

  test('GET /booking checkout filter returns bookings ending on or before the date, not on or after as documented', async ({
    bookingClient,
    createBooking,
  }) => {
    const { id } = await createBooking({ bookingdates: { checkin: '2037-03-15', checkout: '2037-03-20' } });

    const dayBefore = await expectJsonResponse<BookingIdEntry[]>(
      await bookingClient.getBookingIds({ checkout: '2037-03-19' }),
      200,
    );
    const dayAfter = await expectJsonResponse<BookingIdEntry[]>(
      await bookingClient.getBookingIds({ checkout: '2037-03-21' }),
      200,
    );

    expect(dayBefore.map((entry) => entry.bookingid)).not.toContain(id);
    expect(dayAfter.map((entry) => entry.bookingid)).toContain(id);
  });

  test('POST /booking with an XML body returns a text/html content type', async ({ request, trackBooking }) => {
    const xml =
      '<booking><firstname>Xml</firstname><lastname>Guest</lastname><totalprice>10</totalprice>' +
      '<depositpaid>true</depositpaid><bookingdates><checkin>2038-01-01</checkin>' +
      '<checkout>2038-01-02</checkout></bookingdates></booking>';

    const response = await request.post('/booking', {
      data: xml,
      headers: { 'Content-Type': 'text/xml', Accept: 'application/xml' },
    });

    const text = await response.text();
    const id = /<bookingid>(\d+)<\/bookingid>/.exec(text)?.[1];
    if (id) trackBooking(Number(id));
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('text/html');
    expect(text).toContain('<created-booking>');
  });

  test('POST /ping is not supported', async ({ request }) => {
    const response = await request.post('/ping');

    await expectPlainTextResponse(response, 404, 'Not Found');
  });
});
