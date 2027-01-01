# Operations records and navigation

## Current local implementation

- Bookings contains All bookings, Calendar and Outsourced reviews. The calendar is a seven-column Manila month view on desktop and a daily agenda below 760px. Events and booking rows open the same details dialog, with a dedicated booking page available.
- Booking details include quote, received funds, balance, deadline, payment audit evidence, assigned Driver and vehicle, Driver event notes, trip completion and turnaround checks.
- Customer and Fleet records have detail actions. Customer records link to matching booking history.
- Payments contains All payments, Pending manual review, Payment history and Customer balances/deadlines. All payment records include method, channel/provider, reference and status. Manual verification commands are unchanged.
- A booking awaiting payment links to manual recording with its named summary selected. Operators can also search eligible bookings by customer or full reference. Recording alone does not prove payment or reduce a balance.
- Balances are calculated per booking awaiting payment, using exact quoted amounts minus PAID/CONFIRMED records. They are not a corporate credit facility. The separate AccountsReceivable table currently has no application write lifecycle; this view does not pretend otherwise.
- Deadline badges identify overdue and due-within-three-days bookings. This display threshold does not change the saved payment policy or automatically cancel a booking.
- Allocation & recovery retains the existing paid-booking recovery actions. It is not an all-dispatch list.
- Refunds reads persisted refund records. The original payment channel and method are displayed separately from refund method and reference. No provider refund is initiated by this screen, and no fake status update is offered.
- Reports contains monthly booking statistics and collections/refunds, with counts, progress bars and CSV exports from the loaded live data. Collections are not accounting revenue. Refund totals use processed dates; payment totals use paid dates, falling back to record dates when paid dates are absent.
- My profile updates only the signed-in operator's name, phone and address through the existing backend update endpoint. It cannot change roles, employment or credentials.
- The separate Staff post-trip page redirects to Bookings. Drivers complete their own turnaround, resolve their own reported issues and explicitly confirm readiness. Server ownership, checklist, maintenance, hold and pairing checks remain mandatory. Legacy Staff endpoints remain for compatibility.

## Routes and consolidation

Calendar, payment deadlines, receivables, Customer Accounts and Accounting Reports legacy URLs redirect to their corresponding consolidated views. The sidebar retains Booking Overview, Bookings, Fleet, Customers, Reports, Accounting Overview, Payments, Allocation & recovery, Refunds and one notification inbox.

New reads use the authenticated `/api/operations/[resource]` proxy and backend `/staff/records/*`. Unknown resources, filters and non-operator identities are rejected. Provider secrets and checkout credentials are never selected into these records.

## Verification status

On December 3, 2026 the user reported all 13 focused frontend tests, lint and build passing. They also reported the Driver PWA tests (4), lint and build passing, plus backend unit tests (14), current-checkout HTTP tests (15), lint/build and complete 109/109 API inventory coverage. The backend then passed all 31 PostgreSQL integration cases after all 19 migrations were applied to a fresh disposable local PostgreSQL 17 container. Reads of all seven record resources, refund evidence and booking Driver activity succeeded against disposable fixtures. The temporary database container was stopped after verification. Browser verification remains pending: the local applications were not listening when checked. No hosted financial records were changed or deployments triggered.

Run backend first, then frontend and Driver PWA. Deploy the backend before either frontend so the new endpoints exist. No database migration is introduced.

Backend:

```bash
npm test -- test/unit/operations-records.spec.ts test/unit/turnaround.service.spec.ts
npm run test:e2e -- test/e2e/operations-records.e2e-spec.ts test/e2e/driver.e2e-spec.ts
npm run postman:coverage
npm run lint
npm run build
```

Frontend:

```bash
node --test tests/operations-records.test.mjs tests/operations-records-access.test.mjs tests/operations-navigation.test.mjs tests/notifications-workspace.test.mjs
pnpm lint
pnpm build
```

Driver PWA:

```bash
node --test tests/driver-identity.test.mjs tests/driver-flow.test.mjs
pnpm lint
pnpm build
```

