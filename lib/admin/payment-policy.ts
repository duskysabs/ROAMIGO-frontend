import { isRecord } from './config';
export type PaymentPolicy = { id: string; daysBefore: number; cutoffMinute: number | null; lateBookingMode: 'REJECT' | 'GRACE' | 'REVIEW'; graceMinutes: number; isActive: boolean; createdAt: string };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export function validPolicyValues(value: unknown): boolean {
  if (!isRecord(value) || Object.keys(value).some(key => !['daysBefore','cutoffMinute','lateBookingMode','graceMinutes','expectedActiveId'].includes(key))) return false;
  return Number.isInteger(value.daysBefore) && Number(value.daysBefore) >= 0 && Number(value.daysBefore) <= 30 && ((value.cutoffMinute === null && Number(value.daysBefore) >= 1) || (Number.isInteger(value.cutoffMinute) && Number(value.cutoffMinute) >= 0 && Number(value.cutoffMinute) <= 1439)) && Number.isInteger(value.graceMinutes) && Number(value.graceMinutes) <= 10080 && ((['REJECT','REVIEW'].includes(String(value.lateBookingMode)) && value.graceMinutes === 0) || (value.lateBookingMode === 'GRACE' && Number(value.graceMinutes) >= 1)) && (value.expectedActiveId === null || (typeof value.expectedActiveId === 'string' && uuid.test(value.expectedActiveId)));
}
export function parsePolicies(value: unknown): PaymentPolicy[] | null {
  if (!Array.isArray(value) || value.some(row => !isRecord(row) || typeof row.id !== 'string' || !uuid.test(row.id) || typeof row.isActive !== 'boolean' || typeof row.createdAt !== 'string' || !Number.isFinite(Date.parse(row.createdAt)) || !validPolicyValues({ daysBefore: row.daysBefore, cutoffMinute: row.cutoffMinute, lateBookingMode: row.lateBookingMode, graceMinutes: row.graceMinutes, expectedActiveId: null }))) return null;
  if (value.filter(row => row.isActive).length > 1) return null;
  return value.map(row => ({ id: row.id, daysBefore: row.daysBefore, cutoffMinute: row.cutoffMinute, lateBookingMode: row.lateBookingMode, graceMinutes: row.graceMinutes, isActive: row.isActive, createdAt: row.createdAt }));
}
export const policyTime = (minute: number) => String(Math.floor(minute / 60)).padStart(2, '0') + ':' + String(minute % 60).padStart(2, '0');

export type PaymentPolicyChange = Pick<PaymentPolicy, 'daysBefore' | 'cutoffMinute' | 'lateBookingMode' | 'graceMinutes'> & { expectedActiveId: string | null };
export type PaymentPolicyDraft = { daysBefore: string; timing: 'DEPARTURE' | 'FIXED'; cutoff: string; lateBookingMode: PaymentPolicy['lateBookingMode']; graceMinutes: string };
export function paymentPolicyDraft(active?: PaymentPolicy): PaymentPolicyDraft {
  return { daysBefore: String(active?.daysBefore ?? 3), timing: active?.cutoffMinute != null ? 'FIXED' : 'DEPARTURE', cutoff: active?.cutoffMinute != null ? policyTime(active.cutoffMinute) : '', lateBookingMode: active?.lateBookingMode ?? 'REVIEW', graceMinutes: active?.graceMinutes ? String(active.graceMinutes) : '' };
}
export function paymentPolicyChange(draft: PaymentPolicyDraft, expectedActiveId: string | null): PaymentPolicyChange | null {
  if (!draft.daysBefore.trim() || (draft.timing === 'FIXED' && !/^\d{2}:\d{2}$/.test(draft.cutoff)) || (draft.lateBookingMode === 'GRACE' && !draft.graceMinutes.trim())) return null;
  const [hours, minutes] = draft.cutoff.split(':').map(Number);
  if (draft.timing === 'FIXED' && (hours > 23 || minutes > 59)) return null;
  const change = { daysBefore: Number(draft.daysBefore), cutoffMinute: draft.timing === 'DEPARTURE' ? null : hours * 60 + minutes, lateBookingMode: draft.lateBookingMode, graceMinutes: draft.lateBookingMode === 'GRACE' ? Number(draft.graceMinutes) : 0, expectedActiveId };
  return validPolicyValues(change) ? change : null;
}
export function paymentDeadlineSummary(policy: Pick<PaymentPolicy, 'daysBefore' | 'cutoffMinute'>): string {
  const day = policy.daysBefore === 0 ? 'on the day of departure' : `${policy.daysBefore} calendar ${policy.daysBefore === 1 ? 'day' : 'days'} before departure`;
  const time = policy.cutoffMinute === null ? "at the trip's departure time" : `at ${policyTime(policy.cutoffMinute)} (Philippine time)`;
  return `Full payment is due ${day}, ${time}.`;
}
export function paymentLateSummary(policy: Pick<PaymentPolicy, 'lateBookingMode' | 'graceMinutes'>): string {
  if (policy.lateBookingMode === 'REVIEW') return 'Requests received after the cutoff go to staff review. Payment and allocation remain blocked.';
  if (policy.lateBookingMode === 'REJECT') return 'Requests received after the cutoff are rejected.';
  return `Requests received after the cutoff get ${policy.graceMinutes} ${policy.graceMinutes === 1 ? 'minute' : 'minutes'} to pay. The grace period must end before departure.`;
}
