# Admin payment policy

Pair with backend issue #94. Administration / Payment Policy reuses Panel, Modal,
PageHeading, Button, Input and Alert. No global component behavior is changed.
It separates the active policy from the most recent configuration history.

Admin chooses calendar days before departure (the form suggests 3), an explicit
Asia/Manila cutoff, and reject/grace handling for submissions after cutoff. The
confirmation summarizes the obligation and replaces only the displayed active
version. Errors or uncertain responses disable further writes until a successful
refresh. Existing booking deadlines are unchanged.

The same-origin server-token proxy permits only known bounded fields and the
reviewed active version. Backend authorization remains authoritative. Customer
booking details show a valid stored payment deadline in Asia/Manila. No policy
means no invented deadline. Automatic cancellation and reminders are explicitly
disabled; activation does not imply those workers exist.

Verification: source/diff review only. Frontend tests, lint, build and browser
checks are NOT RUN for this slice. From this frontend checkout:

```bash
node --test tests/admin-access.test.mjs tests/auth-integration.test.mjs
npm run lint
npm run build
```

These check proxy role/origin/field/confirmation restrictions and compilation.
Backend generation/migration, calendar and concurrency checks are separate. No
hosted configuration, key, deployment or automatic cancellation is introduced.

## Verified local rehearsal

On November 30, 2026, the user ran 12 frontend tests, lint and build successfully.
Local browser verification passed for Admin confirmation/back, activation,
active/history tables and a subsequent version replacement. Customer booking
details retained the original three-day deadline at June 29, 2099 16:30
Asia/Manila after a four-day policy was activated. The booking was explicitly
seeded with the production calculator; this browser fixture alone does not prove
public booking submission. Backend snapshot tests cover that integration.

Backend follow-up corrected advisory-lock result deserialization; 24 focused unit
tests, lint/build and all 28 PostgreSQL cases passed with 17 fresh local migrations.
Stored evidence verified unchanged booking policy/deadline and activation/retirement
audits. No hosted database changed. Automatic cancellation remains disabled.
