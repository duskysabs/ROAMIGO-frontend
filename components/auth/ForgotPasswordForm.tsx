"use client";

import { type FormEvent, useRef, useState } from "react";
import { Alert, Button, FormField, Input } from "@/components/ui";
import { recoveryRequest, recoveryRequestMessage } from "@/lib/auth/password-recovery";

export default function ForgotPasswordForm() {
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [retryAt, setRetryAt] = useState(0);
  const inFlight = useRef(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current) return;
    if (Date.now() < retryAt) { setError("Wait one minute before requesting another email."); return; }
    const email = String(new FormData(event.currentTarget).get("email") ?? "").trim();
    inFlight.current = true; setBusy(true); setError("");
    try {
      const result = await recoveryRequest("request", { email });
      if (result.ok) { setSent(true); setRetryAt(Date.now() + 60_000); }
      else { setError(result.message); if (result.status === 429) setRetryAt(Date.now() + 60_000); }
    } catch { setRetryAt(Date.now() + 60_000); setError("We could not confirm the email request. Please wait a minute and try again."); }
    finally { inFlight.current = false; setBusy(false); }
  }
  return <form className="space-y-5" onSubmit={submit}>
    <FormField htmlFor="recovery-email" label="Email Address">
      <Input id="recovery-email" name="email" type="email" inputMode="email" autoComplete="email" required maxLength={254} disabled={busy} placeholder="you@example.com" />
    </FormField>
    {sent && <Alert variant="success"><p>{recoveryRequestMessage}</p></Alert>}
    {error && <Alert variant="danger">{error}</Alert>}
    <Button type="submit" size="lg" className="w-full" disabled={busy}>{busy ? "Sending..." : sent ? "Resend Link" : "Send Reset Link"}</Button>
  </form>;
}
