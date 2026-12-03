'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Alert, Button, Card } from '@/components/ui';
import { formatCurrency } from '@/lib/bookings/display';
import type { ReviewDecision, ReviewOffer } from '@/lib/bookings/review-consent';

export default function CustomerOfferReview({ bookingId, offer, amount, status, paymentReview = false }: { bookingId: string; offer: ReviewOffer | null; amount: number; status: string; paymentReview?: boolean }) {
  const router = useRouter();
  const [confirmed, setConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const [stale, setStale] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const inFlight = useRef(false);
  const command = useRef<ReviewDecision | null>(null);
  if (status !== 'BOOKING_REVIEW') return null;

  async function send(decision?: ReviewDecision['decision']) {
    if (inFlight.current || done || stale) return;
    if (!uncertain && !confirmed) return;
    if (!uncertain && decision) command.current = { decision, ...(offer ? { offerVersion: offer.version } : {}) };
    if (!command.current) return;
    inFlight.current = true; setBusy(true); setError('');
    try {
      const response = await fetch('/api/bookings/' + bookingId + '/review-decision', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(command.current) });
      if (response.status === 409) { setStale(true); setError('This review changed. Reload the booking and review the latest details.'); return; }
      if (response.status === 401) { setUncertain(true); setError('Log in in another tab, then retry this same decision.'); return; }
      const body: unknown = await response.json();
      if (!response.ok) { if (response.status >= 500) setUncertain(true); setError('Unable to confirm the result. Retry the same decision if the result is uncertain.'); return; }
      const expected = command.current.decision === 'APPROVE' ? 'AWAITING_PAYMENT' : 'CANCELLED';
      if (!body || typeof body !== 'object' || !('bookingId' in body) || body.bookingId !== bookingId || !('bookingStatus' in body) || body.bookingStatus !== expected) {
        setUncertain(true); setError('The result could not be read. Retry the same decision.'); return;
      }
      setDone(true); setUncertain(false); router.refresh();
    } catch { setUncertain(true); setError('The result is uncertain. Retry this same decision before taking another action.'); }
    finally { inFlight.current = false; setBusy(false); }
  }

  return <Card className='mt-6 space-y-5' aria-labelledby='offer-review-heading'>
    <div><h2 id='offer-review-heading' className='text-xl font-bold'>{paymentReview ? 'Payment deadline review' : 'Review transport option'}</h2><p className='mt-2 text-sm text-muted-foreground'>Payment and final booking confirmation are handled separately.</p></div>
    {offer ? <>
      <dl className='grid gap-4 text-sm sm:grid-cols-2'>
        <div><dt className='text-muted-foreground'>Provider</dt><dd className='font-semibold'>{offer.vehicleProvider}</dd></div>
        <div><dt className='text-muted-foreground'>Vehicle</dt><dd className='font-semibold'>{offer.vehicleModel} ({offer.plateNumber})</dd></div>
        <div><dt className='text-muted-foreground'>Driver</dt><dd className='font-semibold'>{offer.driverName}</dd></div>
        <div><dt className='text-muted-foreground'>Driver contact</dt><dd className='font-semibold'>{offer.driverContact}</dd></div>
        <div><dt className='text-muted-foreground'>Quoted trip price</dt><dd className='font-semibold'>{formatCurrency(amount)}</dd></div>
      </dl>
      <div><h3 className='font-semibold'>Customer terms</h3><p className='mt-2 whitespace-pre-wrap text-sm text-muted-foreground'>{offer.customerTerms || 'No additional terms were recorded for this existing offer.'}</p></div>
    </> : <p className='text-sm text-muted-foreground'>{paymentReview ? 'Your payment cutoff has passed. Contact Staff about an eligible schedule or withdraw this request. No payment extension has been approved.' : 'Staff have not recorded a transport option yet. You can withdraw this review request.'}</p>}
    {done ? <Alert variant='success'>Your decision was recorded. Check the updated booking status.</Alert> : <>
      <label className='flex items-start gap-3 text-sm'><input type='checkbox' className='mt-1 h-4 w-4 shrink-0 accent-primary' disabled={busy || uncertain || stale} checked={confirmed} onChange={event => setConfirmed(event.target.checked)} /><span>{offer ? 'I have reviewed this transport option, quoted price and terms. Declining will cancel this review request.' : 'I understand that withdrawing will cancel this review request.'}</span></label>
      {error && <Alert variant='warning'>{error}</Alert>}
      <div className='flex flex-wrap gap-3'>
        {stale ? <Button onClick={() => window.location.reload()}>Reload booking</Button> : uncertain ? <Button disabled={busy} onClick={() => void send()}>{busy ? 'Checking decision...' : 'Retry same decision'}</Button> : <>
          {offer && <Button disabled={busy || !confirmed} onClick={() => void send('APPROVE')}>Approve this offer</Button>}
          <Button variant='outline' disabled={busy || !confirmed} onClick={() => void send('REJECT')}>{offer ? 'Decline and cancel request' : 'Withdraw review request'}</Button>
        </>}
      </div>
    </>}
  </Card>;
}
