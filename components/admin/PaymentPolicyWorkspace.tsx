"use client";
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Alert, Button, Input } from '@/components/ui';
import Dialog from "@/components/ui/dialog";
import { PageHeading, Panel } from '@/components/staff/StaffUI';
import { parsePolicies, policyTime, validPolicyValues, type PaymentPolicy } from '@/lib/admin/payment-policy';
type Change = { daysBefore: number; cutoffMinute: number | null; lateBookingMode: string; graceMinutes: number; expectedActiveId: string | null };
export default function PaymentPolicyWorkspace() {
  const [rows,setRows] = useState<PaymentPolicy[]>([]);
  const [loading,setLoading] = useState(true);
  const [busy,setBusy] = useState(false);
  const [locked,setLocked] = useState(false);
  const [loaded,setLoaded] = useState(false);
  const [error,setError] = useState('');
  const [message,setMessage] = useState('');
  const [review,setReview] = useState<Change | null>(null);
  const [timing,setTiming] = useState('DEPARTURE');
  const [mode,setMode] = useState('REVIEW');
  const active = rows.find(row => row.isActive);
  const refresh = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const response = await fetch('/api/admin/payment-policy', { cache: 'no-store', signal: AbortSignal.timeout(20000) });
      const parsed = parsePolicies(await response.json());
      if (!response.ok || !parsed) throw new Error('Payment policies could not be verified. Refresh to try again.');
      const current = parsed.find(row => row.isActive);
      setRows(parsed); setLocked(false); setLoaded(true);
      setTiming(current?.cutoffMinute != null ? 'FIXED' : 'DEPARTURE');
      setMode(current?.lateBookingMode ?? 'REVIEW');
    } catch (failure) { setLocked(true); setError(failure instanceof Error ? failure.message : 'Unable to load payment policies.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void refresh(); }, [refresh]);
  function prepare(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || loading || locked || !loaded) return;
    const form = new FormData(event.currentTarget);
    const time = String(form.get('cutoff')).split(':').map(Number);
    const mode = String(form.get('lateMode'));
    const values = { daysBefore: Number(form.get('days')), cutoffMinute: form.get('timing') === 'DEPARTURE' ? null : time[0] * 60 + time[1], lateBookingMode: mode, graceMinutes: mode === 'GRACE' ? Number(form.get('grace')) : 0, expectedActiveId: active?.id ?? null };
    if (!validPolicyValues(values)) { setError('Enter a cutoff time and valid policy settings.'); return; }
    setError(''); setReview(values);
  }
  async function activate() {
    if (!review || busy || locked || loading) return;
    setBusy(true); setError(''); setMessage('');
    try {
      const response = await fetch('/api/admin/payment-policy', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ operation: 'activate', values: review, confirmed: true }), signal: AbortSignal.timeout(25000) });
      if (!response.ok) throw new Error('Activation could not be confirmed. Refresh and review the current policy before retrying.');
      const result = parsePolicies([await response.json()]);
      if (!result || !result[0]?.isActive) throw new Error('Activation result could not be verified. Refresh before retrying.');
      setReview(null); setMessage('Payment policy activated for new bookings. Existing deadlines are unchanged.'); await refresh();
    } catch (failure) { setLocked(true); setReview(null); setError(failure instanceof Error ? failure.message : 'Refresh before retrying activation.'); }
    finally { setBusy(false); }
  }
  function table(items: PaymentPolicy[]) {
    return <div className="admin-table-wrap"><table className="staff-table admin-table"><thead><tr><th scope="col">Payment cutoff</th><th scope="col">After-cutoff bookings</th><th scope="col">Activated (Asia/Manila)</th></tr></thead><tbody>{items.map(row => <tr key={row.id}><td data-label="Payment cutoff">{row.daysBefore} calendar days before departure, {row.cutoffMinute === null ? 'same time as departure' : policyTime(row.cutoffMinute)}</td><td data-label="After-cutoff bookings">{row.lateBookingMode === 'REVIEW' ? 'Staff review, payment blocked' : row.lateBookingMode === 'REJECT' ? 'Reject' : row.graceMinutes + ' minute payment grace period'}</td><td data-label="Activated · Manila">{new Date(row.createdAt).toLocaleString('en-PH',{ timeZone:'Asia/Manila' })}</td></tr>)}</tbody></table>{!items.length && <p className="p-5 text-sm text-muted-foreground">No policy records.</p>}</div>;
  }
  return <><PageHeading title="Payment Policy" description="Configure when new bookings must be fully paid. All cutoffs use Asia/Manila." action={<Button variant="outline" disabled={busy || loading} onClick={refresh}>Refresh</Button>} />
    <Alert>Automatic cancellation and reminder scheduling are disabled in this release. Policy activation does not change existing bookings.</Alert>
    {error && <Alert variant="danger">{error}</Alert>}{message && <div role="status"><Alert variant="success">{message}</Alert></div>}
    <div className="admin-policy-layout">
    <Panel title="Configure a new policy" subtitle="Review the deadline and after-cutoff behavior before activation."><form key={active?.id ?? 'initial'} onSubmit={prepare} className="staff-form-pad admin-editor-form"><fieldset disabled={loading || busy || locked} className="grid gap-4 sm:grid-cols-2">
      <label>Calendar days before departure<Input name="days" type="number" min={0} max={30} step="1" defaultValue={active?.daysBefore ?? 3} required /></label>
      <label>Deadline time<select name="timing" value={timing} onChange={event => setTiming(event.target.value)} className="w-full rounded-xl border p-3"><option value="DEPARTURE">Same time as each trip departure</option><option value="FIXED">Fixed Manila cutoff time</option></select></label>
      {timing === 'FIXED' && <label>Fixed cutoff time (Asia/Manila)<Input name="cutoff" type="time" required defaultValue={active?.cutoffMinute != null ? policyTime(active.cutoffMinute) : ''} /></label>}
      <label className="admin-wide-field">Bookings received after the cutoff<select name="lateMode" value={mode} onChange={event => setMode(event.target.value)} className="w-full rounded-xl border p-3"><option value="REVIEW">Send to Staff review, block payment</option><option value="REJECT">Reject the booking</option><option value="GRACE">Allow a payment grace period</option></select></label>
      {mode === 'GRACE' && <label>Grace period (minutes)<Input name="grace" type="number" min={1} max={10080} step="1" required defaultValue={active?.graceMinutes || ''} /><small>The grace period must finish before departure.</small></label>}
    </fieldset><div className="admin-policy-preview"><strong>Applies to new bookings</strong>Review your settings before activating. Existing payment deadlines stay unchanged.</div><div className="admin-form-actions"><Button type="submit" disabled={loading || busy || locked}>Review activation</Button></div></form></Panel>
    <aside className="admin-policy-summary" aria-label="Current payment policy"><h2>Active policy</h2>{loading ? <p role="status">Loading payment policies…</p> : locked ? <p>Current payment settings could not be verified. Refresh to retry.</p> : active ? <><dl><div><dt>Full payment due</dt><dd className="admin-policy-value">{active.daysBefore}<span>days before departure</span></dd></div><div><dt>Deadline time · Asia/Manila</dt><dd>{active.cutoffMinute === null ? 'Same time as trip departure' : policyTime(active.cutoffMinute)}</dd></div><div><dt>Bookings received after cutoff</dt><dd>{active.lateBookingMode === 'REVIEW' ? 'Staff review · payment blocked' : active.lateBookingMode === 'REJECT' ? 'Booking rejected' : active.graceMinutes + ' minute payment grace period'}</dd></div><div><dt>Activated · Asia/Manila</dt><dd>{new Date(active.createdAt).toLocaleString('en-PH', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Manila' })}</dd></div></dl><p className="admin-policy-note">Activating a new policy replaces these settings for future bookings.</p></> : <p>No active policy. New bookings have no configured payment deadline.</p>}</aside></div>
    <Panel title="Configuration history" subtitle="Previously activated policies. Existing booking deadlines retain their original settings.">{!loading && loaded && !locked && table(rows.filter(row => !row.isActive))}</Panel>
    {review && <Dialog busy={busy} title="Activate payment policy?" onClose={() => { if (!busy) setReview(null); }}><div className="admin-confirmation"><p>Full payment is due {review.daysBefore} calendar days before departure {review.cutoffMinute === null ? 'at the same time as departure' : 'at ' + policyTime(review.cutoffMinute)} Asia/Manila.</p><p>{review.lateBookingMode === 'REVIEW' ? 'After-cutoff requests go to Staff review. Payment and allocation remain blocked. Staff can discuss a new eligible schedule or decline the request; this does not grant a payment extension.' : review.lateBookingMode === 'REJECT' ? 'Bookings received after that cutoff will be rejected.' : 'Bookings received after that cutoff get ' + review.graceMinutes + ' minutes to pay, ending before departure.'}</p><p>This replaces the active policy for new bookings only. Existing booking deadlines stay unchanged. Automatic cancellation remains disabled.</p><div className="flex gap-3"><Button variant="outline" disabled={busy} onClick={() => setReview(null)}>Back</Button><Button disabled={busy} onClick={activate}>{busy ? 'Activating...' : 'Confirm activation'}</Button></div></div></Dialog>}
  </>;
}
