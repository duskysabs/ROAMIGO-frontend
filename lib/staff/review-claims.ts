export type ReviewClaim = { version: number; claimedByUserId: string | null; claimedAt: string | null; claimedBy: { firstName: string; lastName: string } | null };
export type ReviewClaimOperation = 'claim' | 'release' | 'takeover';
const record = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
export function parseReviewClaim(value: unknown): ReviewClaim | null {
  if (value == null) return { version: 0, claimedByUserId: null, claimedAt: null, claimedBy: null };
  if (!record(value) || typeof value.version !== 'number' || !Number.isSafeInteger(value.version) || value.version < 0) return null;
  if (value.claimedByUserId === null && value.claimedAt === null) return { version: value.version, claimedByUserId: null, claimedAt: null, claimedBy: null };
  if (value.version === 0 || typeof value.claimedByUserId !== 'string' || !value.claimedByUserId || typeof value.claimedAt !== 'string' || !Number.isFinite(Date.parse(value.claimedAt)) || !record(value.claimedBy) || typeof value.claimedBy.firstName !== 'string' || typeof value.claimedBy.lastName !== 'string') return null;
  return { version: value.version, claimedByUserId: value.claimedByUserId, claimedAt: value.claimedAt, claimedBy: { firstName: value.claimedBy.firstName, lastName: value.claimedBy.lastName } };
}
export function parseClaimCommand(operation: string, value: unknown): { expectedVersion: number; reason?: string } | null {
  if (!['claim', 'release', 'takeover'].includes(operation) || !record(value) || Object.keys(value).some(key => !['expectedVersion', ...(operation === 'claim' ? [] : ['reason'])].includes(key))) return null;
  if (typeof value.expectedVersion !== 'number' || !Number.isSafeInteger(value.expectedVersion) || value.expectedVersion < 0) return null;
  if (operation === 'claim') return { expectedVersion: value.expectedVersion };
  if (typeof value.reason !== 'string' || !value.reason.trim() || value.reason.trim().length > 2000) return null;
  return { expectedVersion: value.expectedVersion, reason: value.reason.trim() };
}
