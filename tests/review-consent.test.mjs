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
const types = url('export const isRecord = value => value !== null && typeof value === "object" && !Array.isArray(value);');
const consent = await moduleSource('../lib/bookings/review-consent.ts', { '@/lib/auth/types': types });
const { parseReviewDecision, parseReviewOffer } = await import(consent);
const id = 'f491beab-3e49-4099-9ed0-11a4446b47ee';
test('decisions require the displayed offer version and reject injected fields', () => {
  assert.deepEqual(parseReviewDecision({ decision: 'APPROVE', offerVersion: 2 }), { decision: 'APPROVE', offerVersion: 2 });
  assert.deepEqual(parseReviewDecision({ decision: 'REJECT' }), { decision: 'REJECT' });
  for (const body of [{ decision: 'APPROVE' }, { decision: 'APPROVE', offerVersion: '2' }, { decision: 'APPROVE', offerVersion: 0 }, { decision: 'REJECT', offerVersion: null }, { decision: 'APPROVE', offerVersion: 1, role: 'ADMIN' }]) assert.equal(parseReviewDecision(body), null);
});
test('Customer offer parsing retains consent details and discards internal cost', () => {
  const offer = { version: 2, customerTerms: 'Pickup included', vehicleModel: 'Synthetic van', plateNumber: 'TEST', vehicleProvider: 'Synthetic provider', driverName: 'Synthetic Driver', driverContact: 'Synthetic contact' };
  assert.deepEqual(parseReviewOffer({ ...offer, agreedCost: '1000.00', recordedByStaffId: id }), offer);
  for (const value of [{ ...offer, version: '2' }, { ...offer, version: 0 }, { ...offer, driverName: '' }]) assert.equal(parseReviewOffer(value), null);
});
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
  const route = await import(await moduleSource('../app/api/bookings/[bookingId]/review-decision/route.ts', { 'next/server': mockUrl, '@/lib/api/backend': mockUrl, '@/lib/auth/session': mockUrl, '@/lib/bookings/review-consent': consent }));
  const response = await route.POST(new Request('https://roamigo.example/api/bookings/' + bookingId + '/review-decision', { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }), { params: Promise.resolve({ bookingId }) });
  return { response, calls: (await import(mockUrl)).state.calls };
}
test('non-Customer decisions never reach the backend', async () => {
  for (const role of [null, 'STAFF', 'ADMIN', 'DRIVER']) {
    const { response, calls } = await harness(role, { decision: 'APPROVE', offerVersion: 2 });
    assert.equal(response.status, role ? 403 : 401); assert.equal(calls.length, 0);
  }
});
test('foreign origins, invalid IDs and privileged bodies never reach the backend', async () => {
  for (const [body, origin, bookingId, status] of [
    [{ decision: 'APPROVE', offerVersion: 2 }, 'https://foreign.example', id, 403],
    [{ decision: 'APPROVE', offerVersion: 2 }, 'https://roamigo.example', 'invalid', 404],
    [{ decision: 'APPROVE', offerVersion: 2, actorUserId: id }, 'https://roamigo.example', id, 400],
  ]) { const result = await harness('CUSTOMER', body, origin, bookingId); assert.equal(result.response.status, status); assert.equal(result.calls.length, 0); }
});
test('Customer proxy forwards only the known endpoint, displayed version and server token', async () => {
  const { response, calls } = await harness('CUSTOMER', { decision: 'APPROVE', offerVersion: 2 });
  assert.equal(response.status, 200); assert.equal(calls.length, 1);
  assert.equal(calls[0][0], 'bookings/' + id + '/review-decision');
  assert.equal(calls[0][1].headers.Authorization, 'Bearer synthetic-token');
  assert.deepEqual(JSON.parse(calls[0][1].body), { decision: 'APPROVE', offerVersion: 2 });
  assert.equal(response.headers.get('Cache-Control'), 'no-store');
});

test('Staff history retains actor names across the server and client parsing boundaries', async () => {
  const { parseStaffBookingReviewDetail } = await import(await moduleSource('../lib/staff/booking-reviews.ts', { './review-claims': await moduleSource('../lib/staff/review-claims.ts') }));
  const detail = { id, bookingType: 'CUSTOM_TRIP', bookingStatus: 'BOOKING_REVIEW', startDatetime: '2099-05-01T08:00:00Z', endDatetime: '2099-05-01T10:00:00Z', passengerCount: 4, finalQuotedPrice: '1200.00', createdAt: '2026-11-30T00:00:00Z', customer: { userId: id, firstName: 'Synthetic', lastName: 'Customer', phoneNumber: null }, vehicleType: { id, vehicleType: 'VAN' }, outsourcedDetails: null, totalDistanceKm: '10.00', estimatedDurationMinutes: 120, stops: [], tourPackage: null, notes: null, reviewEvents: [{ id, action: 'OFFER_RECORDED', offerVersion: 1, occurredAt: '2026-11-30T00:00:00Z', actor: { firstName: 'Consent', lastName: 'Operator' }, snapshot: { vehicleProvider: 'Synthetic provider', agreedCost: '1000.00' } }] };
  const serverResult = parseStaffBookingReviewDetail(detail);
  assert.ok(serverResult);
  const clientResult = parseStaffBookingReviewDetail(serverResult);
  assert.equal(clientResult.reviewEvents[0].actorName, 'Consent Operator');
  assert.deepEqual(clientResult.reviewEvents, serverResult.reviewEvents);
});
