import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import ts from 'typescript';
const source=await readFile(new URL('../lib/bookings/display.ts',import.meta.url),'utf8');
const {outputText}=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext}});
const {formatBookingDate,formatBookingDateTime}=await import('data:text/javascript;base64,'+Buffer.from(outputText).toString('base64'));
test('Customer dates retain the Manila calendar day on a UTC host',()=>{assert.match(formatBookingDate('2026-12-02T18:00:00Z'),/Dec 3, 2026/);assert.match(formatBookingDateTime('2026-12-02T18:00:00Z'),/Dec 3, 2026.*2:00 AM/);});
