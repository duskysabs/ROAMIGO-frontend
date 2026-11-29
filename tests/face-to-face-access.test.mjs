import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";
const url = value => "data:text/javascript;base64," + Buffer.from(value).toString("base64");
let instance = 0;
async function harness(role, operation, body, origin = "https://roamigo.example", query = "") {
  const mock = url(`export const state={calls:[]}; export const instance=${++instance};
export const NextResponse={json:(body,status)=>Response.json(body,status)};
export class BackendRequestError extends Error {constructor(message,status,body){super(message);this.status=status;this.body=body;}}
export const getSessionState=async()=>(${JSON.stringify(role ? {status:"authenticated",user:{role}} : {status:"unauthenticated"})});
export const getAccessToken=async()=>"synthetic-server-token";
export const isStaffRole=role=>["STAFF","ADMIN"].includes(role);
export const isRecord=value=>!!value&&typeof value==="object"&&!Array.isArray(value);
export const backendRequest=async(...args)=>{state.calls.push(args);return {id:"synthetic"};};`);
  const source = await readFile(new URL('../app/api/staff/face-to-face/[operation]/route.ts',import.meta.url),'utf8');
  const compiled = ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext}}).outputText.replace(/from (["'])([^"']+)\1/g,()=>"from "+JSON.stringify(mock));
  const route = await import(url(compiled)); const state = (await import(mock)).state;
  const request = new Request(`https://roamigo.example/api/staff/face-to-face/${operation}${query}`,{method:body ? "POST":"GET",headers:{origin,"Content-Type":"application/json"},...(body?{body:JSON.stringify(body)}:{})});
  return {response:await route[body?"POST":"GET"](request,{params:Promise.resolve({operation})}),calls:state.calls};
}
test('anonymous, Customer and Driver operator commands never reach the backend',async()=>{
  for(const role of [null,'CUSTOMER','DRIVER']) {
    const result=await harness(role,'submit',{quoteId:'fixture',idempotencyKey:'fixture'});
    assert.equal(result.response.status,role?403:401); assert.equal(result.calls.length,0);
  }
});
test('operator proxy rejects foreign origins, unknown operations, privileged fields and broad searches',async()=>{
  for(const [operation,body,origin,query,status] of [
    ['submit',{},'https://foreign.example','',403],['delete',{},undefined,'',404],['quote',{salesChannel:'ONLINE'},undefined,'',400],
    ['customers',undefined,undefined,'?q=ab',400],['customers',undefined,undefined,'?q=Synthetic&role=ADMIN',400],
  ]) {const result=await harness('STAFF',operation,body,origin,query);assert.equal(result.response.status,status);assert.equal(result.calls.length,0);}
});
test('verified Staff and Admin commands forward only the known operator endpoint and server token',async()=>{
  for(const role of ['STAFF','ADMIN']) {
    const result=await harness(role,'submit',{quoteId:'fixture',idempotencyKey:'same-command'});
    assert.equal(result.response.status,201); assert.equal(result.calls[0][0],'staff/bookings/face-to-face');
    assert.equal(result.calls[0][1].headers.Authorization,'Bearer synthetic-server-token');
  }
});
