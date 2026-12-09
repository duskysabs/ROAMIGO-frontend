"use client";

import Link from "next/link";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { Alert, Button, FormField } from "@/components/ui";
import { signupPasswordHint, validSignupPassword } from "@/lib/auth/password";
import { type RecoveryCredential, inspectRecoveryFragment, recoveryRequest } from "@/lib/auth/password-recovery";
import PasswordInput from "./PasswordInput";

type Phase = "loading" | "confirm" | "password" | "invalid" | "done";
export default function ResetPasswordForm() {
  const [phase, setPhase] = useState<Phase>("loading");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [diagnostic, setDiagnostic] = useState("");
  const credential = useRef<RecoveryCredential | null>(null);
  const initialized = useRef(false);
  const inFlight = useRef(false);
  const heading = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Keep the email credential out of history, storage and subsequent referrers.
    if (initialized.current) return;
    initialized.current = true;
    const hadCredentials = Boolean(window.location.hash || window.location.search);
    const inspected = inspectRecoveryFragment(window.location.hash);
    credential.current = inspected.credential;
    const initialDiagnostic = !window.location.hash && window.location.search
      ? new URLSearchParams(window.location.search).has("code") ? "LINK_PKCE_CODE_UNSUPPORTED" : "LINK_QUERY_ONLY"
      : inspected.code;
    const linkParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const initialError = linkParams.has("error") || linkParams.has("error_code")
      ? "The email provider could not verify this link. It may have expired or already been opened. Request a new reset email."
      : hadCredentials && !credential.current ? "This reset link is incomplete or unsupported. Open the newest reset email and use its Reset password link." : "";
    if (window.location.hash || window.location.search) window.history.replaceState(window.history.state, "", window.location.pathname);
    if (hadCredentials) {
      // Do not reuse a previous account's recovery cookie when opening a different email link.
      void recoveryRequest("cancel", {}).then(result => {
        setPhase(result.ok && credential.current ? "confirm" : "invalid");
        setError(result.ok ? initialError : result.message);
        setDiagnostic(result.ok ? initialDiagnostic : `COOKIE_CLEAR_HTTP_${result.status}`);
      }).catch(() => { setPhase("invalid"); setError("Reopen the reset link from your email and try again."); });
      return;
    }
    void fetch("/api/auth/password-recovery/status", { cache: "no-store" }).then(async response => {
      const result: unknown = await response.json();
      setPhase(response.ok && result !== null && typeof result === "object" && "ready" in result && result.ready === true ? "password" : "invalid");
      setDiagnostic(response.ok ? "SESSION_COOKIE_CHECKED" : `SESSION_HTTP_${response.status}`);
    }).catch(() => { setPhase("invalid"); setError("The reset session could not be checked. Please try again shortly."); });
  }, []);
  useEffect(() => { if (phase !== "loading") heading.current?.focus(); }, [phase]);
  async function verify() {
    if (inFlight.current || !credential.current) return;
    inFlight.current = true; setBusy(true); setError("");
    try {
      const result = await recoveryRequest("verify", credential.current);
      setDiagnostic(result.diagnosticCode || `VERIFY_HTTP_${result.status}`);
      if (result.ok) { credential.current = null; setPhase("password"); }
      else { setError(result.message); if (result.restartRequired) { credential.current = null; setPhase("invalid"); } }
    } catch { setError("The link could not be verified. Please try again. If it has already been used, request a new link."); }
    finally { inFlight.current = false; setBusy(false); }
  }
  async function reset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const password = String(fields.get("password") ?? "");
    const confirmation = String(fields.get("passwordConfirmation") ?? "");
    if (!validSignupPassword(password)) { setError(signupPasswordHint); return; }
    if (password !== confirmation) { setError("The passwords do not match."); return; }
    inFlight.current = true; setBusy(true); setError("");
    try {
      const result = await recoveryRequest("reset", { password });
      setDiagnostic(result.diagnosticCode || `RESET_HTTP_${result.status}`);
      if (result.ok) { form.reset(); setPhase("done"); }
      else { setError(result.message); if (result.restartRequired) { form.reset(); setPhase("invalid"); } }
    } catch { setError("The update could not be confirmed. Try logging in with your new password before requesting another reset link."); }
    finally { inFlight.current = false; setBusy(false); }
  }
  return <div ref={heading} tabIndex={-1} className="space-y-5 outline-none">
    {phase === "loading" && <p role="status">Checking reset link...</p>}
    {phase === "confirm" && <><p className="text-base leading-relaxed">Select Continue to verify your reset link. This link can only be used once.</p><Button type="button" size="lg" className="w-full" onClick={verify} disabled={busy}>{busy ? "Verifying link..." : "Continue to reset password"}</Button></>}
    {phase === "password" && <form className="space-y-5" onSubmit={reset}>
      <FormField htmlFor="new-password" label="New password" hint={signupPasswordHint}>
        <PasswordInput id="new-password" name="password" autoComplete="new-password" required maxLength={256} disabled={busy} />
      </FormField>
      <FormField htmlFor="confirm-password" label="Confirm new password">
        <PasswordInput id="confirm-password" name="passwordConfirmation" autoComplete="new-password" required maxLength={256} disabled={busy} />
      </FormField>
      <Button type="submit" size="lg" className="w-full" disabled={busy}>{busy ? "Updating password..." : "Update password"}</Button>
    </form>}
    {phase === "invalid" && <><Alert variant="warning">{error || "This reset session is missing, expired or already used. Request a new link to continue."}</Alert><Button href="/auth/forgot-password" variant="outline" size="lg">Request a new reset link</Button></>}
    {phase === "done" && <><Alert variant="success">Your password has been updated. Log in with your new password.</Alert><Button href="/auth/login" size="lg">Log in</Button></>}
    {error && phase !== "invalid" && <Alert variant="danger">{error}</Alert>}
    {process.env.NODE_ENV !== "production" && diagnostic && (phase === "invalid" || error) && <p className="text-sm text-muted">Recovery check: {diagnostic}</p>}
    {phase === "password" && <Link href="/auth/forgot-password" className="inline-flex min-h-12 items-center font-semibold text-primary hover:underline">Request a new reset link</Link>}
  </div>;
}
