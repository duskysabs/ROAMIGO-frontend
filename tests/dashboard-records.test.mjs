import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';
const source=await readFile(new URL('../lib/dashboards/records.ts',import.meta.url),'utf8');
const {outputText}=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}});
const {parseBookingSummary,parseAccountingSummary,dashboardMoney,dashboardReference}=await import('data:text/javascript;base64,'+Buffer.from(outputText).toString('base64'));
const asOf='2026-12-01T00:00:00.000Z';
const booking={asOf,totalBookings:0,underReview:0,awaitingPayment:0,cancelled:0,upcomingTrips:0,pendingAssignments:0,fleet:[],recentBookings:[]};
const accounting={asOf,grossCollections:'0.00',verifiedPayments:0,outstandingBalance:'0.00',unpaidBookings:0,overdueBalance:'0.00',overdueBookings:0,refundRequests:0,pendingReceipts:0,pendingAssignments:0,recentPayments:[],followUp:[]};
test('real empty summaries remain valid without invented rows',()=>{
  assert.deepEqual(parseBookingSummary(booking),booking); assert.deepEqual(parseAccountingSummary(accounting),accounting);
});
test('malformed totals, dates and excessive recent rows fail instead of becoming zeros',()=>{
  for(const v of [{...booking,totalBookings:-1},{...booking,asOf:'invalid'},{...booking,recentBookings:Array(7).fill({})},{...booking,fleet:[{id:'bad',name:'VAN',total:0,operational:1}]}]) assert.throws(()=>parseBookingSummary(v));
  for(const v of [{...accounting,grossCollections:3700},{...accounting,outstandingBalance:'NaN'},{...accounting,overdueBookings:1.5},{...accounting,followUp:[{id:'bad'}]}]) assert.throws(()=>parseAccountingSummary(v));
});
test('large monetary totals preserve decimal evidence when displayed',()=>{
  assert.equal(dashboardMoney('900719925474099.91'),'₱900,719,925,474,099.91');
  assert.equal(dashboardMoney('0.00'),'₱0.00'); assert.throws(()=>dashboardMoney('1e3'));
});
test('dashboard references are short and reject malformed identifiers',()=>{
  assert.equal(dashboardReference('00000000-0000-4000-8000-000000000001'),'00000000');
  assert.throws(()=>dashboardReference('not-a-booking-id'));
});
