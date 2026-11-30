import { isRecord, uuidPattern } from './live';
export type OverduePayment = { bookingId: string; paymentDueAt: string; startDatetime: string; salesChannel: string; providerReview: 'KNOWN_SESSION' | 'AMBIGUOUS_SESSION' | 'NO_CHECKOUT'; paymentStates: string[]; requiresFinancialReview: boolean; allocationReviewRequired: boolean };
export function parseOverduePage(value: unknown): { items: OverduePayment[]; nextCursor: string | null } | null {
  if (!isRecord(value) || !Array.isArray(value.items) || !(value.nextCursor === null || (typeof value.nextCursor === 'string' && uuidPattern.test(value.nextCursor)))) return null;
  for (const row of value.items) {
    if (!isRecord(row) || typeof row.bookingId !== 'string' || !uuidPattern.test(row.bookingId) || typeof row.paymentDueAt !== 'string' || !Number.isFinite(Date.parse(row.paymentDueAt)) || typeof row.startDatetime !== 'string' || !Number.isFinite(Date.parse(row.startDatetime)) || !['ONLINE','FACE_TO_FACE','LEGACY_UNKNOWN'].includes(String(row.salesChannel)) || !['KNOWN_SESSION','AMBIGUOUS_SESSION','NO_CHECKOUT'].includes(String(row.providerReview)) || !Array.isArray(row.paymentStates) || row.paymentStates.some(state => typeof state !== 'string') || typeof row.requiresFinancialReview !== 'boolean' || typeof row.allocationReviewRequired !== 'boolean') return null;
  }
  return { items: value.items.map(row => ({ bookingId: row.bookingId, paymentDueAt: row.paymentDueAt, startDatetime: row.startDatetime, salesChannel: row.salesChannel, providerReview: row.providerReview, paymentStates: row.paymentStates, requiresFinancialReview: row.requiresFinancialReview, allocationReviewRequired: row.allocationReviewRequired })), nextCursor: value.nextCursor };
}
