import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';
const source=await readFile(new URL('../lib/operations/records.ts',import.meta.url),'utf8');
const {outputText}=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext}});
const {parseRecords,calendarDays,recordsForDay,bookingGuidance,bookingActivityGroups,recordsPageNumber,recordsReturnPath}=await import('data:text/javascript;base64,'+Buffer.from(outputText).toString('base64'));
const id='00000000-0000-4000-8000-000000000001';
test('calendar uses Manila day boundaries and excludes a midnight return from the next day',()=>{
  const rows=[{id,fields:{},startsAt:'2026-12-02T16:00:00Z',endsAt:'2026-12-03T16:00:00Z'}];
  assert.equal(recordsForDay(rows,'2026-12-02').length,0);
  assert.equal(recordsForDay(rows,'2026-12-03').length,1);
  assert.equal(recordsForDay(rows,'2026-12-04').length,0);
  assert.equal(calendarDays('2028-02').length,29);
});
test('invalid records and navigation identifiers fail closed',()=>{
  const valid={page:1,total:1,metrics:[],rows:[{id,bookingId:id,fields:{Status:'PAID'}}]};
  assert.equal(parseRecords(valid).rows[0].fields.Status,'PAID');
  for(const row of [{...valid.rows[0],bookingId:'//other.example'},{...valid.rows[0],fields:{Amount:2}},{...valid.rows[0],startsAt:'invalid'}])assert.throws(()=>parseRecords({...valid,rows:[row]}));
});


test('booking guidance links only actionable known states to established workflows',()=>{
  const row={id,bookingId:id,fields:{},status:'BOOKING_REVIEW'};
  assert.equal(bookingGuidance(row).action.href,`/staff/bookings/${id}?review=1`);
  assert.equal(bookingGuidance({...row,status:'AWAITING_PAYMENT'}).action.href,`/accounting/payments?view=review&bookingId=${id}`);
  assert.equal(bookingGuidance({...row,status:'RECOVERY_REQUIRED'}).action.href,'/accounting/assignments');
  for(const status of ['CANCELLED','REJECTED','EXPIRED','COMPLETED','IN_PROGRESS','UNRECOGNIZED'])assert.equal(bookingGuidance({...row,status}).action,undefined);
  assert.equal(bookingGuidance({...row,bookingId:'//foreign.example'}).action,undefined);
});

test('booking activity retains unknown evidence and separates refunds, Driver reports and turnaround',()=>{
  const rows=['Payment','Refund','Driver dispatch','Driver report','Trip completion report','Driver turnaround','Future evidence'].map((Section,index)=>({id:String(index),fields:{Section}}));
  const groups=bookingActivityGroups(rows);
  assert.deepEqual(groups.map(group=>group.rows.length),[2,3,1,1]);
  assert.equal(groups.flatMap(group=>group.rows).length,rows.length);
  assert.deepEqual(bookingActivityGroups([]).map(group=>group.rows.length),[0,0,0]);
});


test('record pages and return navigation reject unsafe or malformed values',()=>{
  assert.equal(recordsPageNumber('3'),3);
  for(const value of [null,'0','-1','1.5','9999999999999999','oops'])assert.equal(recordsPageNumber(value),1);
  const target='/accounting/payments?view=pending&search=Synthetic&page=2';
  assert.equal(recordsReturnPath(target),target);
  const customer='/staff/customers?search=Santos&page=2&detail='+id;
  assert.equal(recordsReturnPath(customer),customer);
  for(const value of ['https://foreign.example','//foreign.example','/admin','/staff/bookings/other','/staff/bookings#hidden','/accounting/payments\\evil',undefined])assert.equal(recordsReturnPath(value),'/staff/bookings');
});