Browser rehearsal: open the same booking from calendar, booking list, payment history and customer search. Verify Driver report notes and payment channel/reference; test monthly report exports against visible totals. Complete one synthetic Driver turnaround, confirm release, refresh Fleet and confirm availability. Test unresolved issue, another Driver's ID, incomplete checklist and active maintenance rejection. Check keyboard dialog dismissal and mobile daily-agenda navigation. Verify profile refresh and rejected role injection.

Calendar and ordinary lists show up to 30 bookings per page. The calendar explicitly warns when the month has additional pages. Booking details show all recorded activity for that booking. Balance rows are per booking, not aggregated customer credit accounts.

The disposable PostgreSQL turnaround case now exercises both Staff and owning-Driver release. Both paths passed in the disposable database verification described above. For a repeat run, use the backend documentation/testing/manual-payments-postgres.md setup before `npm run test:postgres`; do not point that suite at the shared hosted database.


## December 3 browser rehearsal and follow-up checks

Local Chrome incognito verified live Bookings, calendar event drill-down, booking Driver reports/turnaround history, payment details and booking navigation, exact customer history, monthly statistics and a CSV matching the visible totals. Staff profile address changes persisted and were restored to blank. Shared-project Refunds returned the true empty state. Driver readiness was exercised on a separate clearly labelled synthetic fixture in 390px mobile emulation, including issue blocking/resolution and Driver-owned release; Staff Fleet showed AVAILABLE afterward. Database evidence confirmed the owning actor, one release event, released hold and available resources. No payment was created for that readiness-only fixture.

Browser-discovered fixes cover crowded tables, pagination spacing, optional existing phone numbers, closed-booking payment labels and readiness confirmation wording. The Driver now reads and displays actual availability from `/driver/me`. Focused checks after these changes passed: backend 16, frontend 14, Driver 5, plus lint/build in all three repositories. The disposable PostgreSQL lifecycle suite passed 31 cases. Existing historical PayMongo records store method OTHER; no card method is inferred.

After the user restarted the backend and Driver production processes, the final browser checks passed: the closed-booking settlement label and explicit Driver AVAILABLE status are visible. The initial connected release flow itself passed before those wording/display changes. No deployment or Git delivery was performed.


## Booking workspace guidance

Booking details group the existing server records into payments/refunds, dispatch/Driver reports and turnaround. Unknown activity is retained separately. A next-step panel explains the recorded booking state and links only to existing review, manual-payment or allocation workflows. Completion never implies resource release, and closure never implies a refund. Booking details begin with the recorded next step and summary, without a persistent refresh or full-page navigation toolbar. Failed or empty detail responses provide Retry booking details, which clears stale actions while loading. Errors distinguish expired sessions, denied access and missing bookings.

Reuses StaffUI Panel, Modal, Empty and the existing Button, Alert and record fields. No backend contract or permissions change. Focused guidance/grouping regression cases were added. Local checks were not run by request; CI and deployed verification are required.


## Payment clarity and filter navigation

Pending payments lists recorded pending transactions across channels. Manual receipt review remains its own workflow, and payment history includes resolved outcomes rather than implying every row succeeded. Unpaid bookings without payment records remain in customer balances. Tables expose recorded channel, method and paid time; booking lists include the server-provided deadline status.

Record search, page, payment status, reporting month and calendar/list display are URL-backed through Next's native history integration. Opening the full booking page carries an allowlisted return destination so Back to records restores the originating filters. Return URLs cannot leave the known record routes. Detail buttons have distinct accessible names and mobile controls have 44px targets. Empty/error states distinguish missing payment evidence and offer retry.

Local checks not run by request. CI and deployed verification remain required.

## December 10 administrator and booking usability

The booking route layout scopes a readable type scale, consistent spacing,
44px actions and labelled mobile records to booking pages. Heading, view tabs,
search and records appear in that order. Booking review rows group customer,
schedule, trip, review status and the explicit Review booking action.

The booking detail composition groups the customer/status, trip/request and
payment summary before the existing activity sections. Full references and
additional server fields remain available in a disclosure; no returned record
fields or activity are discarded. The detail dialog uses the shared wide
Dialog with fixed close/open-page actions and a scrolling body. Full-page
navigation retains the allowlisted return filters.

