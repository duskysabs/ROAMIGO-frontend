# PayMongo sandbox checkout

Pair this UI with backend PR #67. The feature is off by default. Set the
server-only PAYMONGO_TEST_UI_ENABLED=true only after the test backend and webhook
are configured. No secret or public API key belongs in browser code.

The owning Customer's online booking in AWAITING_PAYMENT shows a test-checkout
card when the feature is enabled and no paid/confirmed/refunded payment exists.
Unknown legacy and face-to-face origins do not show this action. The backend
enforces eligibility, the exact PHP quote and checkout reuse independently.

The same-origin proxy accepts no price, currency, actor or redirect overrides. It
forwards the server session token and accepts only an HTTPS checkout.paymongo.com
URL. The Customer enters test payment details on PayMongo's hosted page. An
uncertain checkout response requires a reload; a pending stored session can be
continued without creating another payable session. Ambiguous backend creation
requires support instead of blindly creating a replacement.

Configure both backend return URLs to the frontend path
/payments/paymongo/return. The backend appends the bookingId. This return page
reads the owned booking and displays its recorded status. A return query or
success redirect never confirms payment. Payment confirmation comes only through
the signed test webhook and independent provider verification.

Reuse shared Card, Alert and Button controls and existing booking typography. No
globally shared component was added or extended.

Verification on November 30, 2026: all 42 frontend tests, lint and production build passed. The live sandbox browser rehearsal completed hosted card checkout for a synthetic PHP 1,200.00 booking. The signed webhook recorded payment and allocation; return and booking pages displayed the server state. Database checks proved one payment and assignment, with no duplicates after signed-event replay. The temporary webhook was disabled and its webhook-only tunnel stopped. Hosted setup, deployment and live payments remain pending.
