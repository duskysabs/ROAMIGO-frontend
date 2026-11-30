import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';
const url = source => 'data:text/javascript;base64,' + Buffer.from(source).toString('base64');
async function moduleSource(path, imports = {}) {
  const input = await readFile(new URL(path, import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(input, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
  return url(outputText.replace(/from (["'])([^"']+)\1/g, (match, quote, name) => imports[name] ? 'from ' + JSON.stringify(imports[name]) : match));
}
const paymongoUrl = await moduleSource('../lib/bookings/paymongo.ts');
const { parseCheckout } = await import(paymongoUrl);
const id = 'f491beab-3e49-4099-9ed0-11a4446b47ee';
test('only known HTTPS PayMongo checkout URLs are accepted', () => {
  const result = { sessionId: 'cs_123', checkoutUrl: 'https://checkout.paymongo.com/cs_123#test-client-key' };
  assert.deepEqual(parseCheckout(result), result);
  for (const checkoutUrl of ['javascript:alert(1)', 'https://foreign.example/cs_123', 'https://checkout.paymongo.com.foreign.example', 'https://user:pass@checkout.paymongo.com/cs_123', 'http://checkout.paymongo.com/cs_123']) assert.equal(parseCheckout({ ...result, checkoutUrl }), null);
});
let instance = 0;
async function harness(role, body = {}, enabled = true, origin = 'https://roamigo.example') {
  const previous = process.env.PAYMONGO_TEST_UI_ENABLED;
  process.env.PAYMONGO_TEST_UI_ENABLED = enabled ? 'true' : 'false';
  try {
    const mocks = url([
      'export const state = { calls: [] };',
      'export class BackendRequestError extends Error {}',
      'export const NextResponse = { json: (...args) => Response.json(...args) };',
      'export const getSessionState = async () => (' + JSON.stringify(role ? { status: 'authenticated', user: { role } } : { status: 'unauthenticated' }) + ');',
      "export const getAccessToken = async () => 'synthetic-server-token';",
      "export const backendRequest = async (...args) => { state.calls.push(args); return { sessionId: 'cs_123', checkoutUrl: 'https://checkout.paymongo.com/cs_123' }; };",
      'export const instance = ' + (++instance) + ';',
    ].join('\n'));
    const route = await import(await moduleSource('../app/api/bookings/[bookingId]/payments/paymongo/checkout/route.ts', { 'next/server': mocks, '@/lib/api/backend': mocks, '@/lib/auth/session': mocks, '@/lib/bookings/paymongo': paymongoUrl }));
    const response = await route.POST(new Request('https://roamigo.example/api/bookings/' + id + '/payments/paymongo/checkout', { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }), { params: Promise.resolve({ bookingId: id }) });
    return { response, calls: (await import(mocks)).state.calls };
  } finally { if (previous === undefined) delete process.env.PAYMONGO_TEST_UI_ENABLED; else process.env.PAYMONGO_TEST_UI_ENABLED = previous; }
}
test('checkout is disabled by default and non-Customer commands never reach the backend', async () => {
  const disabled = await harness('CUSTOMER', {}, false); assert.equal(disabled.response.status, 503); assert.equal(disabled.calls.length, 0);
  for (const role of [null, 'STAFF', 'ADMIN', 'DRIVER']) { const result = await harness(role); assert.equal(result.response.status, role ? 403 : 401); assert.equal(result.calls.length, 0); }
});
test('foreign origins and injected price, currency or credentials never reach the backend', async () => {
  const foreign = await harness('CUSTOMER', {}, true, 'https://foreign.example'); assert.equal(foreign.response.status, 403); assert.equal(foreign.calls.length, 0);
  for (const body of [{ amount: 1 }, { currency: 'PHP' }, { token: 'forged' }, { returnUrl: 'https://foreign.example' }]) { const result = await harness('CUSTOMER', body); assert.equal(result.response.status, 400); assert.equal(result.calls.length, 0); }
});
test('checkout proxy forwards an empty command and the server token to the owned endpoint', async () => {
  const result = await harness('CUSTOMER');
  assert.equal(result.response.status, 200); assert.equal(result.calls.length, 1);
  assert.equal(result.calls[0][0], 'bookings/' + id + '/payments/paymongo/checkout');
  assert.equal(result.calls[0][1].body, '{}'); assert.equal(result.calls[0][1].headers.Authorization, 'Bearer synthetic-server-token');
  assert.equal(result.response.headers.get('Cache-Control'), 'no-store');
});
