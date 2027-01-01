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

Verification passed as detailed below. To repeat the focused frontend checks:

```bash
node --test tests/admin-access.test.mjs tests/auth-integration.test.mjs
npm run lint
npm run build
```

These check proxy role/origin/field/confirmation restrictions and compilation.
Backend generation, migration and concurrency evidence is recorded below. No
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

## Settings layout update

The page uses the available content width with a two-column desktop layout: the editor is on the left, and the active-policy summary and live proposal preview are on the right. The columns stack below 1,100px; history follows both columns. The editor groups Payment deadline and After-cutoff handling, then shows a live proposal preview. Fixed cutoff time appears only for fixed timing; grace minutes appear only for GRACE handling. Hidden values are retained while editing but excluded from the reviewed command: departure-relative timing sends a null cutoff, and non-GRACE handling sends zero grace minutes. Required fields and existing bounds apply before review.

Review changes and Cancel occupy a separate action footer. Cancel restores the active settings locally. The centered review dialog retains explicit Confirm activation and the expected active policy ID. Dismissal is disabled while saving. Failed or uncertain requests lock further activation until the current policy reloads successfully. The active summary does not show stale settings as verified after an error.

Policy history starts collapsed, retains the existing 100-record API limit and states its timezone. The operational notice identifies manual overdue handling and disabled automatic cancellation/reminders without implying those functions are available. PageHeading, Panel, Badge, Modal, FormField, Input, Alert and Button are reused without new shared APIs or backend changes.

Desktop browser checks completed: two-column layout with form left and summaries right, history below, live preview updating independently from the active summary and Cancel restoring it, active-policy summary, fixed-time field visibility, grace field visibility, Cancel restoring active values and hiding conditional fields, live preview, review dialog and Back to editing. No activation was submitted and no stored policy changed. Mobile and failure-state browser checks: not run. Focused draft/summary regression cases are saved in `tests/payment-policy-form.test.mjs`. Tests, lint, type checks and production build: not run. Verification commands are deferred until requested.

The payment-policy spacing uses aligned desktop card headers, consistent 24px content padding, matching input/select heights, and explicit gaps between labels, controls and hints. The after-cutoff selector fills its row when no grace field is shown. Mobile uses 16px padding and input text. Desktop spacing was visually reviewed; automated checks remain deferred.
