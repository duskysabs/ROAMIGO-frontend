"use client";
import WorkspaceSkeleton from "@/components/staff/WorkspaceSkeleton";
import { useCallback, useEffect, useState, type FormEvent, type ReactNode, type SelectHTMLAttributes } from 'react';
import { Alert, Button, FormField, Input } from '@/components/ui';
import { Badge, Modal, PageHeading, Panel } from '@/components/staff/StaffUI';
import { parsePolicies, paymentDeadlineSummary, paymentLateSummary, paymentPolicyChange, paymentPolicyDraft, type PaymentPolicy, type PaymentPolicyChange, type PaymentPolicyDraft } from '@/lib/admin/payment-policy';

function PolicySelect({ invalid, ...props }: SelectHTMLAttributes<HTMLSelectElement> & { invalid?: boolean }) {
  return <select {...props} aria-invalid={invalid || undefined} />;
}
function PolicyEditor({ active, activeSummary, disabled, onReview, onCancel }: { active?: PaymentPolicy; activeSummary: ReactNode; disabled: boolean; onReview: (change: PaymentPolicyChange) => void; onCancel: () => void }) {
  const initial = paymentPolicyDraft(active);
  const [draft, setDraft] = useState<PaymentPolicyDraft>(() => initial);
  const [validation, setValidation] = useState('');
  const change = paymentPolicyChange(draft, active?.id ?? null);
  const dirty = Object.entries(initial).some(([key, value]) => draft[key as keyof PaymentPolicyDraft] !== value);
  function update<K extends keyof PaymentPolicyDraft>(key: K, value: PaymentPolicyDraft[K]) {
    setDraft(current => ({ ...current, [key]: value }));
    setValidation('');
  }
  function prepare(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!change) { setValidation('Complete the deadline and after-cutoff settings. Departure-relative deadlines require at least one day before departure.'); return; }
    onReview(change);
  }
  return <div className="payment-policy-layout"><Panel title="Configure a New Policy" subtitle="Review your changes before activating them."><form onSubmit={prepare} className="payment-policy-editor">
    <fieldset disabled={disabled}>
      <div className="payment-policy-field-group"><h3>Payment Deadline</h3><p>Choose how far ahead of each trip full payment is due.</p>
        <div className="payment-policy-fields">
          <FormField htmlFor="policy-days" label="Calendar Days Before Departure" hint={draft.timing === 'DEPARTURE' ? 'Use 1 to 30 days for a departure-relative deadline.' : 'Use 0 for the departure day, or up to 30 days earlier.'}><Input name="days" type="number" min={draft.timing === 'DEPARTURE' ? 1 : 0} max={30} step="1" value={draft.daysBefore} onChange={event => update('daysBefore', event.target.value)} required /></FormField>
          <FormField htmlFor="policy-timing" label="Deadline Time"><PolicySelect name="timing" value={draft.timing} onChange={event => update('timing', event.target.value as PaymentPolicyDraft['timing'])}><option value="DEPARTURE">Same Time as the Trip Departure</option><option value="FIXED">A Fixed Time of Day</option></PolicySelect></FormField>
          {draft.timing === 'FIXED' && <FormField htmlFor="policy-cutoff" label="Cutoff Time" hint="Philippine time (UTC+8)."><Input name="cutoff" type="time" value={draft.cutoff} onChange={event => update('cutoff', event.target.value)} required /></FormField>}
        </div>
      </div>
      <div className="payment-policy-field-group"><h3>After-Cutoff Handling</h3><p>Decide what happens when a request arrives after its payment deadline.</p>
        <div className="payment-policy-fields">
          <FormField htmlFor="policy-late-mode" label="Requests Received After the Cutoff"><PolicySelect name="lateMode" value={draft.lateBookingMode} onChange={event => update('lateBookingMode', event.target.value as PaymentPolicyDraft['lateBookingMode'])}><option value="REVIEW">Send to Staff Review and Block Payment</option><option value="REJECT">Reject the Booking Request</option><option value="GRACE">Allow a Payment Grace Period</option></PolicySelect></FormField>
          {draft.lateBookingMode === 'GRACE' && <FormField htmlFor="policy-grace" label="Grace Period (Minutes)" hint="Use 1 to 10,080 minutes. The period must end before departure."><Input name="grace" type="number" min={1} max={10080} step="1" value={draft.graceMinutes} onChange={event => update('graceMinutes', event.target.value)} required /></FormField>}
        </div>
      </div>
      {validation && <Alert variant="danger">{validation}</Alert>}
      <div className="payment-policy-actions"><Button type="submit">Review Changes</Button><Button type="button" variant="outline" disabled={!dirty} onClick={() => { setDraft(initial); setValidation(''); onCancel(); }}>Cancel</Button></div>
    </fieldset>
  </form></Panel><aside className="payment-policy-sidebar" aria-label="Policy summary and preview">{activeSummary}
    <section className="payment-policy-preview" aria-labelledby="policy-preview-heading"><h3 id="policy-preview-heading">Policy Preview</h3><div role="status" aria-live="polite" aria-atomic="true">{change ? <><p className="payment-policy-deadline">{paymentDeadlineSummary(change)}</p><p>{paymentLateSummary(change)}</p></> : <p>Complete the settings above to preview the proposed policy.</p>}</div><p className="payment-policy-preview-note">Applies to new bookings only. Existing payment deadlines stay unchanged.</p></section>
  </aside></div>;
}
const activatedAt = (value: string) => new Intl.DateTimeFormat('en-PH', { timeZone: 'Asia/Manila', dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
export default function PaymentPolicyWorkspace() {
  const [rows,setRows] = useState<PaymentPolicy[]>([]);
  const [loading,setLoading] = useState(true);
  const [busy,setBusy] = useState(false);
  const [locked,setLocked] = useState(false);
  const [error,setError] = useState('');
  const [message,setMessage] = useState('');
  const [review,setReview] = useState<PaymentPolicyChange | null>(null);
  const active = rows.find(row => row.isActive);
  const history = rows.filter(row => !row.isActive);
  const refresh = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const response = await fetch('/api/admin/payment-policy', { cache: 'no-store', signal: AbortSignal.timeout(20000) });
      const parsed = parsePolicies(await response.json());
      if (!response.ok || !parsed) throw new Error('Payment policies could not be verified. Try loading them again.');
      setRows(parsed); setLocked(false);
    } catch (failure) { setLocked(true); setError(failure instanceof Error ? failure.message : 'Unable to load payment policies.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => {
    const timer = setTimeout(() => { void refresh(); }, 0);
    return () => clearTimeout(timer);
  }, [refresh]);
  async function activate() {
    if (!review || busy || locked) return;
    setBusy(true); setError(''); setMessage('');
    try {
      const response = await fetch('/api/admin/payment-policy', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ operation: 'activate', values: review, confirmed: true }), signal: AbortSignal.timeout(25000) });
      if (!response.ok) throw new Error('Activation could not be confirmed. Reload and review the current policy before retrying.');
      const result = parsePolicies([await response.json()]);
      if (!result || !result[0]?.isActive) throw new Error('Activation result could not be verified. Reload before retrying.');
      setReview(null); setMessage('Payment policy activated for new bookings. Existing deadlines are unchanged.'); await refresh();
    } catch (failure) { setLocked(true); setReview(null); setError(failure instanceof Error ? failure.message : 'Reload before retrying activation.'); }
    finally { setBusy(false); }
  }
  if (loading) return <div className="payment-policy-workspace"><PageHeading title="Payment Policy" description="Set when new bookings must be fully paid. All deadlines use Philippine time (UTC+8)." /><WorkspaceSkeleton variant="policy" fieldCount={4} label="Loading policy settings" /></div>;
  return <div className="payment-policy-workspace">
    <PageHeading title="Payment Policy" description="Set when new bookings must be fully paid. All deadlines use Philippine time (UTC+8)." />
    <p className="payment-policy-notice">Changes apply to new bookings only. Staff must handle overdue bookings manually; automatic cancellation and reminder scheduling are disabled.</p>
    {error && <Alert variant="danger"><p>{error}</p><Button className="mt-3" variant="outline" size="sm" disabled={busy || loading} onClick={refresh}>{loading ? 'Loading...' : 'Reload Current Policy'}</Button></Alert>}
    {message && <Alert variant="success">{message}</Alert>}
    <PolicyEditor key={active?.id ?? 'initial'} active={active} activeSummary={<Panel title="Active Payment Policy" action={!loading && !locked && active ? <Badge status="Active" /> : undefined}>
      <div className="payment-policy-active">{locked ? <p>The current policy could not be verified. Reload it before making changes.</p> : active ? <><p className="payment-policy-deadline">{paymentDeadlineSummary(active)}</p><p>{paymentLateSummary(active)}</p><p className="payment-policy-activation-date">Activated {activatedAt(active.createdAt)} (Philippine time).</p></> : <p>No active policy. New bookings have no configured payment deadline.</p>}</div>
    </Panel>} disabled={loading || busy || locked} onReview={change => { setError(''); setMessage(''); setReview(change); }} onCancel={() => { setError(''); setMessage(''); }} />
    <details className="payment-policy-history"><summary><span>Policy History</span><span>{loading ? 'Loading...' : locked ? 'Unavailable' : `${history.length} previous ${history.length === 1 ? 'configuration' : 'configurations'}`}</span></summary>
      <div className="payment-policy-history-body">{locked ? <p>Reload the current policy to view verified history.</p> : history.length === 0 ? <p>No previous configurations.</p> : <><p>Most recent policies, from up to 100 records including the active policy. Times use Philippine time.</p><div className="staff-table-wrap" role="region" aria-label="Previous payment policies" tabIndex={0}><table className="staff-table"><caption className="sr-only">Previous payment policy configurations</caption><thead><tr><th scope="col">Payment Deadline</th><th scope="col">After-Cutoff Handling</th><th scope="col">Activated</th></tr></thead><tbody>{history.map(row => <tr key={row.id}><td>{paymentDeadlineSummary(row)}</td><td>{paymentLateSummary(row)}</td><td>{activatedAt(row.createdAt)}</td></tr>)}</tbody></table></div></>}</div>
    </details>
    {review && <Modal title="Review Payment Policy" dismissible={!busy} onClose={() => setReview(null)}><div className="space-y-4"><p className="font-semibold">{paymentDeadlineSummary(review)}</p><p>{paymentLateSummary(review)}</p>{review.lateBookingMode === 'REVIEW' && <p>Staff can discuss a new eligible schedule or decline the request. Review does not grant a payment extension.</p>}<p>This replaces the active policy for new bookings only. Existing payment deadlines stay unchanged. Automatic cancellation and reminder scheduling remain disabled.</p><div className="flex flex-wrap gap-3"><Button variant="outline" disabled={busy} onClick={() => setReview(null)}>Back to Editing</Button><Button disabled={busy} onClick={activate}>{busy ? 'Activating...' : 'Confirm Activation'}</Button></div></div></Modal>}
  </div>;
}
