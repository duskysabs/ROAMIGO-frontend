# Payment deadline policy opt-in

Administration reuses Button, Input and Alert from the shared UI, and Modal, PageHeading and Panel from StaffUI. No new shared component is introduced.

The policy form includes an explicit automatic-cancellation checkbox, initially off for absent or legacy values. Active/history tables show the setting. Activation confirmation explains the effect on new online bookings and preserves existing deadlines and cancellation snapshots. The Admin proxy validates a boolean, the current version and explicit confirmation; non-Admin callers cannot forward the command.

This UI requires backend #98 and migration 202611300009_payment_deadline_worker. The backend execution flag remains off by default and a hosted schedule is not deployed. Face-to-face bookings and uncertain payments stay in review. Existing policy versions are immutable and require a new activation to change the setting.

Verified November 30, 2026: seven Admin proxy tests, lint and production build passed. Live browser verification of the new checkbox/confirmation is pending. This change does not claim production or capstone acceptance.
