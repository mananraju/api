# Task 2: Restful Booker API Automation

Playwright Test + TypeScript API test framework for the public
[Restful Booker](https://restful-booker.herokuapp.com) API
([documentation](https://restful-booker.herokuapp.com/apidoc/index.html)).
Tests use Playwright's `APIRequestContext` (no browser).

## Stack

- Playwright Test (`@playwright/test`) with `APIRequestContext`
- TypeScript (strict mode), Node.js 18+
- dotenv for environment configuration
- Playwright HTML + list reporters

## Folder structure

```
api/
  config/environment.ts            # loads .env, exposes baseUrl and credentials
  src/
    clients/                       # typed request wrappers (no assertions)
      auth.client.ts
      booking.client.ts
      health.client.ts
    fixtures/api.fixture.ts        # clients, token, createBooking/trackBooking (auto cleanup)
    helpers/
      assertions.ts                # status/content-type helpers
      booking.factory.ts           # dynamic booking test data
      test-data.ts                 # shared constants (invalid ids, special text, ...)
    schemas/booking.schema.ts      # booking response shape/type validation
    types/booking.types.ts
  tests/
    auth/auth.spec.ts
    booking/create-booking.spec.ts
    booking/get-booking.spec.ts
    booking/update-booking.spec.ts          # PUT
    booking/partial-update-booking.spec.ts  # PATCH
    booking/delete-booking.spec.ts
    health/health.spec.ts
    observations/api-observations.spec.ts   # pins surprising behavior (see below)
  .env.example  playwright.config.ts  tsconfig.json  package.json
```

## Prerequisites

- Node.js 18 or newer and npm
- Internet access to `https://restful-booker.herokuapp.com`

## Installation

Run everything from this `api` directory:

```bash
npm install
```

## Environment setup

```bash
copy .env.example .env      # Windows (use cp on macOS/Linux)
```

Edit `.env`:

| Variable       | Purpose                                                              |
| -------------- | -------------------------------------------------------------------- |
| `BASE_URL`     | API base URL (defaults to `https://restful-booker.herokuapp.com`)    |
| `API_USERNAME` | Username for `POST /auth` (the demo credentials are in the API docs) |
| `API_PASSWORD` | Password for `POST /auth`                                            |

`.env` is git-ignored. `.env.example` contains placeholders only. Tests fail fast with a clear message if the
credentials are missing.

## Running tests

| Command                  | What it runs                                               |
| ------------------------ | ---------------------------------------------------------- |
| `npm test`               | Everything                                                 |
| `npm run test:api`       | Everything under `tests/`                                  |
| `npm run test:auth`      | `tests/auth`                                               |
| `npm run test:booking`   | `tests/booking`                                            |
| `npm run test:health`    | `tests/health`                                             |
| `npm run test:smoke`     | Tests tagged `@smoke` (one fast happy path per endpoint)   |
| `npm run test:regression`| Tests tagged `@regression` (the full suite)                |
| `npm run typecheck`      | `tsc --noEmit`                                             |

Tags: every test is `@regression`; key happy paths are also `@smoke`; observation tests are also `@observation`
(`npx playwright test --grep @observation`).

### Running a single test or file and seeing the API traffic

```bash
npx playwright test tests/booking/create-booking.spec.ts                       # one file
npx playwright test tests/booking/create-booking.spec.ts -g "creates a booking" # one test by title
npx playwright test tests/auth                                                  # one folder
```

When you name a file, folder or test title, every API call is printed to the terminal: method + path, request
body, status, content type and response body (long bodies are truncated). `Cookie` tokens, `Authorization`
headers, passwords and returned tokens are masked as `***`. Full runs (`npm test`, `test:api`) and tag runs
(`--grep @smoke`) stay quiet. Override with `LOG_API=true` or `LOG_API=false` in `.env` or the shell
(PowerShell: `$env:LOG_API='true'`).

## Reports

The HTML report is written to `playwright-report/` on every run. Open it with:

```bash
npm run report
```

Traces are kept for failing tests only (`retain-on-failure`) and open from the HTML report.

## Coverage

| Endpoint              | Scenarios                                                                                                                      |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `POST /auth`          | valid login and token shape, unique tokens, token authorises a request, 7 invalid-credential variants                          |
| `POST /booking`       | full create + persistence, optional field omitted, duplicates get unique ids, boundary data (unicode, long, empty, 0, large), every required field missing, null values, malformed JSON, wrong content type, oversized body |
| `GET /booking`        | id list shape, new booking listed, filters (firstname, lastname, combined, checkin), no-match                                  |
| `GET /booking/{id}`   | existing, repeated reads, non-existent id, invalid ids (`abc`, `0`, `-1`)                                                      |
| `PUT /booking/{id}`   | full update + persistence, Basic auth, idempotency, unicode, no/invalid auth, invalid ids, every required field missing, empty body, null |
| `PATCH /booking/{id}` | single/multi-field/date/optional-field updates (other fields verified unchanged), empty body, unknown field, no/invalid auth, invalid ids |
| `DELETE /booking/{id}`| delete + 404 afterwards, removed from list, Basic auth, only target deleted, double delete, update-after-delete, no/invalid auth, invalid ids |
| `GET /ping`           | health status/body, repeated calls, no auth needed                                                                             |

## Authentication

`AuthClient.getValidToken()` calls `POST /auth` with the credentials from `.env`. The `token` fixture exposes it to
tests, and `BookingClient` sends it as `Cookie: token=<token>` on PUT/PATCH/DELETE. Tokens and credentials are never
logged. Basic auth (documented as an alternative) is covered with one test each for PUT and DELETE.

## Cleanup approach

Tests are independent and create their own data with `createBooking` (or register ids with `trackBooking`). The
fixtures delete everything they created after each test. Teardown is best-effort: if it fails (network, already
deleted) it logs a warning and never fails the test. Bookings that tests delete themselves are simply skipped by the
API (the second delete is rejected and ignored).

## Expected-status policy

The API docs specify success codes only (auth 200, create 200, delete 201, ping 201). Error codes were verified
against the live API. Where behavior is standard and stable (403 for bad auth, 404 for missing booking, 400 for
malformed JSON / invalid PUT body), tests assert the exact status. Where the API's code is questionable (500, 405),
the general tests only assert the request is *rejected* (4xx/5xx) and the exact current behavior is pinned in
`tests/observations/`, so a future fix is visible in one place.

## API Observations and Unexpected Behaviors

All observations below were reproduced against the live API (December 2026) and are pinned by tests in
`tests/observations/api-observations.spec.ts`. **Confirmed** = observed response; **Interpretation** = my reading,
not verified against the server code. None are labelled defects with certainty. Requests are sanitized: the token is
shown as `<token>`.

| # | Request | Confirmed behavior | Documentation says | Interpretation |
|---|---------|--------------------|--------------------|----------------|
| 1 | `POST /auth` `{"username":"nobody","password":"nothing"}` | `200 OK`, `application/json`, `{"reason":"Bad credentials"}` | Only the 200 + token response is documented | Undocumented; non-standard (clients must inspect the body; 401 is usual). Possible defect |
| 2 | `POST /booking` with only `{"lastname":"x"}` (or null/missing required fields) | `500`, `text/plain`, `Internal Server Error` | Validation errors not documented | Unhandled exception rather than validation. Likely a defect (should be 400) |
| 3 | `PUT`/`PATCH`/`DELETE /booking/999999999` with valid `Cookie: token=<token>` | `405 Method Not Allowed`, `text/plain` | Not documented | GET returns 404 for the same id, so 405 is inconsistent; looks like routing/lookup quirk. Likely a defect (404 expected). Repeating `DELETE` on an already-deleted booking behaves the same |
| 4 | `POST /booking` with `"totalprice":"not-a-number"` | `200`, stored `totalprice: null` | Field is a number | No type validation; value silently coerced. Possible defect |
| 5 | `POST /booking` with `"totalprice":99.99` | `200`, stored `99` | Field described as number | Truncated to an integer. Undocumented |
| 6 | `POST /booking` with `checkin:"not-a-date"` | `200`, stored `"0NaN-aN-aN"` | Dates `CCYY-MM-DD` | A JS `NaN` date is formatted and persisted. Possible defect (no date validation) |
| 7 | `POST /booking` with `checkout` before `checkin` | `200`, stored as sent | Not specified | No business-rule validation; may be intentional for a demo API |
| 8 | `POST /booking` with an extra property `unknownField` | `200`, property absent from response | Not specified | Unknown properties silently dropped; reasonable, undocumented |
| 9 | `PUT /booking/{id}` omitting optional `additionalneeds` | `200`; previous `additionalneeds` value is retained | PUT described as an update of the booking | PUT behaves like a merge for the optional field instead of full replace. Possible inconsistency |
| 10 | `PATCH` `{"firstname":null}` vs `PUT` with `firstname:null` | PATCH `200` and stores `null`; PUT `400` | Not specified | Validation differs between PUT and PATCH. Likely inconsistent |
| 11 | `GET /booking/<id>.5`, `GET /booking/<id>abc` | `200`, returns booking `<id>` | Id is an integer | Id is parsed leniently (looks like `parseInt`), while `abc`, `0`, `-1` return 404 |
| 12 | `GET /booking?lastname=<lowercased>` / `?unknown=x` | Name filters are case-sensitive (empty list); unknown query params are ignored (full list) | Not specified | Probably intentional exact match |
| 13 | `GET /booking?checkin=<same date as booking checkin>` | Booking is **excluded** (only strictly later checkins match) | "checkin date **greater than or equal to**" the filter | Contradicts the docs. Possible defect (`>` vs `>=`) |
| 14 | `GET /booking?checkout=<day before booking checkout>` / `<day after>` | Booking excluded for the day before, included for the day after (on-or-before semantics) | "checkout date **greater than or equal to**" the filter | Opposite direction to the docs. Possible defect |
| 15 | `POST /booking` with `Content-Type: text/xml`, `Accept: application/xml` | `200`, body is XML but `Content-Type: text/html` | XML is documented as supported | Wrong content type for XML. Possible defect |
| 16 | `POST /booking` with a ~200 KB body | `413 Payload Too Large` | Not specified | Standard framework body limit; expected |
| 17 | `POST /ping` | `404 Not Found` | Only `GET /ping` documented | Expected |

Other confirmed behavior (not defects): `GET /ping` returns `201 Created` (as documented); `DELETE` returns
`201 Created` with a plain-text body (as documented, though 200/204 is more usual); error bodies are `text/plain`
(`Not Found`, `Forbidden`, `Bad Request`).

## Known limitations

- The target is a shared public demo API. It is reset periodically, can be slow, and other users' data is present, so
  tests only assert on data they create (identified by unique generated names). A one-off failure of
  `PUT ... required field "firstname" is missing` occurred in one full run and did not reproduce in 25 repeats or in
  later full runs; the cause was not determined (possibly a transient server-side issue).
- Concurrency is limited to 4 workers (2 on CI) to be polite to the shared server.
- Only JSON is covered in depth. XML and URL-encoded variants are documented by the API but only sampled once
  (observation 15).
- Failure traces include request headers, which contain the short-lived auth token of the demo server. Do not publish
  `test-results/` or `playwright-report/` from runs that use real credentials (both are git-ignored).
- Because observation tests pin current behavior, they will fail if the API is fixed. That is intentional: update the
  test and this table.
