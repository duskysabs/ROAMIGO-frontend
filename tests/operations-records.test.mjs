import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';
const source=await readFile(new URL('../lib/operations/records.ts',import.meta.url),'utf8');
const {outputText}=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext}});
const {parseRecords,calendarDays,recordsForDay}=await import('data:text/javascript;base64,'+Buffer.from(outputText).toString('base64'));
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
