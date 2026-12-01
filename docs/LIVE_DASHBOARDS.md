# Live Booking and Accounting dashboards

The /staff and /accounting dashboard pages fetch authorized backend summaries without caching. Existing PageHeading, Stats, Panel, Badge, Empty, Alert and Button components are reused. No new globally shared UI component or visual system is introduced.

LiveDashboard is feature composition for these two pages. It renders real totals, bounded recent tables, queue links, operational fleet counts and unpaid follow-up. Refresh dashboard fetches a new server snapshot, shows a busy state and updates the Asia/Manila timestamp. Loading routes announce loading. Errors show an explicit retry path without fabricated zeros or sample records. Unknown or malformed response shapes fail closed.

Backend contract and exact metric definitions: duskysabs/ROAMIGO-backend documentation/api/dashboard-pages.md. Gross collections include refunded historical receipts and are before fees/refunds. Outstanding unpaid quotes cover awaiting-payment bookings without paid evidence. They are not a partial-payment ledger. Operational fleet status is not trip-specific availability. Upcoming trips have future departure times in CONFIRMED or DISPATCHED state.

The recent booking table links review actions only for review requests. Other Staff booking detail routes currently support reviews, so non-review rows do not link to an incompatible detail screen. Registration-expiry sample alerts have been removed from the live dashboard because the backend has no registration-expiry field. Live To Do links use review, assignment and overdue-payment queues instead.

Other Booking and Accounting routes remain separate integration work. Accounting ledger, reports, refunds and notification previews retain their preview notice. The live Accounting dashboard does not process refunds or turn those preview pages into live operations.

## Verification

Authored parser tests: node --test tests/dashboard-records.test.mjs. Lint and build remain user-run checks. Browser verification and executed results must be reported separately.
