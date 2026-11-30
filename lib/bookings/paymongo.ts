export function parseCheckout(value: unknown): { sessionId: string; checkoutUrl: string } | null {
  if (!value || typeof value !== 'object' || !('sessionId' in value) || typeof value.sessionId !== 'string' || !/^cs_[a-zA-Z0-9]+$/.test(value.sessionId) || !('checkoutUrl' in value) || typeof value.checkoutUrl !== 'string') return null;
  try {
    const url = new URL(value.checkoutUrl);
    if (url.protocol !== 'https:' || url.hostname !== 'checkout.paymongo.com' || url.username || url.password || url.port) return null;
    return { sessionId: value.sessionId, checkoutUrl: url.toString() };
  } catch { return null; }
}
