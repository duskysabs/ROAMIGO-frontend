"use client";

import { useId, useRef, useState, type FormEvent } from 'react';
import { Alert, Button, Dialog, FormField, Textarea } from '@/components/ui';
import { Panel } from '@/components/staff/StaffUI';
import { useAccountingRecovery } from './AccountingRecovery';
import type { OperationsRecord } from '@/lib/operations/records';

export default function OnlinePaymentSupport({ booking }: { booking: OperationsRecord }) {
  const recovery = useAccountingRecovery();
  const [operation, setOperation] = useState<'reconcile' | 'expire' | null>(null);
  const [notice, setNotice] = useState('');
  const formId = useId();
  const heading = useRef<HTMLDivElement>(null);
  if (booking.fields.Channel !== 'ONLINE') return null;
  const blocked = !recovery.ready || recovery.busy || recovery.pending !== null;
  const bookingId = booking.bookingId || booking.id;
  const awaiting = (booking.status || booking.fields.Status) === 'AWAITING_PAYMENT';
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!operation || blocked) return;
    const reason = String(new FormData(event.currentTarget).get('reason') ?? '').trim();
    const data = await recovery.send('online-payments', { operation, id: bookingId, values: { reason }, confirmed: true });
    if (data) {
      setNotice(operation === 'expire' ? 'The provider checkout was verified as expired. The booking was not cancelled and no refund was recorded.' : 'The provider payment was verified and its settlement recorded. Check booking and allocation records separately for dispatch status.');
      setOperation(null);
      heading.current?.focus();
    }
  }
  function open(next: 'reconcile' | 'expire') { recovery.clearError(); setNotice(''); setOperation(next); }
  return <section id={`online-payment-support-${bookingId}`} aria-label="Online payment support">
    <Panel title="Online payment support" subtitle="Verify the recorded PayMongo test checkout using the provider's current result."><div className="staff-form-pad operations-form-stack" ref={heading} tabIndex={-1}>
      <p>Use reconciliation when a customer reports payment but the booking has not updated. Expiry closes an eligible unpaid checkout; cancellation remains a separate Customer action. Unknown checkout sessions require provider investigation.</p>
      {notice && <Alert variant="success">{notice}</Alert>}
      {!operation && recovery.error && !recovery.pending && <Alert variant="danger">{recovery.error}</Alert>}
      <div className="operations-action-buttons"><Button variant="outline" disabled={blocked} onClick={() => open('reconcile')}>Reconcile online payment</Button><Button variant="outline" disabled={blocked || !awaiting} onClick={() => open('expire')}>Expire unpaid checkout</Button></div>
      {!awaiting && <p className="operations-help">Checkout expiry is available only while the booking awaits payment. The server checks provider funds and resource allocations before allowing it.</p>}
    </div></Panel>
    {operation && <Dialog title={operation === 'expire' ? 'Expire unpaid checkout?' : 'Reconcile online payment?'} busy={recovery.busy} onClose={() => setOperation(null)} footer={<><Button type="submit" form={formId} disabled={blocked}>{recovery.busy ? 'Verifying…' : operation === 'expire' ? 'Verify and expire checkout' : 'Verify provider payment'}</Button><Button variant="outline" disabled={recovery.busy} onClick={() => setOperation(null)}>{recovery.pending ? 'Close review' : 'Cancel'}</Button></>}>
      <form id={formId} onSubmit={submit} className="operations-form-stack">
        <p>{booking.fields.Customer} · {booking.fields.Quote}</p>
        <p className="break-all text-sm">Booking reference: {bookingId}</p>
        <p>{operation === 'expire' ? 'The server will retrieve the recorded provider session and verify it is unpaid before closing it. Paid, processing or uncertain sessions cannot be expired. This does not cancel the booking or refund money.' : 'The server will retrieve the recorded checkout and verify the exact PHP payment. A successful reconciliation may allocate and dispatch resources if the booking remains eligible; it does not guarantee assignment.'}</p>
        {recovery.error && <Alert variant="warning">{recovery.error}</Alert>}
        {recovery.pending && <><p>The original request is saved. Close this review and use Retry saved action above the page content to recover its result.</p><Button type="button" disabled={recovery.busy} onClick={async () => {
          const saved = recovery.pending;
          if (!saved) return;
          const data = await recovery.send(saved.resource, saved.command);
          if (data) { setOperation(null); setNotice(saved.command.operation === 'expire' ? 'Checkout expiry verified. The booking was not cancelled.' : 'The saved payment action was verified. Review the refreshed booking and allocation records.'); heading.current?.focus(); }
        }}>Retry saved action</Button></>}
        <fieldset disabled={blocked} className="operations-form-stack"><FormField htmlFor={`${formId}-reason`} label="Support reason" hint="Explain the investigation. Do not include credentials or card details."><Textarea id={`${formId}-reason`} name="reason" required minLength={3} maxLength={500} rows={3} /></FormField>
          <label className="flex items-start gap-3 text-sm"><input type="checkbox" required className="mt-1 size-4 accent-primary" /><span>{operation === 'expire' ? 'I reviewed this booking and intend to close its unpaid checkout. Customer cancellation is separate.' : 'I reviewed this booking and authorize provider verification and any eligible payment allocation.'}</span></label>
        </fieldset>
      </form>
    </Dialog>}
  </section>;
}
