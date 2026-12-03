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
