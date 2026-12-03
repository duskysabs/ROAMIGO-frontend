import { NextResponse } from 'next/server';
import { backendRequest, BackendRequestError } from '@/lib/api/backend';
import { getAccessToken, getSessionState } from '@/lib/auth/session';
import { isStaffRole } from '@/lib/auth/roles';
import type { WorkspacePage, WorkspaceRow } from '@/lib/staff/workspace';

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid record');
  return value as Record<string, unknown>;
}
function text(value: unknown): string {
  if (typeof value !== 'string') throw new Error('Invalid text');
  return value;
}
function count(value: unknown): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) throw new Error('Invalid count');
  return value;
}
const optional = (value: unknown) => value == null ? 'Not recorded' : text(value);
const label = (value: unknown) => text(value).replaceAll('_', ' ');
function date(value: unknown) {
  const parsed = new Date(text(value));
  if (!Number.isFinite(parsed.getTime())) throw new Error('Invalid date');
  return new Intl.DateTimeFormat('en-PH', { timeZone: 'Asia/Manila', dateStyle: 'medium', timeStyle: 'short' }).format(parsed);
}
async function access() {
  const session = await getSessionState();
  if (session.status === 'unavailable') throw new BackendRequestError('Unable to verify access', 503, null);
  if (session.status !== 'authenticated') throw new BackendRequestError('Please log in again', 401, null);
  if (!isStaffRole(session.user.role)) throw new BackendRequestError('Staff access required', 403, null);
  return { Authorization: `Bearer ${await getAccessToken()}` };
}
function failure(error: unknown) {
  const status = error instanceof BackendRequestError ? error.status : 502;
  return NextResponse.json({ message: status === 401 ? 'Please log in again.' : status === 403 ? 'Staff access is required.' : 'Live staff data could not be loaded. Please retry.' }, { status, headers: { 'Cache-Control': 'no-store' } });
}

export async function GET(request: Request, context: { params: Promise<{ resource: string }> }) {
  try {
    const { resource } = await context.params;
    if (!['calendar', 'customers', 'reports', 'fleet', 'notifications'].includes(resource)) return NextResponse.json({ message: 'Not found' }, { status: 404 });
    const headers = await access();
    const query = new URL(request.url).searchParams;
    const page = Number(query.get('page') || 1);
    if (!Number.isSafeInteger(page) || page < 1) return NextResponse.json({ message: 'Invalid page' }, { status: 400 });
    const params = new URLSearchParams({ limit: '20' });
    let path = `staff/workspace/${resource}`;
    if (resource === 'notifications') {
      path = 'notifications';
      const category = query.get('type'), readStatus = query.get('status');
      if (category && !['BOOKING','PAYMENT','ASSIGNMENT','CANCELLATION','REFUND','TRIP','SYSTEM'].includes(category)) return NextResponse.json({ message: 'Invalid notification category' }, { status: 400 });
      if (readStatus && !['read','unread'].includes(readStatus)) return NextResponse.json({ message: 'Invalid read status' }, { status: 400 });
      if (category) params.set('type', category);
      if (readStatus) params.set('status', readStatus);
      if (query.get('cursor')) params.set('cursor', query.get('cursor')!);
    } else {
      params.set('page', String(page));
      if (resource === 'fleet') path = 'staff/vehicles';
      if (resource === 'customers' || resource === 'fleet') params.set('search', query.get('search') || '');
      if (resource === 'calendar' || resource === 'reports') params.set('month', query.get('month') || '');
    }
    const data = record(await backendRequest<unknown>(`${path}?${params}`, { headers }));
    const rawRows = resource === 'fleet' ? data.data : data.items;
    if (!Array.isArray(rawRows)) throw new Error('Invalid list');
    let columns: string[];
    let rows: WorkspaceRow[];
    if (resource === 'fleet') {
      columns = ['Vehicle', 'Plate Number', 'Category', 'Passengers', 'Recorded Status', 'Designated Driver'];
      rows = rawRows.map(value => {
        const row = record(value);
        const driver = row.assignedDriver ? record(record(record(row.assignedDriver).staff).user) : null;
        return { id: text(row.id), cells: [text(row.vehicleModel), text(row.plateNumber), text(record(row.vehicleType).vehicleType), String(count(row.passengerCapacity)), label(row.vehicleStatus), driver ? `${text(driver.firstName)} ${text(driver.lastName)}` : 'Not assigned'] };
      });
    } else if (resource === 'customers') {
      columns = ['Customer', 'Phone', 'Home Address', 'Account Status', 'Total Bookings'];
      rows = rawRows.map(value => { const row = record(value); return { id: text(row.id), cells: [text(row.name), optional(row.phone), optional(row.address), label(row.status), String(count(row.bookings))] }; });
    } else if (resource === 'calendar') {
      columns = ['Route', 'Customer', 'Departure (Manila)', 'Return (Manila)', 'Category', 'Passengers', 'Booking Status'];
      rows = rawRows.map(value => { const row = record(value); return { id: text(row.id), cells: [text(row.route), text(row.customer), date(row.startDatetime), date(row.endDatetime), text(row.vehicleType), String(count(row.passengerCount)), label(row.bookingStatus)] }; });
    } else if (resource === 'reports') {
      columns = ['Booking Status', 'Bookings'];
      rows = rawRows.map(value => { const row = record(value); return { id: text(row.status), cells: [label(row.status), String(count(row.bookings))] }; });
    } else {
      columns = ['Category', 'Notification', 'Message', 'Received (Manila)', 'Status'];
      rows = rawRows.map(value => {
        const row = record(value);
        if (typeof row.isRead !== 'boolean') throw new Error('Invalid read state');
        const href = typeof row.actionUrl === 'string' && /^\/(staff|accounting)(\/|$)/.test(row.actionUrl) && !/[\\\x00-\x20]/.test(row.actionUrl) ? row.actionUrl : undefined;
        return { id: text(row.id), cells: [label(row.notificationType), text(row.title), text(row.message), date(row.createdAt), row.isRead ? 'Read' : 'Unread'], unread: !row.isRead, href };
      });
    }
    const result: WorkspacePage = { columns, rows, page, total: resource === 'notifications' ? null : count(resource === 'fleet' ? record(data.meta).total : data.total) };
    if (resource === 'notifications') result.nextCursor = data.nextCursor === null ? null : text(data.nextCursor);
    return NextResponse.json(result, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) { return failure(error); }
}

export async function PATCH(request: Request, context: { params: Promise<{ resource: string }> }) {
  try {
    if (request.headers.get('origin') !== new URL(process.env.APP_ORIGIN || request.url).origin) return NextResponse.json({ message: 'Invalid origin' }, { status: 403 });
    if ((await context.params).resource !== 'notifications') return NextResponse.json({ message: 'Not found' }, { status: 404 });
    const headers = await access();
    const body = record(await request.json());
    if (Object.keys(body).some(key => key !== 'id')) return NextResponse.json({ message: 'Invalid notification command' }, { status: 400 });
    if (body.id !== 'all' && (typeof body.id !== 'string' || !/^[0-9a-f-]{36}$/i.test(body.id))) return NextResponse.json({ message: 'Invalid notification' }, { status: 400 });
    await backendRequest(body.id === 'all' ? 'notifications/read-all' : `notifications/${body.id}/read`, { method: 'PATCH', headers });
    return NextResponse.json({ saved: true }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) { return failure(error); }
}
