# Outsourced transport review

The Staff review form reuses the existing Staff Panel, Button, fields and layout.
Customer review reuses shared Card, Alert and Button components and existing
booking price formatting. No globally shared component was added or extended.

Staff enter Customer-facing terms alongside the resource details. Each save sends
the version from the detail read. A conflict blocks another save until Reload
review loads the latest terms. Staff can expand recorded offer snapshots in the
history panel; this pending-review view does not search resolved history.

At /my-bookings/[bookingId], an owning Customer in BOOKING_REVIEW sees the safe
provider, vehicle, Driver, quote and terms. A checkbox acknowledges the displayed
information and cancellation consequence. Approval or decline sends the displayed
offer version; withdrawal is available before any offer exists. Conflicts require
a fresh read. Uncertain responses allow only retrying the same decision.

Deploy with the backend versioned-consent contract and its migration. Old request
bodies are incompatible. Cost and operational history remain Staff-only. Approval
does not confirm payment, assignment or the trip.

November 30 verification: all six tests in tests/review-consent.test.mjs passed,
including actor-name preservation across server/client parsing. Lint and the
production build passed. Live browser checks passed for stale Staff edits, stale
Customer consent and fresh acknowledgement, approval, decline, withdrawal,
expandable history and retrying a lost response after backend commit. Stored local
records had one decision/transition and no payment/assignment per resolved case.
The complete backend record is documentation/testing/review-consent-rehearsal.md
in the paired backend change. Hosted migrations and deployment remain pending.
No showcase or component inventory changes are needed for screen-only composition.
