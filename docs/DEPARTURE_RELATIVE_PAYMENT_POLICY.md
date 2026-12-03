# Departure-relative payment policy

Administration adds a deadline-time selector to the existing policy form. Same time as each trip departure stores a null cutoff; fixed Manila cutoff retains the existing integer value. The form suggests three days and Staff review for new configuration. Active and history tables display both timing modes accurately, and the existing confirmation modal explains the effect on future submissions.

A request submitted after its cutoff enters payment deadline review. Staff and Customer screens distinguish this from outsourced transport review. No extension or grace is implied: Staff can discuss a new eligible schedule or decline, and Customer can withdraw. Payment and allocation stay blocked. Existing booking deadlines remain unchanged and automatic cancellation stays disabled.

Reuses Button, Input, Alert, Card, Modal, PageHeading and Panel. No shared component API or new global component was needed. The feature-only Customer offer component accepts an optional paymentReview label. The review tab is now named Booking reviews because it includes both reasons.

Requires the paired backend issue #119 and migration 202612030002_departure_relative_payment_policy. Deploy the backend contract first. Do not activate the policy until both applications have been rehearsed together. This change is separate from minimum advance booking days and the draft automatic cancellation checkbox.

Verification: 18 focused policy/consent/claims tests, lint and production build passed. No browser rehearsal, hosted migration or policy activation has been performed for this change.