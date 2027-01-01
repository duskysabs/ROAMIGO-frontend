import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

const source=await readFile(new URL('../lib/operations/presentation.ts',import.meta.url),'utf8');
const {outputText}=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext}});
const {humanizeOperationsValue,presentOperationsField}=await import('data:text/javascript;base64,'+Buffer.from(outputText).toString('base64'));

test('operational enums are presented as readable labels',()=>{
  assert.equal(humanizeOperationsValue('AWAITING_PAYMENT'),'Awaiting Payment');
  assert.equal(presentOperationsField('Method','E_WALLET'),'E Wallet');
  assert.equal(presentOperationsField('Method','BANK_TRANSFER'),'Bank Transfer');
});

test('provider channels keep the provider and method distinct',()=>{
  assert.equal(presentOperationsField('Channel','paymongo:test'),'PayMongo · Test');
  assert.equal(presentOperationsField('Channel','manual:CASH'),'Manual · Cash');
  assert.equal(presentOperationsField('Customer','JOHN CODILLA'),'JOHN CODILLA');
});
