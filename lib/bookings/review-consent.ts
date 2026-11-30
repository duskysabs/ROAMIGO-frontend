import { isRecord } from '@/lib/auth/types';

export type ReviewOffer = { version: number; customerTerms: string; vehicleModel: string; plateNumber: string; vehicleProvider: string; driverName: string; driverContact: string };
export type ReviewDecision = { decision: 'APPROVE' | 'REJECT'; offerVersion?: number };

export function parseReviewDecision(value: unknown): ReviewDecision | null {
  if (!isRecord(value) || Object.keys(value).some(key => !['decision', 'offerVersion'].includes(key)) || !['APPROVE', 'REJECT'].includes(String(value.decision))) return null;
  if (value.offerVersion !== undefined && (typeof value.offerVersion !== 'number' || !Number.isSafeInteger(value.offerVersion) || value.offerVersion < 1)) return null;
  if (value.decision === 'APPROVE' && value.offerVersion === undefined) return null;
  return { decision: value.decision as ReviewDecision['decision'], ...(value.offerVersion === undefined ? {} : { offerVersion: value.offerVersion as number }) };
}

export function parseReviewOffer(value: unknown): ReviewOffer | null {
  if (!isRecord(value) || typeof value.version !== 'number' || !Number.isSafeInteger(value.version) || Number(value.version) < 1 || typeof value.customerTerms !== 'string') return null;
  const fields = ['vehicleModel', 'plateNumber', 'vehicleProvider', 'driverName', 'driverContact'] as const;
  if (fields.some(field => typeof value[field] !== 'string' || !String(value[field]).trim())) return null;
  return { version: Number(value.version), customerTerms: value.customerTerms, vehicleModel: String(value.vehicleModel), plateNumber: String(value.plateNumber), vehicleProvider: String(value.vehicleProvider), driverName: String(value.driverName), driverContact: String(value.driverContact) };
}
