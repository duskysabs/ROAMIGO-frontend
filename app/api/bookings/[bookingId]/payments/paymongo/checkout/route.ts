import { NextResponse } from 'next/server';
import { backendRequest, BackendRequestError } from '@/lib/api/backend';
import { getAccessToken, getSessionState } from '@/lib/auth/session';
import { parseCheckout } from '@/lib/bookings/paymongo';
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
export async function POST(request: Request, { params }: { params: Promise<{ bookingId: string }> }) {
  if (request.headers.get('origin') !== new URL(process.env.APP_ORIGIN || request.url).origin) return json({ message: 'The request origin is not allowed.' }, 403);
  if (process.env.PAYMONGO_TEST_UI_ENABLED !== 'true') return json({ message: 'Test checkout is not available.' }, 503);
  const { bookingId } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(bookingId)) return json({ message: 'Booking not found.' }, 404);
  try {
    const session = await getSessionState();
    if (session.status === 'unavailable') return json({ message: 'Unable to verify your account.' }, 503);
    if (session.status !== 'authenticated') return json({ message: 'Please log in.' }, 401);
    if (session.user.role !== 'CUSTOMER') return json({ message: 'Customer access is required.' }, 403);
    let body: unknown; try { body = await request.json(); } catch { return json({ message: 'Invalid checkout request.' }, 400); }
    if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).length) return json({ message: 'Checkout cannot accept a price or payment details.' }, 400);
    const token = await getAccessToken();
    if (!token) return json({ message: 'Please log in.' }, 401);
    const response = await backendRequest('bookings/' + bookingId + '/payments/paymongo/checkout', { method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: '{}', signal: AbortSignal.timeout(30000) });
    const checkout = parseCheckout(response);
    if (!checkout) return json({ message: 'The checkout result could not be confirmed. Reload this booking before trying again.' }, 503);
    return json(checkout);
  } catch (error) {
    const status = error instanceof BackendRequestError && [400, 401, 403, 404, 409, 422, 429].includes(error.status) ? error.status : 503;
    return json({ message: status === 409 ? 'An online checkout may already be preparing or this booking changed. Reload the booking. Contact support if preparation remains unresolved.' : status === 503 ? 'Test checkout is unavailable or the result is uncertain. Reload this booking before retrying.' : 'Unable to open test checkout for this booking.' }, status);
  }
}
