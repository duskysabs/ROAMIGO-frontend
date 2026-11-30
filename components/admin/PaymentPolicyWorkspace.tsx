"use client";
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Alert, Button, Input } from '@/components/ui';
import { Modal, PageHeading, Panel } from '@/components/staff/StaffUI';
import { parsePolicies, policyTime, validPolicyValues, type PaymentPolicy } from '@/lib/admin/payment-policy';
type Change = { daysBefore: number; cutoffMinute: number; lateBookingMode: string; graceMinutes: number; automaticCancellationEnabled: boolean; expectedActiveId: string | null };
export default function PaymentPolicyWorkspace() {
  const [rows,setRows] = useState<PaymentPolicy[]>([]);
  const [loading,setLoading] = useState(true);
  const [busy,setBusy] = useState(false);
  const [locked,setLocked] = useState(false);
  const [error,setError] = useState('');
  const [message,setMessage] = useState('');
  const [review,setReview] = useState<Change | null>(null);
  const active = rows.find(row => row.isActive);
  const refresh = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const response = await fetch('/api/admin/payment-policy', { cache: 'no-store', signal: AbortSignal.timeout(20000) });
      const parsed = parsePolicies(await response.json());
      if (!response.ok || !parsed) throw new Error('Payment policies could not be verified. Refresh to try again.');
      setRows(parsed); setLocked(false);
    } catch (failure) { setLocked(true); setError(failure instanceof Error ? failure.message : 'Unable to load payment policies.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void refresh(); }, [refresh]);
  function prepare(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const time = String(form.get('cutoff')).split(':').map(Number);
    const mode = String(form.get('lateMode'));
    const values = { daysBefore: Number(form.get('days')), cutoffMinute: time[0] * 60 + time[1], lateBookingMode: mode, graceMinutes: mode === 'GRACE' ? Number(form.get('grace')) : 0, automaticCancellationEnabled: form.get('automaticCancellation') === 'on', expectedActiveId: active?.id ?? null };
    if (!validPolicyValues(values)) { setError('Enter a cutoff time and valid policy settings.'); return; }
    setError(''); setReview(values);
  }
  async function activate() {
    if (!review || busy || locked) return;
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
    return <div className="staff-table-wrap"><table className="staff-table"><thead><tr><th>Payment cutoff</th><th>After-cutoff bookings</th><th>Unpaid online bookings</th><th>Activated (Asia/Manila)</th></tr></thead><tbody>{items.map(row => <tr key={row.id}><td>{row.daysBefore} calendar days before departure, {policyTime(row.cutoffMinute)}</td><td>{row.lateBookingMode === 'REJECT' ? 'Reject' : row.graceMinutes + ' minute payment grace period'}</td><td>{row.automaticCancellationEnabled ? 'Cancel after verified deadline checks' : 'Keep for manual review'}</td><td>{new Date(row.createdAt).toLocaleString('en-PH',{ timeZone:'Asia/Manila' })}</td></tr>)}</tbody></table>{!items.length && <p className="p-5 text-sm text-muted-foreground">No policy records.</p>}</div>;
  }
  return <><PageHeading title="Payment Policy" description="Configure when new bookings must be fully paid. All cutoffs use Asia/Manila." action={<Button variant="outline" disabled={busy || loading} onClick={refresh}>Refresh</Button>} />
    <Alert>Automatic cancellation applies only to new online bookings under an opted-in policy when scheduled processing is enabled. Uncertain payments stay in review. Existing bookings keep their stored policy.</Alert>
    {error && <p role="alert" className="text-red-700">{error}</p>}{message && <p role="status">{message}</p>}
    <Panel title="Active policy">{loading ? <p role="status" className="p-5">Loading payment policies...</p> : active ? table([active]) : <p className="p-5">No active policy. New bookings have no configured payment deadline.</p>}</Panel>
    <Panel title="Configure a new policy"><form key={active?.id ?? 'initial'} onSubmit={prepare} className="staff-form-pad space-y-4"><fieldset disabled={loading || busy || locked} className="grid gap-4 sm:grid-cols-2">
      <label>Calendar days before departure<Input name="days" type="number" min={0} max={30} step="1" defaultValue={active?.daysBefore ?? 3} required /></label>
      <label>Cutoff time (Asia/Manila)<Input name="cutoff" type="time" defaultValue={active ? policyTime(active.cutoffMinute) : ''} required /></label>
      <label>Bookings received after the cutoff<select name="lateMode" defaultValue={active?.lateBookingMode ?? 'REJECT'} className="w-full rounded-xl border p-3"><option value="REJECT">Reject the booking</option><option value="GRACE">Allow a payment grace period</option></select></label>
      <label>Grace period, minutes (used only when allowed)<Input name="grace" type="number" min={1} max={10080} step="1" defaultValue={active?.graceMinutes || ''} /><small>The grace period must finish before departure.</small></label>
      <label className="flex items-start gap-3 sm:col-span-2"><input type="checkbox" name="automaticCancellation" defaultChecked={active?.automaticCancellationEnabled ?? false} className="mt-1" /><span>Automatically cancel unpaid online bookings after their deadline<small className="block text-muted-foreground">Only after confirming no payment or allocation exists and closing any unpaid checkout. Face-to-face bookings and uncertain payments stay in review.</small></span></label>
      <Button type="submit">Review activation</Button>
    </fieldset></form></Panel>
    <Panel title="Configuration history" subtitle="Most recent policies, up to 100 records including the active policy.">{!loading && table(rows.filter(row => !row.isActive))}</Panel>
    {review && <Modal title="Activate payment policy?" onClose={() => { if (!busy) setReview(null); }}><div className="space-y-4"><p>Full payment is due {review.daysBefore} calendar days before departure at {policyTime(review.cutoffMinute)} Asia/Manila.</p><p>{review.lateBookingMode === 'REJECT' ? 'Bookings received after that cutoff will be rejected.' : 'Bookings received after that cutoff get ' + review.graceMinutes + ' minutes to pay, ending before departure.'}</p><p>This replaces the active policy for new bookings only. Existing booking deadlines and cancellation settings stay unchanged.</p><p>{review.automaticCancellationEnabled ? 'New online bookings may be cancelled automatically after verified deadline checks when scheduled processing is enabled.' : 'Overdue bookings remain available for manual review.'}</p><div className="flex gap-3"><Button variant="outline" disabled={busy} onClick={() => setReview(null)}>Back</Button><Button disabled={busy} onClick={activate}>{busy ? 'Activating...' : 'Confirm activation'}</Button></div></div></Modal>}
  </>;
}
