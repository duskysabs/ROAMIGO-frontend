import { NextResponse } from 'next/server';
import { backendRequest, BackendRequestError } from '@/lib/api/backend';
import { getAccessToken, getSessionState } from '@/lib/auth/session';
import { isRecord } from '@/lib/admin/config';
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
async function auth() {
  const session = await getSessionState();
  if (session.status === 'unavailable') throw new BackendRequestError('Access verification unavailable.', 503, null);
  if (session.status !== 'authenticated') throw new BackendRequestError('Please log in.', 401, null);
  if (session.user.role !== 'ADMIN') throw new BackendRequestError('Administrator access required.', 403, null);
  const token = await getAccessToken();
  if (!token) throw new BackendRequestError('Please log in.', 401, null);
  return { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
}
function fail(error: unknown) {
  const status = error instanceof BackendRequestError && [400,401,403,404,409,429,503].includes(error.status) ? error.status : 503;
  return json({ message: status === 400 ? 'Check the name and expiry. Expiry must be within 365 days.' : 'Request could not be confirmed. Refresh the list before retrying.' }, status);
}
export async function GET() {
  try { return json(await backendRequest('admin/integrations', { headers: await auth() })); }
  catch (error) { return fail(error); }
}
export async function POST(request: Request) {
  try {
    if (request.headers.get('origin') !== new URL(process.env.APP_ORIGIN || request.url).origin) return json({ message: 'Origin not allowed.' },403);
    const headers = await auth();
    const body: unknown = await request.json().catch(() => null);
    if (!isRecord(body)) return json({ message: 'Invalid command.' },400);
    if (body.operation === 'revoke' && body.confirmed === true && typeof body.id === 'string' && /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(body.id) && Object.keys(body).every(key => ['operation','confirmed','id'].includes(key))) return json(await backendRequest(`admin/integrations/${body.id}/revoke`, { method:'POST', headers }));
    if (body.operation !== 'create' || typeof body.name !== 'string' || typeof body.expiresAt !== 'string' || Object.keys(body).some(key => !['operation','name','expiresAt'].includes(key))) return json({ message: 'Invalid command.' },400);
    return json(await backendRequest('admin/integrations', { method:'POST', headers, body:JSON.stringify({name:body.name,expiresAt:body.expiresAt}) }),201);
  } catch(error) { return fail(error); }
}
