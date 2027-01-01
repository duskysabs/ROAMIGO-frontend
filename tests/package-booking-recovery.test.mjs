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
    export const useBookingAdvancePolicy=()=>({policy:null,blocked:false,loading:false,error:'',acceptError:()=>false,refresh:async()=>({})});
    export const manilaDateTime=value=>new Date(value+'+08:00');
    export const formatAdvanceDeparture=value=>value;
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

test('Tour Package category selection uses the same passenger-aware cards and preserves other preferences', async () => {
  const { state, render } = await harness();
  state.values[2] = 'customize';
  const before = { ...state.values[3] };
  const selector = nodes(render()).find(node => node.props?.id === 'package-vehicle');
  assert.equal(selector.props.passengerCount, before.passengerCount);
  assert.equal(selector.props.value, before.vehicleTypeId);
  assert.deepEqual(selector.props.vehicleTypes.map(type => type.id), ['van']);
  selector.props.onChange('van');
  assert.deepEqual(state.values[3], { ...before, vehicleTypeId: 'van' });
});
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

test('quotation requests lock preferences and ignore duplicate submits until completion', async () => {
  const original = globalThis.fetch;
  let resolve;
  let calls = 0;
  globalThis.fetch = () => { calls++; return new Promise(done => { resolve = done; }); };
  try {
    const { render, state } = await harness();
    state.values[2] = 'customize';
    const submit = () => nodes(render()).find(node => node.type === 'form').props.onSubmit({ preventDefault() {} });
    const first = submit();
    assert.equal(nodes(render()).find(node => node.type === 'fieldset').props.disabled, true);
    await submit();
    assert.equal(calls, 1);
    resolve(Response.json({ quoteId: 'quote-two', currency: 'PHP', finalQuotedPrice: '4500', expiresAt: '2099-12-01T00:00:00Z' }));
    await first;
    assert.equal(state.values[2], 'review');
    assert.equal(state.values[5].quoteId, 'quote-two');
  } finally { globalThis.fetch = original; }
});

test('expired quote session retains preferences and offers login in a separate tab', async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async () => Response.json({}, { status: 401 });
  try {
    const { render, state } = await harness();
    state.values[2] = 'customize';
    const before = structuredClone(state.values[3]);
    await nodes(render()).find(node => node.type === 'form').props.onSubmit({ preventDefault() {} });
    assert.equal(state.values[2], 'customize');
    assert.deepEqual(state.values[3], before);
    assert.equal(button(render(), 'Log in in another tab').props.target, '_blank');
    assert.equal(nodes(render()).find(node => node.type === 'fieldset').props.disabled, false);
  } finally { globalThis.fetch = original; }
});

test('invalid quote dates, amounts and currencies remain recoverable instead of rendering review', async () => {
  const original = globalThis.fetch;
  try {
    for (const invalid of [{ expiresAt: 'invalid' }, { finalQuotedPrice: 'NaN' }, { finalQuotedPrice: '-1' }, { finalQuotedPrice: '' }, { currency: 'USD' }, { quoteId: '' }]) {
      globalThis.fetch = async () => Response.json({ quoteId: 'quote-two', currency: 'PHP', finalQuotedPrice: '4500', expiresAt: '2099-12-01T00:00:00Z', ...invalid });
      const { render, state } = await harness();
      state.values[2] = 'customize';
      await nodes(render()).find(node => node.type === 'form').props.onSubmit({ preventDefault() {} });
      assert.equal(state.values[2], 'customize');
      assert.ok(nodes(render()).some(node => node.props?.role === 'alert'));
    }
  } finally { globalThis.fetch = original; }
});
