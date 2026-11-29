# Staff face-to-face booking

The live entry is /staff/bookings/new. Staff booking list buttons now open this
route rather than the sample-only CreateBooking modal. The surrounding Booking
dashboard/list still contains preview records; this change does not connect
that ledger or claim complete Staff operational integration.

Active non-driver Staff/Admin operators search existing active Customers by
name or phone, choose the service and record an operator reason. At most 20
minimal identifying records are returned after a search of at least three
characters. Customer and Driver sessions cannot use the protected proxy or
backend operator routes. Search is not an Auth account provisioning workflow.

Custom Trip reuses TripDetailsStep, TripRouteStep, TripReviewStep and
TripQuoteSummary. Tour Package reuses BookingWizard and its fixed package route.
Vehicle categories and active packages come from the backend catalog. An
optional typed operator context selects the Staff quote/submit endpoints;
customer forms retain their existing endpoints and defaults. Operator drafts
never enter the customer login-draft storage.

The operator reviews the Customer, route, schedule and server price before an
explicit confirmation enables submission. Quote ownership, channel, operator
identity and audit are backend-owned. No client can choose a sales channel or
grant itself permissions. A submitted booking does not record payment or
reserve/assign a pair. The success state shows its reference and links to live
Accounting payment review. Staff copy that reference into the receipt form.

On an uncertain response, retain the same quote and idempotency key and retry
before starting another booking. Package editing is blocked during uncertain
submission. An expired operator session stays on the request for sign-in in
another tab. Provider unavailability, empty catalogs and Customer search errors
do not create a fake booking.

This is the first operational release slice, not full capstone acceptance.
Pre-confirmation outsourcing opt-in, live Staff booking ledger, online checkout,
payment deadlines, Driver PWA, turnaround, paid aftercare and RFR acceptance
remain separate work.

## Verification

Authored coverage includes bounded Customer lookup, Driver denial, HTTP query
validation, proxy authorization, origin checks, operation/field allowlists and
server-token forwarding. The user reported all 3 focused proxy tests passing, clean lint and a successful production build including TypeScript. Live browser rehearsal on November 29, 2026 verified both service submissions, required confirmation, and Accounting handoff. A backend-response loss during Tour Package submission showed the uncertain state; retry recovered the same booking with an identical command and exactly one database record. Custom Trip response-loss recovery was not separately exercised. No automated checks were rerun during the browser rehearsal.
