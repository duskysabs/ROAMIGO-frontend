# Customer unpaid cancellation

The owned booking page offers cancellation for awaiting-payment bookings without paid evidence. The same-origin Customer proxy forwards only a trimmed 3-500 character reason and the server token. The backend remains authoritative for ownership, checkout, received-payment and assignment conflicts.

The UI reuses Card, Button, Alert and Textarea. A reason and explicit confirmation are required. Keep booking dismisses the form. Uncertain results preserve the command for retry. Paid cancellation and refunds remain separate workflows.

Verification on December 1, 2026: user-run 3 proxy tests, lint and production build passed. Browser verification created a synthetic unpaid package request, checked confirmation gating and Keep booking, cancelled it, reloaded to confirm persistence, and verified the Cancelled item in My Bookings. No funds, assignment or refund were recorded. Network-loss recovery and active checkout conflicts were not exercised live.
