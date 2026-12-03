import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';
const dataUrl=source=>'data:text/javascript;base64,'+Buffer.from(source).toString('base64');
const compile=source=>ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const recordsUrl=dataUrl(compile(await readFile(new URL('../lib/operations/records.ts',import.meta.url),'utf8')));
let instance=0;
async function harness(file,role='STAFF'){
  const mock=dataUrl(`export {parseRecords,recordId,recordResources} from ${JSON.stringify(recordsUrl)};
    export const state={calls:[]};export const NextResponse={json:(...args)=>Response.json(...args)};
    export class BackendRequestError extends Error{constructor(message,status){super(message);this.status=status;}}
    export const getSessionState=async()=>(${JSON.stringify(role?{status:'authenticated',user:{role}}:{status:'unauthenticated'})});
    export const getAccessToken=async()=>'private-server-token';export const isStaffRole=role=>['ADMIN','STAFF'].includes(role);
    export const backendRequest=async(...args)=>{state.calls.push(args);return ${file==='operations-profile'?"{firstName:'Test',lastName:'Staff',phoneNumber:'+639000000000',homeAddress:''}":'{page:1,total:0,metrics:[],rows:[]}'};};export const instance=${++instance};`);
  const source=compile(await readFile(new URL(`../app/api/${file==='operations-profile'?'operations-profile':'operations/[resource]'}/route.ts`,import.meta.url),'utf8'));
  const route=await import(dataUrl(source.replace(/from (["'])([^"']+)\1/g,()=>'from '+JSON.stringify(mock))));
  return {route,state:(await import(mock)).state};
}
const context={params:Promise.resolve({resource:'payments'})};
test('record reads deny non-operators and unsafe filters before backend access',async()=>{
  for(const role of [null,'CUSTOMER','DRIVER']){const h=await harness('records',role);assert.equal((await h.route.GET(new Request('https://staff.example/api/operations/payments'),context)).status,role?403:401);assert.equal(h.state.calls.length,0);}
  for(const query of ['page=0','actor=forged','month=2026-13','view=INVALID','id=../other']){const h=await harness('records');assert.equal((await h.route.GET(new Request('https://staff.example/api/operations/payments?'+query),context)).status,400);assert.equal(h.state.calls.length,0);}
});
test('verified record read forwards only known server endpoint and token',async()=>{
  const h=await harness('records');assert.equal((await h.route.GET(new Request('https://staff.example/api/operations/payments?view=history'),context)).status,200);
  assert.equal(h.state.calls[0][0],'staff/records/payments?page=1&limit=30&view=history');assert.equal(h.state.calls[0][1].headers.Authorization,'Bearer private-server-token');
});
test('profile mutations reject foreign origins and role injection',async()=>{
  const previous=process.env.APP_ORIGIN;process.env.APP_ORIGIN='https://staff.example';
  try{for(const [origin,body,status]of [['https://other.example',{},403],['https://staff.example',{firstName:'Test',lastName:'Staff',phoneNumber:'+639000000000',homeAddress:'',role:'ADMIN'},400]]){
    const h=await harness('operations-profile');assert.equal((await h.route.PATCH(new Request('http://localhost:10000/api/operations-profile',{method:'PATCH',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify(body)}))).status,status);assert.equal(h.state.calls.length,0);
  }}finally{if(previous===undefined)delete process.env.APP_ORIGIN;else process.env.APP_ORIGIN=previous;}
});

test('profile writes use the signed-in endpoint and allow only editable contact fields',async()=>{
  const previous=process.env.APP_ORIGIN;process.env.APP_ORIGIN='https://staff.example';
  try{
    const h=await harness('operations-profile','ADMIN');
    const body={firstName:'  Test  ',lastName:'Staff',phoneNumber:'+639000000000',homeAddress:'  Cebu  '};
    const response=await h.route.PATCH(new Request('http://localhost:10000/api/operations-profile',{method:'PATCH',headers:{origin:'https://staff.example','Content-Type':'application/json'},body:JSON.stringify(body)}));
    assert.equal(response.status,200);assert.equal(h.state.calls[0][0],'user-profiles/me');assert.deepEqual(JSON.parse(h.state.calls[0][1].body),{firstName:'Test',lastName:'Staff',phoneNumber:'+639000000000',homeAddress:'Cebu'});
    assert.equal(h.state.calls[0][1].headers.Authorization,'Bearer private-server-token');
  }finally{if(previous===undefined)delete process.env.APP_ORIGIN;else process.env.APP_ORIGIN=previous;}
});

test('profile edits can preserve an existing missing phone number',async()=>{
  const previous=process.env.APP_ORIGIN;process.env.APP_ORIGIN='https://staff.example';
  try{
    const h=await harness('operations-profile');
    const response=await h.route.PATCH(new Request('http://localhost:10000/api/operations-profile',{method:'PATCH',headers:{origin:'https://staff.example','Content-Type':'application/json'},body:JSON.stringify({firstName:'Test',lastName:'Staff',phoneNumber:'',homeAddress:''})}));
    assert.equal(response.status,200);assert.equal(Object.hasOwn(JSON.parse(h.state.calls[0][1].body),'phoneNumber'),false);
  }finally{if(previous===undefined)delete process.env.APP_ORIGIN;else process.env.APP_ORIGIN=previous;}
});
