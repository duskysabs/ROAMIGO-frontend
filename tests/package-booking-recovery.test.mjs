import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';
const data = source => 'data:text/javascript;base64,' + Buffer.from(source).toString('base64');
let instance = 0;
async function harness() {
  const mockUrl = data(`export const state={values:[],refs:[],index:0,refIndex:0};
    export function useState(initial){const index=state.index++;if(!(index in state.values))state.values[index]=typeof initial==='function'?initial():initial;return [state.values[index],value=>{state.values[index]=typeof value==='function'?value(state.values[index]):value}];}
    export function useRef(initial){const index=state.refIndex++;return state.refs[index]??(state.refs[index]={current:initial});}
    export const useEffect=()=>{}; export const useRouter=()=>({push:()=>{throw Error('Must retain recovery instead of navigating away')}});
    export const createEmptyBookingDraft=()=>({travelDate:'2099-12-16',preferredStartTime:'08:00',passengerCount:1,pickupLocation:'Synthetic pickup',vehicleTypeId:'van',specialRequests:'First line\\nSecond line'});
    export const validateBookingDetails=()=>({}); export const earliestBookingDateValue=()=> '2099-01-01';
    export const formatCurrency=value=>String(value); export default function Component(){};export const instance=${++instance};`);
  const jsxUrl=data('export const jsx=(type,props)=>({type,props});export const jsxs=jsx;');
  const source=await readFile(new URL('../components/tour-packages/BookingWizard.tsx',import.meta.url),'utf8');
  const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText.replace(/^import (.*?) from (["'])([^"']+)\2/gm,(_m,imports,_q,path)=>'import '+imports+' from '+JSON.stringify(path==='react/jsx-runtime'?jsxUrl:mockUrl));
  const {default:Wizard}=await import(data(compiled));const {state}=await import(mockUrl);
  const props={tourPackage:{id:'package',name:'Test package',heroImage:{path:'/test.jpg',alt:'Test package'},estimatedDurationMinutes:180,stops:[]},vehicleTypes:[{id:'van',name:'Van',maximumPassengerCapacity:8}]};
  const render=()=>{state.index=0;state.refIndex=0;return Wizard(props)};
  render();state.values[2]='review';state.values[5]={quoteId:'quote-one',currency:'PHP',finalQuotedPrice:'3700',expiresAt:'2099-12-01T00:00:00Z'};
  return {state,render};
}
function nodes(tree){return !tree||typeof tree!=='object'?[]:Array.isArray(tree)?tree.flatMap(nodes):[tree,...nodes(tree.props?.children)];}
function button(tree,label){return nodes(tree).find(node=>node.props?.children===label);}
test('Customer server errors lock editing and retries preserve the original command',async()=>{
  const original=globalThis.fetch;const calls=[];globalThis.fetch=async(_url,init)=>{calls.push(JSON.parse(init.body));return Response.json({message:'uncertain'},{status:503})};
  try{const {render,state}=await harness();await button(render(),'Submit Booking Request').props.onClick();assert.equal(state.values[0],true);assert.equal(button(render(),'Edit Preferences').props.disabled,true);assert.ok(button(render(),'Retry same submission'));await button(render(),'Retry same submission').props.onClick();assert.deepEqual(calls[0],calls[1]);globalThis.fetch=async()=>Response.json({id:'booking-one',bookingStatus:'AWAITING_PAYMENT'},{status:201});await button(render(),'Retry same submission').props.onClick();assert.equal(state.values[2],'submitted');}finally{globalThis.fetch=original;}
});
test('Customer network, invalid success and expired session results retain recovery',async()=>{
  const original=globalThis.fetch;try{for(const result of ['network','invalid','unauthorized']){globalThis.fetch=async()=>{if(result==='network')throw Error('Lost response');return Response.json({}, {status:result==='unauthorized'?401:201})};const {render,state}=await harness();await button(render(),'Submit Booking Request').props.onClick();assert.equal(state.values[0],true);assert.equal(button(render(),'Edit Preferences').props.disabled,true);}}finally{globalThis.fetch=original;}
});
test('package review shows entered multiline special requests and omits an empty optional field',async()=>{
 const {render,state}=await harness();let tree=render();assert.ok(nodes(tree).some(node=>node.props?.children==='First line\nSecond line'));state.values[3].specialRequests='  ';tree=render();assert.equal(nodes(tree).some(node=>node.props?.children==='Special requests'),false);
});
