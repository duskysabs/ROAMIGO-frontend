# Accounting payment deadlines

Pair with backend #96. /accounting/deadlines uses actual server-owned overdue
records and shows Manila deadline/departure, channel and provider/financial/
allocation review flags. Reuses PageHeading, Panel, Alert, Button and existing
staff-table styles. No shared component behavior is added or changed.

The page is read-only. It does not cancel, expire, refund or create a checkout.
A provider session may still accept payment; paid/pending evidence remains for
review. The same-origin server-token proxy accepts only a bounded cursor and
forwards only the known queue endpoint. Parser rejects malformed dates, IDs and
flags and discards unknown provider details. Pagination, loading, empty/error and
refresh use real API results, not fixtures.

Verification results are recorded below. To repeat focused frontend checks:

```bash
node --test tests/accounting-access.test.mjs
npm run lint
npm run build
```

These verify queue permissions, read-only commands, parser and compilation.
Backend source/HTTP/database checks remain separate. Automatic cancellation and
reminders remain disabled. No hosted configuration or migration is changed.

## Verified local rehearsal

User-run verification passed 18 backend unit tests, 14 HTTP tests, nine frontend
tests and both lints/builds. Fresh local PostgreSQL verification applied all 17
migrations and passed 29 cases, including overdue checkout blocking and late
verified funds retained without allocation.

Browser verification passed synthetic Admin access, actual overdue rows, Manila
dates, PAID financial-review and unknown-session warnings, loading, refresh and
next/first-page pagination across 22 synthetic rows. No cancellation or expiry
control was offered. Corrected an inherited shell banner that incorrectly called
this live route Preview data; the rebuilt page no longer displayed it. Nine
frontend tests, lint and production build passed after the correction.

Empty/error and separate Staff/Customer browser flows were not rehearsed; focused
proxy/HTTP tests cover role restrictions. No hosted data or real provider payment
was used. Automatic cancellation remains disabled. The temporary verification
frontend was separate from the user's running servers.
