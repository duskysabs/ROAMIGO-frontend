import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import ts from 'typescript';
const url = source => 'data:text/javascript;base64,' + Buffer.from(source).toString('base64');
async function source(path, imports = {}) {
  const input = await readFile(new URL(path, import.meta.url), 'utf8');
  const {outputText} = ts.transpileModule(input, {compilerOptions: {module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022}});
  return url(outputText.replace(/from (["'])([^"']+)\1/g, (match, quote, name) => imports[name] ? 'from ' + JSON.stringify(imports[name]) : match));
}
const commands = await source('../lib/staff/turnaround.ts');
const id = '00000000-0000-4000-8000-000000000001';
let instance = 0;
async function harness(role, action = 'release', body = {reason: 'Synthetic review', confirmed: true}, origin = 'https://staff.example', requestOrigin = 'https://staff.example') {
  const mocks = url([
    'export const state={calls:[]};',
    'export const NextResponse={json:(...args)=>Response.json(...args)};',
    'export class BackendRequestError extends Error {}',
    'export const getSessionState=async()=>(' + JSON.stringify(role ? {status: 'authenticated', user: {role}} : {status: 'unauthenticated'}) + ');',
    "export const getAccessToken=async()=> 'server-only-test-token';",
    'export const backendRequest=async(...args)=>{state.calls.push(args);return {assignmentId:' + JSON.stringify(id) + ',tripState:"STARTED"};};',
    'export const instance=' + (++instance) + ';',
  ].join('\n'));
  const route = await import(await source('../app/api/staff/turnarounds/[id]/[action]/route.ts', {'next/server': mocks, '@/lib/auth/session': mocks, '@/lib/api/backend': mocks, '@/lib/staff/turnaround': commands}));
  const response = await route.POST(new Request(requestOrigin + '/api/staff/turnarounds/' + id + '/' + action, {method: 'POST', headers: {Origin: origin, 'Content-Type': 'application/json'}, body: JSON.stringify(body)}), {params: Promise.resolve({id, action})});
  return {response, calls: (await import(mocks)).state.calls};
}
test('anonymous, Customer and Driver sessions never forward Staff commands', async () => {
  for (const [role, expected] of [[null, 401], ['CUSTOMER', 403], ['DRIVER', 403]]) {
    const result = await harness(role);
    assert.equal(result.response.status, expected);
    assert.equal(result.calls.length, 0);
  }
});
test('foreign origins, unknown actions and actor injection never reach the backend', async () => {
  for (const [action, body, origin, expected] of [
    ['release', {reason: 'Synthetic review', confirmed: true}, 'https://foreign.example', 403],
    ['activate', {reason: 'Synthetic review', confirmed: true}, 'https://staff.example', 400],
    ['release', {reason: 'Synthetic review', confirmed: true, actorUserId: id}, 'https://staff.example', 400],
  ]) {
    const result = await harness('STAFF', action, body, origin);
    assert.equal(result.response.status, expected);
    assert.equal(result.calls.length, 0);
  }
});
test('verified Staff commands forward only the known endpoint and server token', async () => {
  const result = await harness('STAFF');
  assert.equal(result.response.status, 200);
  assert.equal(result.calls[0][0], 'staff/turnarounds/' + id + '/release');
  assert.deepEqual(JSON.parse(result.calls[0][1].body), {reason: 'Synthetic review'});
  assert.equal(result.calls[0][1].headers.Authorization, 'Bearer server-only-test-token');
  assert.equal((await result.response.text()).includes('server-only-test-token'), false);
});

 test('configured public HTTPS origin works behind an internal proxy and rejects forged origins', async () => {
 const previous = process.env.APP_ORIGIN; process.env.APP_ORIGIN = 'https://staff.example';
 try {
 const body = {reason:'Synthetic review',confirmed:true};
 const allowed = await harness('STAFF', 'release', body, 'https://staff.example', 'http://localhost:10000');
 assert.equal(allowed.response.status, 200); assert.equal(allowed.calls.length, 1);
 const denied = await harness('STAFF', 'release', body, 'https://foreign.example', 'http://localhost:10000');
 assert.equal(denied.response.status, 403); assert.equal(denied.calls.length, 0);
 } finally { if(previous===undefined)delete process.env.APP_ORIGIN;else process.env.APP_ORIGIN=previous; }
 });
