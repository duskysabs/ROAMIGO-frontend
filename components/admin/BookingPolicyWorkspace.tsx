"use client";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Alert, Button, Input } from "@/components/ui";
import { PageHeading, Panel } from "@/components/staff/StaffUI";
import { parseAdvancePolicy, type BookingAdvancePolicy } from "@/lib/bookings/advance-policy";

export default function BookingPolicyWorkspace() {
  const [policy, setPolicy] = useState<BookingAdvancePolicy | null>(null);
  const [days, setDays] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [locked, setLocked] = useState(false);
  const saving = useRef(false);
  const load = useCallback(() => {
    return fetch("/api/admin/booking-policy", { cache: "no-store", signal: AbortSignal.timeout(20000) }).then(async response => {
      const body = await response.json();
      const current = parseAdvancePolicy(body);
      if (!response.ok || !current) throw new Error(typeof body?.message === "string" ? body.message : "Unable to load booking notice settings. Retry to continue.");
      setPolicy(current); setDays(String(current.minimumAdvanceDays)); setLocked(false); setError("");
      return true;
    }).catch((failure: unknown) => {
      setLocked(true); setError(failure instanceof Error ? failure.message : "Unable to load booking notice settings.");
      return false;
    }).finally(() => { setLoading(false); });
  }, []);
  const refresh = useCallback(() => {
    setLoading(true); setError("");
    return load();
  }, [load]);
  useEffect(() => { void load(); }, [load]);

  const validDays = /^\d+$/.test(days) && Number.isInteger(Number(days)) && Number(days) >= 1 && Number(days) <= 3650;
  let preview = "";
  if (policy && validDays) {
    const date = new Date(policy.serverDate + "T00:00:00Z");
    date.setUTCDate(date.getUTCDate() + Number(days));
    preview = date.toISOString().slice(0, 10);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving.current || loading || locked || !policy) return;
    setMessage(""); setError("");
    if (!validDays) { setError("Enter a whole number from 1 to 3,650."); return; }
    saving.current = true; setBusy(true);
    try {
      const response = await fetch("/api/admin/booking-policy", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ operation: "update", values: { minimumAdvanceDays: Number(days), expectedVersion: policy.version } }),
        signal: AbortSignal.timeout(25000),
      });
      const body = await response.json();
      if (response.status === 409) {
        const loaded = await refresh();
        if (loaded) setError("Another administrator changed this policy. The current value has been reloaded. Review it before saving again.");
        return;
      }
      if (!response.ok) throw new Error(typeof body?.message === "string" ? body.message : "The change could not be saved.");
      const saved = parseAdvancePolicy(body);
      if (!saved || saved.version <= policy.version || saved.minimumAdvanceDays !== Number(days)) throw new Error("The save could not be verified. Reload before retrying.");
      setPolicy(saved); setDays(String(saved.minimumAdvanceDays));
      setMessage("Booking notice policy saved. Existing bookings and staff-created bookings are unchanged.");
    } catch (failure) {
      setLocked(true);
      setError((failure instanceof Error ? failure.message : "The change could not be saved.") + " Your entered value is kept. Reload the current policy before retrying.");
    } finally { saving.current = false; setBusy(false); }
  }

  return <>
    <PageHeading title="Booking Notice Policy" description="Set advance notice for customer online Custom Trip and Tour Package bookings. All dates use Asia/Manila." action={<Button variant="outline" disabled={loading || busy} onClick={() => { setMessage(""); void refresh(); }}>Reload policy</Button>} />
    {error && <Alert variant="danger">{error}</Alert>}
    {message && <Alert variant="success">{message}</Alert>}
    <div className="admin-policy-layout"><Panel title="Update booking notice" subtitle="Choose how far ahead customers must book online.">
      <form onSubmit={save} noValidate className="staff-form-pad space-y-4">
        {loading && <p role="status">Loading booking notice settings...</p>}
        <label htmlFor="minimum-advance-days" className="block max-w-sm">Minimum Advance Booking Days
          <Input id="minimum-advance-days" type="number" min={1} max={3650} step="1" required value={days} disabled={loading || busy || !policy} aria-describedby="advance-policy-preview" onChange={event => { setDays(event.target.value); setMessage(""); }} />
        </label>
        <div id="advance-policy-preview" role="status" className="admin-policy-preview"><strong>Earliest departure preview</strong>{preview ? <>{new Date(preview + "T00:00:00Z").toLocaleDateString("en-PH", { dateStyle: "long", timeZone: "UTC" })}<p className="text-sm text-muted-foreground">Based on the server date {policy!.serverDate}, Asia/Manila.</p></> : "Enter a whole number from 1 to 3,650 to preview the earliest departure."}</div>
        <p className="admin-policy-note">This calendar-day rule applies to new quotes and unsubmitted online requests. Existing bookings, staff-created face-to-face bookings and payment deadlines are unchanged.</p>
        <Button type="submit" disabled={loading || busy || locked || !policy || !validDays || Number(days) === policy.minimumAdvanceDays}>{busy ? "Saving..." : "Save policy"}</Button>
      </form>
    </Panel><aside className="admin-policy-summary" aria-label="Current booking notice policy"><h2>Current policy</h2>{policy ? <dl><div><dt>Minimum advance notice</dt><dd className="admin-policy-value">{policy.minimumAdvanceDays}<span>calendar days</span></dd></div><div><dt>Earliest eligible departure</dt><dd>{new Date(policy.earliestDepartureDate + "T00:00:00Z").toLocaleDateString("en-PH", { dateStyle: "long", timeZone: "UTC" })}</dd></div><div><dt>Last updated · Asia/Manila</dt><dd>{new Date(policy.updatedAt).toLocaleString("en-PH", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Manila" })}</dd></div><div><dt>Policy version</dt><dd>{policy.version}</dd></div></dl> : <p className="text-muted-foreground">{loading ? "Loading current policy…" : "Reload to view the current policy."}</p>}</aside></div>
  </>;
}
