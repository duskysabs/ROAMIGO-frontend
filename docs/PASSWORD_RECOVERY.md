# Password recovery

The login form links to `/auth/forgot-password`. Request, confirm-link, password-entry, success, invalid/expired and recoverable error states reuse existing Alert, Button, Card, FormField, Input and PasswordInput components. No shared UI API or global design tokens are changed. Password confirmation is checked locally, and the existing signup password length policy is checked again by the proxy and backend.

## Required setup

Deploy the corresponding BE recovery endpoints and follow `documentation/PASSWORD_RECOVERY.md` there. Set backend `AUTH_RECOVERY_REDIRECT_URL` to the exact FE `/auth/reset-password` URL and add it to Supabase's redirect allow list. Both the default Supabase ConfirmationURL email and the provided custom template are supported. The optional custom template links to `{{ .RedirectTo }}#token_hash={{ .TokenHash }}&amp;type=recovery` and avoids consuming the email hash until Continue is selected. Do not paste live recovery credentials into this document or commit them.

Configure FE `APP_ORIGIN` to its actual canonical public origin behind a reverse proxy; keep `BACKEND_API_URL` server-only. Production must use HTTPS. No frontend Supabase key or browser SDK is needed. Email template and SMTP settings must be configured in Supabase by an authorized project administrator, not by editing customer records.

## Behavior and boundaries

The browser reads the recovery fragment once and removes fragment/query values from history. It first clears any previous browser recovery ticket and then waits for an explicit Continue action to POST the credential for verification. Custom links supply a token hash. Default Supabase links have already been verified by Supabase and supply access/refresh tokens in the fragment. These are kept only in component memory until verification and never establish a normal application login. The backend verifies their signature, current provider identity, signed recent `recovery` or `otp` authentication and matching refreshed session before issuing an opaque ticket. Supabase's implicit email verification uses `otp`, including password recovery, rather than signing the URL's recovery type. An `otp` session also requires a provider-confirmed email. A URL type flag alone grants nothing, and ordinary password-login JWTs remain rejected. The default route consequently trusts recent verified OTP authentication for that account, not a cryptographically distinct recovery-only purpose.

`instrumentation-client.ts` relays fragments marked `type=recovery` from other frontend paths to `/auth/reset-password` before hydration. This covers Supabase's fallback to Site URL when a callback is not allow-listed. It does not redirect ordinary login/signup fragments. The same startup hook removes only the two known Grammarly body attributes from the reported hydration mismatch; genuine application markup warnings remain enabled.

Default redirect parsing accepts Supabase's empty `sb` marker alongside the access/refresh pair and standard expiry metadata. The marker is discarded, not sent to the backend or trusted as reset authority. Non-empty or duplicate markers, unknown fields, mixed credentials and non-recovery types remain rejected. Invalid links show one actionable alert, not separate generic and specific error boxes. Regression cases for the provider marker and single-alert state are authored but not run. Provider format reference: [Supabase redirect construction](https://github.com/supabase/auth/blob/master/internal/tokens/service.go).

Development-only failure text includes a fixed `Recovery check` code to distinguish parser, cookie, HTTP and backend-verification failures. It never includes token values, arbitrary parameter names, email addresses or raw provider errors. The proxy forwards only explicitly allow-listed backend failure codes. A missing running backend route has a restart message rather than being reported as an expired email. These diagnostics are hidden in production. Source for the provider's implicit OTP method: [Supabase email verification](https://github.com/supabase/auth/blob/master/internal/api/verify.go).

Application GET requests do not exchange credentials. The default Supabase verification URL can itself be consumed by an email scanner, so the custom template remains recommended. A verified opaque ticket is stored only in a separate HTTP-only, SameSite=Strict, production-Secure cookie scoped to `/api/auth/password-recovery`. Refreshing after verification can reuse this short-lived cookie. Refreshing before verification requires reopening the email link, because credentials are deliberately not stored. Expired or already-consumed default emails require a new email.

The FE POST proxy requires its canonical Origin, rejects injected or mixed credential fields, bounds streamed JSON to 4 KiB (16 KiB for verification), and never accepts browser-supplied tickets, user IDs, callback URLs or ordinary login tokens as reset authority. All responses use no-store and no-referrer headers. `/status` returns only cookie presence, not the credential or a guarantee it is still valid. New/invalid email links cannot silently reuse a different account's earlier recovery cookie.

Requests show the same confirmation regardless of account existence or account-specific provider delivery errors. This does not guarantee an email was sent. Resend requests enforce a local one-minute wait in addition to backend/provider limits. A network-uncertain password update tells the user to try logging in with the new password before requesting another link. Successful update clears recovery and normal login cookies, then presents Log in. Account roles, inactive-account restrictions and booking data are not changed.

The backend's current bounded ticket store and rate budget are in-process. Deploy a single backend instance for this flow. Restart/expiry requires a new link. A shared atomic store, per-user locks and distributed rate limit are required before multi-instance deployment. See the backend documentation for provider sign-out limitations and operational details. Do not log recovery request bodies, cookies, email hashes or passwords, including at the proxy/monitoring layer.

## Verification

Authored tests, not run:

```bash
node --test tests/password-recovery.test.mjs tests/auth-integration.test.mjs
npm run lint
npx tsc --noEmit
npm run build
```

No test sends real email or updates an account. Manual checks, not run: missing/unknown email confirmation, authorized live delivery, opening an email without consuming it, explicit verification, expired/reused link, cookie-only refresh after verification, mismatched passwords, invalid password length, concurrent resets, logged-in account switching, failed/uncertain network responses, mobile layout, keyboard navigation, screen-reader announcements and successful login with the new password. Real email/password checks require explicit permission and a controlled account.

For the default-email compatibility fix, restart both development servers, request a fresh email, open it once, select Continue, then set a new password. It must work whether Supabase first redirects to the reset page or to the frontend Site URL. Do not reuse the earlier links while checking the fix. Automated regression cases cover both fragment formats, homepage relay, targeted extension cleanup, strict proxy inputs and explicit verification; these additions are not run.
