import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';
const data = source => 'data:text/javascript;base64,' + Buffer.from(source).toString('base64');
let instance = 0;
async function harness() {
  const mock = data(`export const state={session:{status:'authenticated',user:{role:'ADMIN'}},calls:[]};
    export const getSessionState=async()=>state.session,getAccessToken=async()=>'synthetic-token';
    export const NextResponse={json:(body,options)=>Response.json(body,options)};
    export class BackendRequestError extends Error{constructor(message,status,body){super(message);this.status=status;this.body=body;}}
    export const backendRequest=async(path,init)=>{state.calls.push({path,init});return path==='admin/integrations'&&init.method==='POST'?{secret:'synthetic-once'}:[]};
    export const isRecord=v=>!!v&&typeof v==='object'&&!Array.isArray(v);export const instance=${++instance};`);
  const source=await readFile(new URL('../app/api/admin/integrations/route.ts',import.meta.url),'utf8');
  const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
  const route=await import(data(compiled.replace(/from (["'])([^"']+)\1/g,()=> 'from '+JSON.stringify(mock))));
  return {...route,...await import(mock)};
}
const request=(body,origin='https://roamigo.test')=>new Request('https://roamigo.test/api/admin/integrations',{method:'POST',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify(body)});
test('anonymous, non-Admin and unavailable sessions cannot list integration keys',async()=>{
  for(const [session,status] of [[{status:'anonymous'},401],[{status:'authenticated',user:{role:'STAFF'}},403],[{status:'unavailable'},503]]){
    const h=await harness();h.state.session=session;assert.equal((await h.GET()).status,status);assert.equal(h.state.calls.length,0);
  }
});
test('cross-origin writes and unconfirmed revocation never reach the backend',async()=>{
  const h=await harness();
  assert.equal((await h.POST(request({operation:'create',name:'Demo',expiresAt:'2099-01-01'},'https://other.test'))).status,403);
  assert.equal((await h.POST(request({operation:'revoke',id:'00000000-0000-4000-8000-000000000001'}))).status,400);
  assert.equal(h.state.calls.length,0);
});
test('creation preserves the one-time response and disables caching',async()=>{
  const h=await harness();const response=await h.POST(request({operation:'create',name:'Synthetic partner',expiresAt:'2027-01-01T00:00:00Z'}));
  assert.equal(response.status,201);assert.equal(response.headers.get('Cache-Control'),'no-store');assert.deepEqual(await response.json(),{secret:'synthetic-once'});
  assert.deepEqual(JSON.parse(h.state.calls[0].init.body),{name:'Synthetic partner',expiresAt:'2027-01-01T00:00:00Z'});
});
test('callers cannot request broader key scopes',async()=>{
  const h=await harness();assert.equal((await h.POST(request({operation:'create',name:'Demo',expiresAt:'2027-01-01',scope:'admin'}))).status,400);assert.equal(h.state.calls.length,0);
});
