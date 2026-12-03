import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';
const source = await readFile(new URL('../lib/operations/navigation.ts', import.meta.url), 'utf8');
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } });
const { operationsNavigation, operationsInboxHref, isOperationsLinkActive } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);

test('only operator roles receive both operational navigation groups', () => {
  for (const role of ['STAFF', 'ADMIN']) assert.deepEqual(operationsNavigation(role).map(group => group.id), ['booking', 'accounting']);
  for (const role of ['CUSTOMER', 'DRIVER', null]) assert.deepEqual(operationsNavigation(role), []);
});

test('detail routes select their section without selecting overview or prefix collisions', () => {
  assert.equal(isOperationsLinkActive('/staff/bookings/new', '/staff/bookings'), true);
  assert.equal(isOperationsLinkActive('/staff/bookings/123', '/staff/bookings'), true);
  assert.equal(isOperationsLinkActive('/staff/bookings/123', '/staff'), false);
  assert.equal(isOperationsLinkActive('/staff/bookings-other', '/staff/bookings'), false);
  assert.equal(isOperationsLinkActive('/accounting/payments', '/accounting'), false);
  assert.equal(isOperationsLinkActive('/accounting/payments', '/accounting/payments'), true);
});

test('notifications use one shared route rather than duplicate functional-group links', () => {
  assert.equal(operationsInboxHref, '/staff/notifications');
  for (const role of ['STAFF','ADMIN']) assert.equal(operationsNavigation(role).flatMap(group => group.links).filter(link => link.href.endsWith('/notifications')).length, 0);
});

test('workspace consolidates calendar, deadlines, balances and reports without duplicate sidebar entries',()=>{
  const links=operationsNavigation('STAFF').flatMap(group=>group.links);
  for(const retired of ['/staff/calendar','/staff/turnarounds','/accounting/deadlines','/accounting/receivables','/accounting/customers','/accounting/reports']) assert.equal(links.some(link=>link.href===retired),false);
  assert.equal(links.find(link=>link.href==='/accounting/assignments').label,'Allocation & recovery');
});
