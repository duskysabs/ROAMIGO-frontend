# Staff post-trip turnaround

/staff/turnarounds reads the live authorized paginated queue. Shared PageHeading, Panel, Button, Textarea and Alert components preserve the Booking workspace design. Post-trip checks is linked in Staff navigation. No globally shared components were changed.

Driver checks remain in ROAMIGO-driver. Staff and Admin can review reported issues and release READY turnarounds with a bounded reason and confirmation. The server proxy permits only release and resolve-issue operations, verifies the session and origin, and forwards only the server token and reason. Backend authorization, holds, maintenance, designated-pair checks and audit remain authoritative. Driver-linked identities are classified as Drivers by the shared session boundary and cannot use this workspace.

Uncertain results retain the command for retry. Release removes the item from the active queue after reload; it does not alter trip or payment evidence. A denied release never appears successful.

## Verification

User-run parser/command tests (2), lint and build passed. The December 2, 2026 browser rehearsal verified the empty queue, the Driver's completed checklist appearing as READY, reason and confirmation entry, Staff release and removal from both active queues. The live dashboard showed the completed booking. Read-only database inspection confirmed the released hold and both resources AVAILABLE.

Backend PR #111 fixes the hosted transaction budget required for trip start, completion and turnaround release. The separate Driver PWA is tracked in duskysabs/ROAMIGO-driver issue #1.

New proxy tests cover denied roles, foreign origins, unknown operations, injected actor fields and server-only forwarding. They are included in CI. Physical-device checks, hosted deployment and general configurable turnaround policy remain separate release or backend work.

```bash
node --test tests/turnaround-access.test.mjs tests/turnaround-proxy.test.mjs
npm run lint
npm run build
```
