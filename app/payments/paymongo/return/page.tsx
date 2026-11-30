import { notFound, redirect } from 'next/navigation';
import { Alert, Button, Card } from '@/components/ui';
import { BackendRequestError } from '@/lib/api/backend';
import { getSessionState } from '@/lib/auth/session';
import { getMyBooking } from '@/lib/bookings/server';
import { humanizeBookingValue } from '@/lib/bookings/display';

export default async function PaymongoReturnPage({ searchParams }: { searchParams: Promise<{ bookingId?: string }> }) {
  const { bookingId } = await searchParams;
  if (!bookingId || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(bookingId)) notFound();
  const session = await getSessionState();
  if (session.status === 'unauthenticated') redirect('/auth/login?next=' + encodeURIComponent('/my-bookings/' + bookingId));
  let status: string | null = null;
  if (session.status === 'authenticated') {
    try { status = (await getMyBooking(bookingId)).bookingStatus; }
    catch (error) {
      if (error instanceof BackendRequestError && error.status === 404) notFound();
      if (error instanceof BackendRequestError && [401, 403].includes(error.status)) redirect('/auth/login?next=' + encodeURIComponent('/my-bookings/' + bookingId));
    }
  }
  return <main className='flex-1 bg-surface-warm px-4 py-10 sm:px-8'><div className='mx-auto max-w-3xl'><Card className='space-y-5'>
    <h1 className='text-2xl font-bold'>Back from test checkout</h1>
    <p className='text-sm text-muted-foreground'>Returning from PayMongo does not confirm payment. Your booking shows the status currently recorded by the server.</p>
    {status ? <p>Current booking status: <strong>{humanizeBookingValue(status)}</strong></p> : <Alert variant='warning'>We could not check the current status. Open the booking to try again.</Alert>}
    {status === 'AWAITING_PAYMENT' ? <Alert>Payment confirmation may still be pending. Check your booking again before taking another payment action.</Alert> : null}
    <Button href={'/my-bookings/' + bookingId}>Check booking status</Button>
  </Card></div></main>;
}
