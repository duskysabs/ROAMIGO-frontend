# PayMongo sandbox checkout

Pair this UI with backend draft PR #67. The feature is off by default. Set the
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

Authored checks: tests/paymongo-access.test.mjs. Tests, lint, build, live checkout
and signed provider webhook verification are not run for these UI additions.
The local backend configuration currently has no PayMongo test key/signing secret.
Hosted setup and migrations remain pending.
