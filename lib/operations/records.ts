export type RecordResource = 'bookings' | 'calendar' | 'payments' | 'balances' | 'refunds' | 'reports' | 'finance-reports';
export type OperationsRecord = { id: string; fields: Record<string, string>; bookingId?: string; startsAt?: string; endsAt?: string; status?: string };
export type RecordsPage = { rows: OperationsRecord[]; total: number; page: number; metrics: { label: string; value: string }[] };
export const recordResources: RecordResource[] = ['bookings','calendar','payments','balances','refunds','reports','finance-reports'];
const object = (value: unknown): value is Record<string, unknown> => Boolean(value && typeof value === 'object' && !Array.isArray(value));
export const recordId = (value: unknown): value is string => typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
export function parseRecords(value: unknown): RecordsPage {
  if (!object(value) || !Array.isArray(value.rows) || !Number.isSafeInteger(value.total) || Number(value.total) < 0 || !Number.isSafeInteger(value.page) || Number(value.page) < 1 || !Array.isArray(value.metrics)) throw Error('Invalid records response');
  const rows = value.rows.map(row => {
    if (!object(row) || typeof row.id !== 'string' || !object(row.fields) || !Object.values(row.fields).every(field => typeof field === 'string') || (row.bookingId !== undefined && !recordId(row.bookingId)) || (row.status !== undefined && typeof row.status !== 'string') || [row.startsAt,row.endsAt].some(date => date !== undefined && (typeof date !== 'string' || !Number.isFinite(Date.parse(date))))) throw Error('Invalid record');
    return row as OperationsRecord;
  });
  if (value.metrics.some(metric => !object(metric) || typeof metric.label !== 'string' || typeof metric.value !== 'string')) throw Error('Invalid metrics');
  return { rows, total: Number(value.total), page: Number(value.page), metrics: value.metrics as RecordsPage['metrics'] };
}
export function calendarDays(month: string): string[] {
  const [year, monthNumber] = month.split('-').map(Number);
  const days = new Date(Date.UTC(year,monthNumber,0)).getUTCDate();
  return Array.from({length:days},(_,index)=>`${month}-${String(index+1).padStart(2,'0')}`);
}
export function manilaDate(value: string): string {
  const parts = new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Manila',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(value));
  return ['year','month','day'].map(type=>parts.find(part=>part.type===type)!.value).join('-');
}
export function recordsForDay(rows: OperationsRecord[], day: string) {
  const start=Date.parse(day+'T00:00:00+08:00'),end=start+86400000;
  return rows.filter(row=>row.startsAt && row.endsAt && Date.parse(row.startsAt)<end && Date.parse(row.endsAt)>start);
}


export type BookingGuidance = { title: string; description: string; action?: { label: string; href: string } };
export function bookingGuidance(row: OperationsRecord): BookingGuidance {
  const id = row.bookingId || row.id;
  if (!recordId(id)) return { title: 'Booking reference unavailable', description: 'Refresh this record before opening a related workflow.' };
  switch (row.status) {
    case 'AWAITING_PAYMENT': return { title: 'Awaiting verified payment', description: 'Check the stored deadline and payment evidence below. A pending receipt or checkout is not proof of payment.' + (row.fields.Channel === 'ONLINE' ? ' Use Online payment support below to investigate its checkout.' : ''), ...(row.fields.Channel === 'ONLINE' ? {} : { action: { label: 'Review or record manual payment', href: `/accounting/payments?view=review&bookingId=${id}` } }) };
    case 'BOOKING_REVIEW': return { title: 'Staff review required', description: 'Open the review to see whether this request needs resources or payment deadline review. Review does not authorize payment or allocation.', action: { label: 'Manage booking review', href: `/staff/bookings/${id}?review=1` } };
    case 'PAID_AWAITING_ASSIGNMENT': return { title: 'Allocation pending', description: 'Payment is recorded, but resources have not been allocated. Check the allocation queue before arranging the trip.', action: { label: 'Open allocation & recovery', href: '/accounting/assignments' } };
    case 'RECOVERY_REQUIRED': return { title: 'Resource recovery required', description: 'The booking needs operator attention before the trip can proceed. Review allocation and Driver reports.', action: { label: 'Open allocation & recovery', href: '/accounting/assignments' } };
    case 'CONFIRMED': return { title: 'Check dispatch readiness', description: 'Review the assigned resources and recorded Driver activity below. Confirmation alone does not prove Driver acceptance.' };
    case 'DISPATCHED': return { title: 'Monitor Driver response and trip progress', description: 'Check Driver dispatch and reports below for acknowledgement, decline or trip-stage updates. Refresh to retrieve the latest record.' };
    case 'IN_PROGRESS': return { title: 'Trip in progress', description: 'Follow the recorded Driver reports below. Completion and turnaround are separate recorded steps.' };
    case 'COMPLETED': return { title: 'Review completion and turnaround evidence', description: 'Trip completion does not by itself prove that resources are available again. Check the Driver turnaround record for checklist and release evidence.' };
    case 'CANCELLED': case 'REJECTED': case 'EXPIRED': return { title: 'Booking closed', description: 'Review any recorded payments and refunds below. Closure does not by itself prove a refund or a zero settlement balance.' };
    default: return { title: 'Review the recorded booking state', description: 'No automatic next action is defined for this state. Refresh the record and review its evidence before proceeding.' };
  }
}

export function bookingActivityGroups(rows: OperationsRecord[]) {
  const groups = [
    { title: 'Payments & refunds', sections: ['Payment', 'Refund'], empty: 'No payment or refund evidence recorded.' },
    { title: 'Dispatch & Driver reports', sections: ['Driver dispatch', 'Driver report', 'Trip completion report'], empty: 'No dispatch or Driver activity recorded.' },
    { title: 'Driver turnaround', sections: ['Driver turnaround'], empty: 'No turnaround record available. Trip completion and resource release are separate steps.' },
  ];
  const known = groups.flatMap(group => group.sections);
  const result = groups.map(group => ({ ...group, rows: rows.filter(row => group.sections.includes(row.fields.Section)) }));
  const other = rows.filter(row => !known.includes(row.fields.Section));
  if (other.length) result.push({ title: 'Other recorded activity', sections: [], empty: '', rows: other });
  return result;
}


export function recordsPageNumber(value: string | null): number {
  const page=Number(value);
  return Number.isSafeInteger(page)&&page>=1&&page<=100000?page:1;
}

export function recordsReturnPath(value: unknown): string {
  if(typeof value!=='string'||value.length>1500||!value.startsWith('/')||value.startsWith('//')||/[\\\u0000-\u001f]/.test(value))return '/staff/bookings';
  const parsed=new URL(value,'https://records.invalid');
  return parsed.origin==='https://records.invalid'&&['/staff/bookings','/staff/customers','/staff/fleet','/accounting/payments','/accounting/refunds','/staff/reports'].includes(parsed.pathname)&&!parsed.hash?parsed.pathname+parsed.search:'/staff/bookings';
}
