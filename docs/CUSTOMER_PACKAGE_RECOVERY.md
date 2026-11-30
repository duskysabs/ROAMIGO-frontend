# Customer package review and recovery

Issues #39 and #40. BookingWizard now treats Customer network failures, 5xx responses, malformed success and expired authentication as uncertain outcomes. Editing stays disabled and Retry same submission retains the original quote and idempotency key. Session recovery asks the Customer to log in in another tab rather than navigating away from the command. My Bookings opens separately. Recovery is kept in the mounted wizard; refreshing or closing the page is not a supported durable-command recovery mechanism.

The existing review summary includes nonempty Special requests with multiline text preserved. Empty optional notes are omitted. No new shared UI component was introduced. Existing Button, form fields, pickers and stepper remain in use.

Verification: three focused Customer component regressions and three operator proxy regressions passed, along with lint. Chrome verified special requests on review, successful package submission and history navigation. Read-only backend inspection confirmed the reviewed notes persisted. Lost-response recovery is covered by simulated component checks, not a newly injected live-browser fault. Payment and cancellation acceptance remain separate.
