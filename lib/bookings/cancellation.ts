export function parseCancellation(value: unknown): { reason: string } | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const body=value as Record<string,unknown>;
  if (Object.keys(body).some(key=>key!=='reason') || typeof body.reason!=='string') return null;
  const reason=body.reason.trim();
  return reason.length>=3 && reason.length<=500 ? {reason} : null;
}
