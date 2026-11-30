import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';
const url = source => 'data:text/javascript;base64,' + Buffer.from(source).toString('base64');
async function source(path, imports = {}) {
  const input = await readFile(new URL(path, import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(input, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
  return url(outputText.replace(/from (["'])([^"']+)\1/g, (match, quote, name) => imports[name] ? 'from ' + JSON.stringify(imports[name]) : match));
}
const claimsUrl = await source('../lib/staff/review-claims.ts');
const { parseClaimCommand, parseReviewClaim } = await import(claimsUrl);
const id = 'f491beab-3e49-4099-9ed0-11a4446b47ee';
test('claim parsing preserves ownership and handles server/client round trips for unclaimed reviews', () => {
  const empty = parseReviewClaim(null);
  assert.deepEqual(parseReviewClaim(empty), empty);
  const held = { version: 1, claimedByUserId: id, claimedAt: '2026-11-30T00:00:00Z', claimedBy: { firstName: 'Synthetic', lastName: 'Operator' } };
  assert.deepEqual(parseReviewClaim(held), held);
  assert.equal(parseReviewClaim({ ...held, claimedByUserId: null }), null);
  assert.equal(parseReviewClaim({ ...held, version: 0 }), null);
});
test('commands reject actor injection and require a version and release/takeover reason', () => {
  assert.deepEqual(parseClaimCommand('release', { expectedVersion: 1, reason: ' Shift change ' }), { expectedVersion: 1, reason: 'Shift change' });
  for (const [operation, body] of [['claim', { expectedVersion: 0, claimedByUserId: id }], ['claim', { expectedVersion: '0' }], ['release', { expectedVersion: 1 }], ['takeover', { expectedVersion: 1, reason: ' ' }], ['delete', { expectedVersion: 0 }]]) assert.equal(parseClaimCommand(operation, body), null);
});
let instance = 0;
async function harness(role, operation = 'claim', body = { expectedVersion: 0 }, origin = 'https://roamigo.example') {
  const mocks = url([
    'export const state = { calls: [] };',
    'export class BackendRequestError extends Error {}',
    'export const NextResponse = { json: (...args) => Response.json(...args) };',
    'export const getSessionState = async () => (' + JSON.stringify(role ? { status: 'authenticated', user: { role } } : { status: 'unauthenticated' }) + ');',
    "export const getAccessToken = async () => 'synthetic-token';",
    'export const backendRequest = async (...args) => { state.calls.push(args); return { version: 1 }; };',
    'export const instance = ' + (++instance) + ';',
  ].join('\n'));
  const route = await import(await source('../app/api/staff/booking-reviews/[bookingId]/claims/[operation]/route.ts', { 'next/server': mocks, '@/lib/api/backend': mocks, '@/lib/auth/session': mocks, '@/lib/staff/review-claims': claimsUrl }));
  const response = await route.POST(new Request('https://roamigo.example/api/staff/booking-reviews/' + id + '/claims/' + operation, { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }), { params: Promise.resolve({ bookingId: id, operation }) });
  return { response, calls: (await import(mocks)).state.calls };
}
test('anonymous, Customer and Driver commands never reach the backend', async () => {
  for (const role of [null, 'CUSTOMER', 'DRIVER']) { const result = await harness(role); assert.equal(result.response.status, role ? 403 : 401); assert.equal(result.calls.length, 0); }
});
test('proxy rejects foreign origins, unknown actions, role injection and Staff takeover', async () => {
  for (const [role, operation, body, origin, status] of [['STAFF', 'claim', { expectedVersion: 0 }, 'https://foreign.example', 403], ['ADMIN', 'delete', { expectedVersion: 0 }, 'https://roamigo.example', 404], ['ADMIN', 'claim', { expectedVersion: 0, role: 'ADMIN' }, 'https://roamigo.example', 400], ['STAFF', 'takeover', { expectedVersion: 1, reason: 'Synthetic handover' }, 'https://roamigo.example', 403]]) {
    const result = await harness(role, operation, body, origin); assert.equal(result.response.status, status); assert.equal(result.calls.length, 0);
  }
});
test('verified operators forward known commands and only the server token', async () => {
  for (const role of ['STAFF', 'ADMIN']) {
    const result = await harness(role, 'release', { expectedVersion: 1, reason: ' Shift change ' });
    assert.equal(result.response.status, 200); assert.equal(result.calls[0][0], 'staff/booking-reviews/' + id + '/release');
    assert.equal(result.calls[0][1].headers.Authorization, 'Bearer synthetic-token');
    assert.deepEqual(JSON.parse(result.calls[0][1].body), { expectedVersion: 1, reason: 'Shift change' });
  }
});
