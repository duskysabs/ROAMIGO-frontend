import { recoveryRedirectPath } from "./lib/auth/password-recovery";

// Supabase can fall back to Site URL when the requested callback is not allow-listed.
// Preserve credentials only in the fragment, never a query string or browser storage.
const recoveryPath = recoveryRedirectPath(window.location.pathname, window.location.hash);
if (recoveryPath) window.location.replace(recoveryPath);

// Grammarly can add these body attributes before hydration. Remove only its known
// extension markers, without masking genuine server/client markup mismatches.
document.body?.removeAttribute("data-new-gr-c-s-check-loaded");
document.body?.removeAttribute("data-gr-ext-installed");
