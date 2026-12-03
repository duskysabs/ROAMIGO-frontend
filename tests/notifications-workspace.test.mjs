import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';
const dataUrl = source => 'data:text/javascript;base64,' + Buffer.from(source).toString('base64');
const original = await readFile(new URL('../app/api/staff/workspace/[resource]/route.ts', import.meta.url), 'utf8');
const compiled = ts.transpileModule(original, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
let instance = 0;
async function harness(role = 'STAFF') {
  const mock = dataUrl(`export const state={calls:[]};export const NextResponse={json:(...args)=>Response.json(...args)};
    export class BackendRequestError extends Error{constructor(message,status){super(message);this.status=status;}}
    export const getSessionState=async()=>(${JSON.stringify(role ? {status:'authenticated',user:{role}} : {status:'unauthenticated'})});
    export const getAccessToken=async()=> 'private-server-token';
    export const isStaffRole=role=>['ADMIN','STAFF'].includes(role);
    export const backendRequest=async(...args)=>{state.calls.push(args);return {items:[],nextCursor:null};};
    export const instance=${++instance};`);
  const route = await import(dataUrl(compiled.replace(/from (["'])([^"']+)\1/g, (_match,_quote,_name) => 'from ' + JSON.stringify(mock))));
  return { route, state:(await import(mock)).state };
}
const context = {params:Promise.resolve({resource:'notifications'})};
test('category and read status are forwarded as backend filters', async()=>{
  const {route,state}=await harness();
  const response=await route.GET(new Request('https://staff.example/api/staff/workspace/notifications?type=PAYMENT&status=unread'),context);
  assert.equal(response.status,200);const query=new URL(state.calls[0][0],'https://backend.example').searchParams;
  assert.equal(query.get('type'),'PAYMENT');assert.equal(query.get('status'),'unread');
});
test('invalid filters and non-operator sessions never reach the backend',async()=>{
  for(const [role,query,status] of [['STAFF','type=UNKNOWN',400],['STAFF','status=unknown',400],['CUSTOMER','',403],['DRIVER','',403],[null,'',401]]){
    const h=await harness(role);assert.equal((await h.route.GET(new Request('https://staff.example/api/staff/workspace/notifications?'+query),context)).status,status);assert.equal(h.state.calls.length,0);
  }
});
test('read changes honor configured public origin and reject actor injection',async()=>{
  const old=process.env.APP_ORIGIN;process.env.APP_ORIGIN='https://staff.example';
  try { for(const [origin,body,status]of [['https://staff.example',{id:'all'},200],['https://evil.example',{id:'all'},403],['https://staff.example',{id:'all',actorId:'forged'},400]]){
    const h=await harness();const response=await h.route.PATCH(new Request('http://localhost:10000/api/staff/workspace/notifications',{method:'PATCH',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify(body)}),context);
    assert.equal(response.status,status);assert.equal(h.state.calls.length,status===200?1:0);
  }}finally{if(old===undefined)delete process.env.APP_ORIGIN;else process.env.APP_ORIGIN=old;}
});
