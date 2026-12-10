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
const liveUrl = await moduleSource('../lib/accounting/live.ts');
const { readRecovery, saveRecovery, recoveryKey, parseRecovery, verifiedCommandResult, recoveryDestination } = await import(await moduleSource('../lib/accounting/recovery.ts', { './live': liveUrl }));
const actorId = '00000000-0000-4000-8000-000000000009', id = '00000000-0000-4000-8000-000000000031';
const request = { version: 1, actorId, resource: 'payments', command: { operation: 'record', id, values: { method: 'BANK_TRANSFER', amount: '6500.00', reference: 'QA-6500', reason: 'Synthetic full receipt' }, confirmed: true } };
const storage = () => { const entries = new Map(); return { getItem: key => entries.get(key) ?? null, setItem: (key,value) => entries.set(key,value), removeItem: key => entries.delete(key) }; };

test('a saved request survives a reload reader with its exact original decimal, reference and reason', () => {
  const tab = storage(); saveRecovery(tab, request);
  assert.deepEqual(readRecovery(tab, actorId), request);
  assert.equal(readRecovery(tab, actorId).command.values.amount, '6500.00');
  assert.equal(readRecovery(tab, '00000000-0000-4000-8000-000000000010'), null);
  assert.throws(() => parseRecovery(tab.getItem(recoveryKey(actorId)), '00000000-0000-4000-8000-000000000010'));
});
test('corrupt, mismatched or forged saved requests fail closed without deleting the record', () => {
  const tab = storage();
  for (const value of ['invalid JSON', JSON.stringify({ ...request, version: 2 }), JSON.stringify({ ...request, resource: 'admin' }), JSON.stringify({ ...request, command: { ...request.command, confirmed: false } }), JSON.stringify({ ...request, command: { ...request.command, values: { ...request.command.values, role: 'ADMIN' } } })]) {
    tab.setItem(recoveryKey(actorId), value); assert.throws(() => readRecovery(tab, actorId)); assert.equal(tab.getItem(recoveryKey(actorId)), value);
  }
});
test('storage refusal cannot be mistaken for a durably saved request', () => {
  assert.throws(() => saveRecovery({ setItem: () => { throw Error('blocked'); }, getItem: () => null }, request));
  assert.throws(() => saveRecovery({ setItem: () => {}, getItem: () => null }, request));
});
test('online support recovery accepts only confirmed server outcomes', () => {
  for (const operation of ['reconcile','expire']) {
    const online = { ...request, resource: 'online-payments', command: { operation, id, values: { reason: 'Synthetic provider investigation' }, confirmed: true } };
    assert.deepEqual(parseRecovery(JSON.stringify(online), actorId), online);
    assert.equal(verifiedCommandResult(online.command, {}), false);
    assert.equal(verifiedCommandResult(online.command, { reconciled: false, expired: false }), false);
    assert.equal(recoveryDestination(online), '/staff/bookings/' + id);
  }
  assert.equal(verifiedCommandResult({ operation: 'reconcile' }, { reconciled: true }), true);
  assert.equal(verifiedCommandResult({ operation: 'expire' }, { expired: true, bookingCancelled: true }), false);
  assert.equal(verifiedCommandResult({ operation: 'expire' }, { expired: true, bookingCancelled: false }), true);
});
