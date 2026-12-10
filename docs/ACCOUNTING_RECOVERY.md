# Accounting action recovery and online payment support

## Recovering an interrupted action

OperationsShell supplies AccountingRecoveryProvider with the server-verified
operator ID. Receipt recording, approval/rejection, allocation retry and online
payment support share one recovery record per operator in sessionStorage. The
exact command is saved and read back before the first network write. Recovery
details contain the command's ID, receipt evidence or reason; no access token,
provider credential or card data is stored.

A refresh during submission or after an uncertain result retains the original
request. Other financial commands stay blocked until an explicit Retry saved
action receives the expected successful backend result. Navigation across
Booking and Accounting preserves the pending request. Nothing is replayed on
mount. The banner exposes the saved evidence and links to the relevant records.

Successful verification clears the record and refreshes affected booking/queue
reads. A definitive rejection of a new command permits correcting it. A later
4xx response while recovering an earlier uncertain request does not prove that
the first request was rolled back, so the record remains. Unknown/malformed 2xx
responses also retain recovery. Existing backend idempotency provides duplicate
protection; the browser journal does not replace it.

The record is scoped to the signed-in operator and browser tab. Another account
does not load it. Financial writes send X-Recovery-Actor so the same-origin proxy
can reject a stale tab whose server session changed to another operator. This
header cannot grant authorization; the authenticated role and backend checks
remain authoritative. Storage failure or an unreadable record blocks sending.
The journal survives refresh and same-tab sign-out/sign-in, but closing the tab
or clearing site storage can discard it. Server audit/provider investigation is
still necessary if browser evidence is lost.

## Online payment support

Open an ONLINE booking's details from Bookings, Calendar or payment records.
The Online payment support panel provides:

- Reconcile online payment: confirm a support reason and provider verification.
  The existing backend retrieves its recorded PayMongo test checkout, validates
  exact payment and records settlement. A valid booking may allocate/dispatch;
  success alone does not promise assignment. Read current booking and allocation
  records afterward.
- Expire unpaid checkout: available while awaiting payment, with a reason and
  confirmation. The backend checks funds, processing state, assignments and
  recorded session, then independently verifies provider expiry. Success requires
  expired=true and bookingCancelled=false. It does not cancel or refund a booking.

Both use POST /api/accounting/online-payments. The proxy accepts only the known
reconcile/expire operation, booking UUID, reason and confirmation, forwarding to
the corresponding existing staff/bookings/:id/payments/paymongo command. Session
IDs, amounts, credentials and status overrides are rejected. Anonymous, Customer
and Driver requests are denied; active operator eligibility is checked again by
the backend. Unknown sessions remain provider investigations. No live-provider
capability, cancellation policy or deadline override is introduced.

The panel composes existing Panel, Button, Alert, Dialog, FormField and Textarea.
No global design tokens or shared UI APIs change.

## Verification

The frontend suite passes all 209 tests. The backend notification fix passes
635 unit tests and 163 database-free HTTP tests, with its PostgreSQL integration
job passing on GitHub. Frontend browser verification covers 10 recovery/support
interaction groups and eight additional viewport, storage, account and nested-dialog checks.

Tests cover allowed proxy paths and fields, role/origin denial, changed-account
replay rejection, exact recovery serialization, corrupt storage, storage refusal
and strict provider-result validation. Browser checks use a local production
frontend and synthetic backend: committed-but-lost responses, refresh while in
flight, account isolation, cross-workspace retry, unavailable storage, required
reason/confirmation, expiry/reconciliation results and recovery rejected after
an uncertain request. They do not constitute a new live PayMongo verification.

Screenshots use synthetic records:

- [Recovered expiry on phone](testing/screenshots/payment-support-mobile.png)
- [Saved expiry recovery on phone](testing/screenshots/payment-recovery-mobile.png)
- [Reconciled booking on desktop](testing/screenshots/payment-support-desktop.png)
- [Nested payment support on phone](testing/screenshots/payment-support-dialog-mobile.png)
