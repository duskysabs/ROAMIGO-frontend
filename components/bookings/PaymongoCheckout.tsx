'use client';
import { useRef, useState } from 'react';
import { Alert, Button, Card } from '@/components/ui';
import { parseCheckout } from '@/lib/bookings/paymongo';

export default function PaymongoCheckout({ bookingId, pending }: { bookingId: string; pending: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [needsReload, setNeedsReload] = useState(false);
  const inFlight = useRef(false);
  async function open() {
    if (inFlight.current || needsReload) return;
    inFlight.current = true; setBusy(true); setError('');
    try {
      const response = await fetch('/api/bookings/' + bookingId + '/payments/paymongo/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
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
    {needsReload ? <Button onClick={() => window.location.reload()}>Reload booking</Button> : <Button disabled={busy} onClick={() => void open()}>{busy ? 'Opening checkout...' : pending ? 'Continue test checkout' : 'Open test checkout'}</Button>}
  </Card>;
}
