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

Verification: source/diff review only. Tests, lint/build and browser checks are
NOT RUN for this slice. In the frontend checkout:

```bash
node --test tests/accounting-access.test.mjs
npm run lint
npm run build
```

These verify queue permissions, read-only commands, parser and compilation.
Backend source/HTTP/database checks remain separate. Automatic cancellation and
reminders remain disabled. No hosted configuration or migration is changed.
