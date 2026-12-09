'use client';
import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Alert, Button, Card } from '@/components/ui';
import Dialog from '@/components/ui/dialog';
import { formatCurrency } from '@/lib/bookings/display';
import { parseCheckout } from '@/lib/bookings/paymongo';

export default function PaymongoCheckout({ bookingId, pending, amount, autoOpen = false }: { bookingId: string; pending: boolean; amount: number; autoOpen?: boolean }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(autoOpen);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [needsReload, setNeedsReload] = useState(false);
  const inFlight = useRef(false);
  async function open() {
    if (inFlight.current || needsReload) return;
    inFlight.current = true; setBusy(true); setError('');
    try {
      const response = await fetch('/api/bookings/' + bookingId + '/payments/paymongo/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}', signal: AbortSignal.timeout(30000) });
      const body: unknown = await response.json();
      const checkout = response.ok ? parseCheckout(body) : null;
      if (!checkout) {
        setNeedsReload(true);
        setError(body && typeof body === 'object' && 'message' in body && typeof body.message === 'string' ? body.message : 'The result is uncertain. Reload before trying again.');
        return;
      }
      window.location.assign(checkout.checkoutUrl);
    } catch { setNeedsReload(true); setError('The checkout result is uncertain. Reload the booking before trying again.'); }
    finally { inFlight.current = false; setBusy(false); }
  }
  return <Card className='mt-6 space-y-4'>
    <div><h2 className='text-xl font-bold'>PayMongo test checkout</h2><p className='mt-2 text-sm text-muted-foreground'>This is a sandbox payment. Use PayMongo test payment details only.</p></div>
    <p className='text-sm text-muted-foreground'>Your booking stays unpaid until the server verifies PayMongo confirmation. Leaving checkout does not cancel the booking or prove payment.</p>
    {error ? <Alert variant='warning'>{error}</Alert> : null}
    {needsReload ? <Button onClick={() => window.location.reload()}>Reload booking</Button> : <Button disabled={busy} onClick={() => setConfirming(true)}>{busy ? 'Opening checkout...' : pending ? 'Continue test checkout' : 'Proceed to payment'}</Button>}
    {confirming && <Dialog title='Continue to test payment?' busy={busy} onClose={() => { setConfirming(false); if (autoOpen) router.replace('/my-bookings/' + bookingId, { scroll: false }); }}>
      <div className='space-y-5'><div><p className='text-sm text-muted-foreground'>Booking total</p><p className='mt-1 text-3xl font-bold'>{formatCurrency(amount)}</p></div><p className='text-sm text-muted-foreground'>You will continue to PayMongo test checkout. Use test payment details only. Your booking is marked paid after the server verifies payment.</p>{error && <Alert variant='warning'>{error}</Alert>}<div className='flex flex-wrap gap-3'>{needsReload ? <Button onClick={() => window.location.reload()}>Reload booking</Button> : <Button disabled={busy} onClick={() => void open()}>{busy ? 'Opening checkout...' : 'Continue to test payment'}</Button>}<Button variant='outline' disabled={busy} onClick={() => { setConfirming(false); if (autoOpen) router.replace('/my-bookings/' + bookingId, { scroll: false }); }}>Stay on booking</Button></div></div>
    </Dialog>}
  </Card>;
}
