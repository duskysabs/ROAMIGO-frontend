import { NextResponse } from 'next/server';
import { backendRequest, BackendRequestError } from '@/lib/api/backend';
import { getAccessToken, getSessionState } from '@/lib/auth/session';
import { parseClaimCommand } from '@/lib/staff/review-claims';
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
export async function POST(request: Request, { params }: { params: Promise<{ bookingId: string; operation: string }> }) {
  if (request.headers.get('origin') !== new URL(process.env.APP_ORIGIN || request.url).origin) return json({ message: 'The request origin is not allowed.' }, 403);
  const { bookingId, operation } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(bookingId) || !['claim', 'release', 'takeover'].includes(operation)) return json({ message: 'Review action not found.' }, 404);
  try {
    const session = await getSessionState();
    if (session.status === 'unavailable') return json({ message: 'Unable to verify operator access.' }, 503);
    if (session.status !== 'authenticated') return json({ message: 'Please log in.' }, 401);
    if (!['STAFF', 'ADMIN'].includes(session.user.role ?? '') || (operation === 'takeover' && session.user.role !== 'ADMIN')) return json({ message: 'Your account cannot perform this action.' }, 403);
    let body: unknown; try { body = await request.json(); } catch { return json({ message: 'Invalid review action.' }, 400); }
    const input = parseClaimCommand(operation, body);
    if (!input) return json({ message: 'Check the review version and enter a reason where required.' }, 400);
    const token = await getAccessToken();
    if (!token) return json({ message: 'Please log in.' }, 401);
    return json(await backendRequest('staff/booking-reviews/' + bookingId + '/' + operation, { method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: JSON.stringify(input), signal: AbortSignal.timeout(25000) }));
  } catch (error) {
    const status = error instanceof BackendRequestError && [400, 401, 403, 404, 409, 422, 429].includes(error.status) ? error.status : 503;
    return json({ message: status === 409 ? 'The review or its handler changed. Reload before continuing.' : 'The action could not be confirmed. Reload the review to check who is handling it.' }, status);
  }
}
