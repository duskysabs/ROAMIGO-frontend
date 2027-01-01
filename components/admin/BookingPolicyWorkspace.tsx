"use client";
import WorkspaceSkeleton from "@/components/staff/WorkspaceSkeleton";

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Alert, Button, FormField, Input } from "@/components/ui";
import { Badge, PageHeading, Panel } from "@/components/staff/StaffUI";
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

  const dirty = policy !== null && days !== String(policy.minimumAdvanceDays);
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

  const readableDate = (value: string) => new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Manila" }).format(new Date(value + "T00:00:00+08:00"));
  const updatedAt = policy ? new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Manila" }).format(new Date(policy.updatedAt)) : "";
  const notice = (value: number) => `Customers must book at least ${value} calendar ${value === 1 ? "day" : "days"} before departure.`;
  if (loading) return <div className="payment-policy-workspace"><PageHeading title="Booking Notice Policy" description="Set how far in advance customers must book online. Dates use Philippine time (UTC+8)." /><WorkspaceSkeleton variant="policy" fieldCount={1} label="Loading policy settings" /></div>;
  return <div className="payment-policy-workspace booking-notice-workspace">
    <PageHeading title="Booking Notice Policy" description="Set how far in advance customers must book online. Dates use Philippine time (UTC+8)." />
    <p className="payment-policy-notice">Changes apply to new quotes and unsubmitted online requests. Existing bookings, staff-created bookings and payment deadlines stay unchanged.</p>
    {error && <Alert variant={locked ? "danger" : "warning"}><p>{error}</p>{locked && <Button className="mt-3" variant="outline" size="sm" disabled={loading || busy} onClick={() => { setMessage(""); void refresh(); }}>{loading ? "Loading..." : "Retry"}</Button>}</Alert>}
    {message && <Alert variant="success">{message}</Alert>}
    <div className="payment-policy-layout">
      <Panel title="Edit Booking Notice" subtitle="Choose the minimum notice for online bookings.">
        <form onSubmit={save} noValidate className="payment-policy-editor"><fieldset disabled={loading || busy || locked || !policy}>
          <div className="payment-policy-field-group"><h3>Booking Lead Time</h3><p>The notice is measured in Philippine calendar days.</p>
            <div className="payment-policy-fields booking-notice-fields"><FormField htmlFor="minimum-advance-days" label="Minimum Advance Notice (Days)" hint="Enter a whole number from 1 to 3,650. One calendar day means the next date, rather than 24 hours."><Input id="minimum-advance-days" type="number" min={1} max={3650} step="1" required value={days} aria-describedby="minimum-advance-days-message advance-policy-preview" onChange={event => { setDays(event.target.value); setMessage(""); if (!locked) setError(""); }} /></FormField></div>
          </div>
          <div className="payment-policy-actions"><Button type="submit" disabled={!validDays || !dirty}>{busy ? "Saving..." : "Save Changes"}</Button><Button type="button" variant="outline" disabled={!dirty} onClick={() => { if (policy) setDays(String(policy.minimumAdvanceDays)); setMessage(""); setError(""); }}>Cancel</Button></div>
        </fieldset></form>
      </Panel>
      <aside className="payment-policy-sidebar" aria-label="Booking notice summary and preview">
        <Panel title="Current Policy" action={!loading && !locked && policy ? <Badge status="Active" /> : undefined}><div className="payment-policy-active">
          {locked || !policy ? <p>The current policy could not be verified. Retry before making changes.</p> : <><p className="payment-policy-deadline">{notice(policy.minimumAdvanceDays)}</p><div><p className="booking-notice-date-label">Earliest Departure</p><p className="booking-notice-date">{readableDate(policy.earliestDepartureDate)}</p></div><p className="payment-policy-activation-date">Last updated {updatedAt} (Philippine time).</p></>}
        </div></Panel>
        <section className="payment-policy-preview" aria-labelledby="advance-preview-heading"><h3 id="advance-preview-heading">Policy Preview</h3><div id="advance-policy-preview" role="status" aria-live="polite" aria-atomic="true">
          {locked || !policy ? <p>Retry loading the current policy to view a verified preview.</p> : preview ? <><p className="payment-policy-deadline">{notice(Number(days))}</p><div><p className="booking-notice-date-label">Proposed Earliest Departure</p><p className="booking-notice-date">{readableDate(preview)}</p></div></> : <p>Enter a whole number from 1 to 3,650 to preview the earliest departure.</p>}
        </div><p className="payment-policy-preview-note">Applies to customer online Custom Trip and Tour Package requests.</p></section>
      </aside>
    </div>
  </div>;
}