Face-to-face creation starts with two labelled panels: customer search and
selection, then service/package and operator note. The selected customer and
note remain visible when continuing into the existing CustomTripForm or
BookingWizard. Quotation, payment, claims, dispatch and submission contracts
are unchanged. This update adds no backend or Driver-repository changes.

Validation uses a local production build and an isolated synthetic backend.
It covers desktop and phone presentation and interactions; it does not verify
live operational mutations or constitute a deployed Render release. All 172
frontend tests, lint and the production build pass after combining the UI
changes with partner integrations. Browser checks cover 1440, 1024, 760, 390
and 320px layouts, booking detail dialogs, URL filter return navigation,
empty/error/retry states, customer selection, and both booking types' initial
forms and time dialogs. No live quote, checkout or booking submission is
claimed by these checks. See
ADMIN_WORKSPACE.md for the administrator verification scope.

## Remaining operations UI improvements, December 10

- Manual receipt entry searches bookings awaiting payment by customer or full
  reference. A named selector and summary show the schedule, route and full
  quote. Selection survives empty results, errors and retry; the exact receipt
  amount is still entered by the operator. Invalid linked bookings cannot
  submit. Receipt review and allocation cards lead with meaningful evidence
  and actions; full IDs and audit records remain available in disclosures.
- Fleet and Customer directories use readable summary cards and explicit
  detail actions. Search, pagination and selected details are URL-backed.
  Customer booking history carries an allowlisted directory return URL.
- Phones show a daily booking agenda with a day selector, Previous/Next day,
  schedule, route and booking drill-down. The selected day survives reload.
  Desktop keeps the existing month grid. Both views show the current page's
  records and retain the additional-page warning and Manila date boundaries.
- Notifications have descriptive destinations, category/read filters,
  distinguishable unread messages and an explicit whole-inbox confirmation.
  Cursor history survives reload and supports Previous. Read confirmations
  appear inline so they cannot cover pagination or other actions. Focus moves
  to the updated message, or to the inbox if the read filter removes it.
- Operational details and command dialogs use the shared Dialog with fixed
  header/actions, scrolling content, native focus containment, Escape and focus
  restoration. Busy commands block dismissal. Review rejection and handover
  keep native required-field validation through stable form IDs.
- An uncertain accounting request retains its original command when the
  operator closes the dialog. The page offers Retry same action and blocks
  new commands until recovery. A retry submits the original values, using the
  existing backend duplicate protection; it never implies a successful payment
  from an interrupted response.

All changes are in the frontend. Permissions, API commands, payment amount
validation, review claims, booking policy and dispatch eligibility remain
server-controlled. No migration or Driver-repository change is required.

Verification: all 203 frontend tests, lint with zero warnings and the production
build pass. Production-browser layout checks cover 11 operational views at
1440, 1024, 760, 390 and 320px, including fixed dialog actions and overflow.
Thirteen interaction groups cover filter/detail reload and return navigation,
empty/error/retry states, exact receipt serialization, native validation,
uncertain command recovery, notification paging/read actions, agenda boundaries
and review rejection. Five additional checks cover default/wide dialog keyboard
containment, busy dismissal, restored focus and review-handover recovery.

These checks use an isolated synthetic backend and a local production frontend.
No hosted receipt, booking, review, allocation or refund was mutated. This is
not verification of a Render deployment or an end-to-end payment-provider flow.

Review screenshots (synthetic records):

- [Fleet on desktop](testing/screenshots/operations-fleet-desktop.png)
- [Manual receipt review on desktop](testing/screenshots/operations-receipt-review-desktop.png)
- [Notifications on desktop](testing/screenshots/operations-notifications-desktop.png)
- [Daily agenda on phone](testing/screenshots/operations-calendar-mobile.png)
- [Receipt editor on phone](testing/screenshots/operations-receipt-editor-mobile.png)
- [Customer directory on phone](testing/screenshots/operations-customers-mobile.png)
