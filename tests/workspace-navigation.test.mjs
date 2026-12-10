import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';
const source = await readFile(new URL('../lib/staff/workspace-navigation.ts', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } });
const { workspaceFilters, notificationActionLabel } = await import('data:text/javascript;base64,' + Buffer.from(outputText).toString('base64'));
const id = '00000000-0000-4000-8000-000000000001';

test('directory URLs retain search, page and open record after returning or reloading', () => {
  const query = new URLSearchParams({ search: 'Santos & Reyes', page: '3', detail: id });
  const state = workspaceFilters(new URLSearchParams(query.toString()), 'customers', '2026-12');
  assert.equal(state.search, 'Santos & Reyes');
  assert.equal(state.page, 3);
  assert.equal(state.detail, id);
});

test('malformed URL state cannot create unbounded requests or select a foreign record', () => {
  const query = new URLSearchParams({ search: 'a'.repeat(200), page: '9007199254740992', detail: '//outside.example', month: '2026-99', category: 'ADMIN', status: 'deleted' });
  const state = workspaceFilters(query, 'fleet', '2026-12');
  assert.equal(state.search.length, 100);
  assert.equal(state.page, 1);
  assert.equal(state.detail, '');
  assert.equal(state.month, '2026-12');
  assert.equal(state.category, '');
  assert.equal(state.readStatus, '');
  for (const page of ['0', '-1', '1.5', 'NaN']) assert.equal(workspaceFilters(new URLSearchParams({ page }), 'fleet', '2026-12').page, 1);
});

test('notification cursor history restores the page and rejects malformed or oversized stacks', () => {
  const query = new URLSearchParams({ cursors: `${id},${id}`, category: 'PAYMENT', status: 'unread' });
  const state = workspaceFilters(query, 'notifications', '2026-12');
  assert.equal(state.page, 3);
  assert.deepEqual(state.cursors, [id, id]);
  assert.equal(state.category, 'PAYMENT');
  assert.equal(state.readStatus, 'unread');
  for (const cursors of ['invalid', Array(101).fill(id).join(',')]) assert.deepEqual(workspaceFilters(new URLSearchParams({ cursors }), 'notifications', '2026-12').cursors, []);
});

test('notification actions use descriptive labels for supported destinations', () => {
  assert.equal(notificationActionLabel('/staff/bookings/' + id + '?review=1'), 'Open booking');
  assert.equal(notificationActionLabel('/accounting/payments?view=review'), 'View payments');
  assert.equal(notificationActionLabel('/accounting/assignments'), 'View allocation');
  assert.equal(notificationActionLabel('/staff/profile'), 'View related record');
});
