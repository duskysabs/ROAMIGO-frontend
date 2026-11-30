import { isRecord } from './config';
export type PaymentPolicy = { id: string; daysBefore: number; cutoffMinute: number; lateBookingMode: 'REJECT' | 'GRACE'; graceMinutes: number; automaticCancellationEnabled: boolean; isActive: boolean; createdAt: string };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export function validPolicyValues(value: unknown): boolean {
  if (!isRecord(value) || Object.keys(value).some(key => !['daysBefore','cutoffMinute','lateBookingMode','graceMinutes','expectedActiveId','automaticCancellationEnabled'].includes(key))) return false;
  return (value.automaticCancellationEnabled === undefined || typeof value.automaticCancellationEnabled === 'boolean') && Number.isInteger(value.daysBefore) && Number(value.daysBefore) >= 0 && Number(value.daysBefore) <= 30 && Number.isInteger(value.cutoffMinute) && Number(value.cutoffMinute) >= 0 && Number(value.cutoffMinute) <= 1439 && Number.isInteger(value.graceMinutes) && Number(value.graceMinutes) <= 10080 && ((value.lateBookingMode === 'REJECT' && value.graceMinutes === 0) || (value.lateBookingMode === 'GRACE' && Number(value.graceMinutes) >= 1)) && (value.expectedActiveId === null || (typeof value.expectedActiveId === 'string' && uuid.test(value.expectedActiveId)));
}
export function parsePolicies(value: unknown): PaymentPolicy[] | null {
  if (!Array.isArray(value) || value.some(row => !isRecord(row) || typeof row.id !== 'string' || !uuid.test(row.id) || typeof row.isActive !== 'boolean' || (row.automaticCancellationEnabled !== undefined && typeof row.automaticCancellationEnabled !== 'boolean') || typeof row.createdAt !== 'string' || !Number.isFinite(Date.parse(row.createdAt)) || !validPolicyValues({ daysBefore: row.daysBefore, cutoffMinute: row.cutoffMinute, lateBookingMode: row.lateBookingMode, graceMinutes: row.graceMinutes, expectedActiveId: null }))) return null;
  if (value.filter(row => row.isActive).length > 1) return null;
  return value.map(row => ({ id: row.id, daysBefore: row.daysBefore, cutoffMinute: row.cutoffMinute, lateBookingMode: row.lateBookingMode, graceMinutes: row.graceMinutes, automaticCancellationEnabled: row.automaticCancellationEnabled === true, isActive: row.isActive, createdAt: row.createdAt }));
}
export const policyTime = (minute: number) => String(Math.floor(minute / 60)).padStart(2, '0') + ':' + String(minute % 60).padStart(2, '0');
