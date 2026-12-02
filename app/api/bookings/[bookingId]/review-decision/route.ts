import { NextResponse } from 'next/server';
import { backendRequest, BackendRequestError } from '@/lib/api/backend';
import { getAccessToken, getSessionState } from '@/lib/auth/session';
import { parseReviewDecision } from '@/lib/bookings/review-consent';

const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
export async function POST(request: Request, { params }: { params: Promise<{ bookingId: string }> }) {
  if (request.headers.get('origin') !== new URL(process.env.APP_ORIGIN || request.url).origin) return json({ message: 'The request origin is not allowed.' }, 403);
  const { bookingId } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(bookingId)) return json({ message: 'Booking not found.' }, 404);
  try {
    const session = await getSessionState();
    if (session.status === 'unavailable') return json({ message: 'Unable to verify your account.' }, 503);
    if (session.status !== 'authenticated') return json({ message: 'Please log in.' }, 401);
    if (session.user.role !== 'CUSTOMER') return json({ message: 'Customer access is required.' }, 403);
    let body: unknown; try { body = await request.json(); } catch { return json({ message: 'Invalid decision.' }, 400); }
    const input = parseReviewDecision(body);
    if (!input) return json({ message: 'Review the current offer before deciding.' }, 400);
    const token = await getAccessToken();
    if (!token) return json({ message: 'Please log in.' }, 401);
    return json(await backendRequest('bookings/' + bookingId + '/review-decision', { method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: JSON.stringify(input), signal: AbortSignal.timeout(25000) }));
  } catch (error) {
    const status = error instanceof BackendRequestError && [400,401,403,404,409,422,429].includes(error.status) ? error.status : 503;
    return json({ message: status === 409 ? 'The offer changed or was already decided. Reload the booking before choosing another decision.' : status >= 500 ? 'The result could not be confirmed. Retry the same decision.' : 'Unable to record this decision.' }, status);
  }
}
