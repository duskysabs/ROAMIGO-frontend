import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';
const url = source => 'data:text/javascript;base64,' + Buffer.from(source).toString('base64');
async function moduleSource(path, imports = {}) {
  const source = await readFile(new URL(path, import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
  return url(outputText.replace(/from (["'])([^"']+)\1/g, (match, quote, name) => imports[name] ? 'from ' + JSON.stringify(imports[name]) : match));
}
const cancellation = await moduleSource('../lib/bookings/cancellation.ts');
const id = 'f491beab-3e49-4099-9ed0-11a4446b47ee';
let sequence = 0;
async function harness(role, body, origin = 'https://roamigo.example', bookingId = id) {
  const mockUrl = url([
    'export const state = { calls: [] };',
    'export class BackendRequestError extends Error {}',
    'export const getSessionState = async () => (' + JSON.stringify(role ? { status: 'authenticated', user: { role } } : { status: 'unauthenticated' }) + ');',
    "export const getAccessToken = async () => 'synthetic-token';",
    "export const backendRequest = async (...args) => { state.calls.push(args); return { bookingId: '" + id + "', bookingStatus: 'AWAITING_PAYMENT' }; };",
    'export const NextResponse = { json: (...args) => Response.json(...args) };',
    'export const instance = ' + (++sequence) + ';',
  ].join('\n'));
  const route = await import(await moduleSource('../app/api/bookings/[bookingId]/cancel/route.ts', { 'next/server': mockUrl, '@/lib/api/backend': mockUrl, '@/lib/auth/session': mockUrl, '@/lib/bookings/cancellation': cancellation }));
  const response = await route.POST(new Request('https://roamigo.example/api/bookings/' + bookingId + '/cancel', { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }), { params: Promise.resolve({ bookingId }) });
  return { response, calls: (await import(mockUrl)).state.calls };
}
test('non-Customer decisions never reach the backend', async () => {
  for (const role of [null, 'STAFF', 'ADMIN', 'DRIVER']) {
    const { response, calls } = await harness(role, { reason: 'Synthetic cancellation' });
    assert.equal(response.status, role ? 403 : 401); assert.equal(calls.length, 0);
  }
});
test('foreign origins, invalid IDs and privileged bodies never reach the backend', async () => {
  for (const [body, origin, bookingId, status] of [
    [{ reason: 'Synthetic cancellation' }, 'https://foreign.example', id, 403],
    [{ reason: 'Synthetic cancellation' }, 'https://roamigo.example', 'invalid', 404],
    [{ reason: 'Synthetic cancellation', actorUserId: id }, 'https://roamigo.example', id, 400],
  ]) { const result = await harness('CUSTOMER', body, origin, bookingId); assert.equal(result.response.status, status); assert.equal(result.calls.length, 0); }
});
test('Customer proxy forwards only the known endpoint, reason and server token', async () => {
  const { response, calls } = await harness('CUSTOMER', { reason: 'Synthetic cancellation' });
  assert.equal(response.status, 200); assert.equal(calls.length, 1);
  assert.equal(calls[0][0], 'bookings/' + id + '/cancel');
  assert.equal(calls[0][1].headers.Authorization, 'Bearer synthetic-token');
  assert.deepEqual(JSON.parse(calls[0][1].body), { reason: 'Synthetic cancellation' });
  assert.equal(response.headers.get('Cache-Control'), 'no-store');
});

