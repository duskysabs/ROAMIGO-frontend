
export type BookingSummary = {
  asOf: string; totalBookings: number; underReview: number; awaitingPayment: number; cancelled: number; upcomingTrips: number; pendingAssignments: number;
  fleet: { id: string; name: string; total: number; operational: number }[];
  recentBookings: { id: string; bookingType: string; bookingStatus: string; startDatetime: string; endDatetime: string; passengerCount: number; salesChannel: string; route: string; vehicleType: string }[];
};
export type AccountingSummary = {
  asOf: string; grossCollections: string; verifiedPayments: number; outstandingBalance: string; unpaidBookings: number;
  overdueBalance: string; overdueBookings: number; refundRequests: number; pendingReceipts: number; pendingAssignments: number;
  recentPayments: { id: string; bookingId: string; amount: string; currency: string; paymentStatus: string; paymentMethod: string; createdAt: string }[];
  followUp: { id: string; outstandingBalance: string; paymentDueAt: string | null; startDatetime: string }[];
};
type Row = Record<string, unknown>;
const row = (v: unknown): v is Row => typeof v === 'object' && v !== null && !Array.isArray(v);
const date = (v: unknown) => typeof v === 'string' && Number.isFinite(Date.parse(v));
const count = (v: unknown) => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;
const amount = (v: unknown) => typeof v === 'string' && /^\d+\.\d{2}$/.test(v);
const id = (v: unknown) => typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
const text = (r: Row, keys: string[]) => keys.every(k => typeof r[k] === 'string');
function invalid(): never { throw new Error('Dashboard response is invalid'); }
export function parseBookingSummary(v: unknown): BookingSummary {
  if (!row(v) || !date(v.asOf) || !['totalBookings','underReview','awaitingPayment','cancelled','upcomingTrips','pendingAssignments'].every(k=>count(v[k])) ||
    !Array.isArray(v.fleet) || v.fleet.some(r=>!row(r)||!id(r.id)||!text(r,['name'])||!count(r.total)||!count(r.operational)||Number(r.operational)>Number(r.total)) ||
    !Array.isArray(v.recentBookings) || v.recentBookings.length>6 || v.recentBookings.some(r=>!row(r)||!id(r.id)||!text(r,['bookingType','bookingStatus','salesChannel','route','vehicleType'])||!date(r.startDatetime)||!date(r.endDatetime)||!count(r.passengerCount))) invalid();
  return v as unknown as BookingSummary;
}
export function parseAccountingSummary(v: unknown): AccountingSummary {
  if (!row(v)||!date(v.asOf)||!['verifiedPayments','unpaidBookings','overdueBookings','refundRequests','pendingReceipts','pendingAssignments'].every(k=>count(v[k]))||
    !['grossCollections','outstandingBalance','overdueBalance'].every(k=>amount(v[k]))||
    !Array.isArray(v.recentPayments)||v.recentPayments.length>6||v.recentPayments.some(r=>!row(r)||!id(r.id)||!id(r.bookingId)||!amount(r.amount)||r.currency!=='PHP'||!text(r,['paymentStatus','paymentMethod'])||!date(r.createdAt))||
    !Array.isArray(v.followUp)||v.followUp.length>6||v.followUp.some(r=>!row(r)||!id(r.id)||!amount(r.outstandingBalance)||!(r.paymentDueAt===null||date(r.paymentDueAt))||!date(r.startDatetime))) invalid();
  return v as unknown as AccountingSummary;
}
export function dashboardMoney(value: string) {
  if (!amount(value)) invalid();
  const [whole, fraction] = value.split('.');
  return '₱' + new Intl.NumberFormat('en-PH').format(BigInt(whole)) + '.' + fraction;
}
export function dashboardDate(value: string) {
  return new Intl.DateTimeFormat('en-PH',{timeZone:'Asia/Manila',dateStyle:'medium',timeStyle:'short'}).format(new Date(value));
}
export function dashboardReference(value: string) {
  if (!id(value)) invalid();
  return value.slice(0, 8).toUpperCase();
}
