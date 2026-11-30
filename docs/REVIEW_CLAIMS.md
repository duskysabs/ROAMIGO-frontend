# Booking Review handlers

Related: backend #86 and frontend #29, under backend #18.

The queue shows the current handler or Unclaimed. Review details reuse the existing
Staff Panel, Modal and Button components. Handle review claims the task; only its
current handler can save an offer or reject it. Release requires a reason. Admin
can release another handler or take over with a reason. Other operators retain
read access. Conflicts and uncertain results require a reload. Customer decisions
remain available and clear a held claim when resolving the review.

No globally shared component was added or extended. No automatic claim timeout is
assumed. This feature coordinates Staff work only and does not reserve resources,
record payment or confirm bookings. Deploy with the paired claim migration and
backend enforcement.

Authored checks: tests/review-claims.test.mjs and updated consent-parser regression.
Tests, lint, build, migration rehearsal and new claim-control browser checks are
not run for this slice. Prior versioned-consent evidence is a separate result.
