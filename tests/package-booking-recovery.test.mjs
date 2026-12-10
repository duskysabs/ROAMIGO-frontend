import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

const data = source => 'data:text/javascript;base64,' + Buffer.from(source).toString('base64');
const bookingId = '11111111-1111-4111-8111-111111111111';
let instance = 0;
async function compile(path, rewrite) {
  const source = await readFile(new URL(path, import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } });
  return data(outputText.replace(/^import (.*?) from (["'])([^"']+)\2/gm, (_m, imports, _q, name) => 'import ' + imports + ' from ' + JSON.stringify(rewrite(name))));
}
async function harness() {
  const mockUrl = data(`export const state={values:[],refs:[],index:0,refIndex:0,navigation:[],refreshes:0,quote:{quoteId:'quote-one',currency:'PHP',totalDistanceKm:'42',estimatedDurationMinutes:90,finalQuotedPrice:'3700',expiresAt:'2099-12-31T00:00:00Z'}};
    export function useState(initial){const index=state.index++;if(!(index in state.values))state.values[index]=typeof initial==='function'?initial():initial;return [state.values[index],value=>{state.values[index]=typeof value==='function'?value(state.values[index]):value}];}
    export function useRef(initial){const index=state.refIndex++;return state.refs[index]??(state.refs[index]={current:initial});}
    export const useEffect=()=>{}; export const useRouter=()=>({push:path=>state.navigation.push(path)});
    export const createEmptyBookingDraft=()=>({travelDate:'2099-12-16',preferredStartTime:'08:00',passengerCount:1,pickupLocation:'Synthetic pickup',pickupPlace:{placeId:'selected',formattedAddress:'Synthetic pickup'},vehicleTypeId:'van',specialRequests:'First line\\nSecond line'});
    export const createEmptyTripDraft=()=>({pickup:{id:'pickup'},dropoff:{id:'dropoff'},additionalStops:[]});
    export const validateBookingDetails=()=>({});
    export const useLiveQuote=props=>{state.quoteOptions=props;return {quote:state.quote,error:null,updating:false,refresh:()=>{state.refreshes++}}};
    export const useBookingAdvancePolicy=()=>({policy:null,blocked:false,loading:false,error:'',acceptError:()=>false});
    export const manilaDateTime=value=>new Date(value+'+08:00');
    export const Alert='alert',Button='button',FormField='field',Textarea='textarea';
    export default function Component(){}; export const instance=${++instance};`);
  const jsxUrl = data('export const jsx=(type,props)=>({type,props});export const jsxs=jsx;');
  const mapUrl = await compile('../lib/bookings/route-map.ts', () => mockUrl);
  const integrationUrl = await compile('../lib/bookings/integration.ts', name => name === './route-map' ? mapUrl : mockUrl);
  const wizardUrl = await compile('../components/tour-packages/BookingWizard.tsx', name => name === 'react/jsx-runtime' ? jsxUrl : name === '@/lib/bookings/integration' ? integrationUrl : mockUrl);
  const { default: Wizard } = await import(wizardUrl);
  const { state } = await import(mockUrl);
  const props = { tourPackage: { id: 'package', name: 'Test package', estimatedDurationMinutes: 180, stops: [] }, vehicleTypes: [{ id: 'van', name: 'Van', maximumPassengerCapacity: 8 }] };
  const render = () => { state.index = 0; state.refIndex = 0; return Wizard(props); };
  render(); state.values[1] = 'review';
  return { state, render };
}
function nodes(tree) { return !tree || typeof tree !== 'object' ? [] : Array.isArray(tree) ? tree.flatMap(nodes) : [tree, ...nodes(tree.props?.children)]; }
function summary(tree) { return nodes(tree).find(node => typeof node.props?.onQuote === 'function'); }
function button(tree, label) { return nodes(tree).find(node => node.props?.children === label); }

test('package vehicle changes preserve pickup, schedule and requests through shared trip details', async () => {
  const { state, render } = await harness();
  state.values[1] = 'customize';
  const before = structuredClone(state.values[2]);
  const details = nodes(render()).find(node => node.props?.durationMinutes === 180 && node.props?.draft && node.props?.vehicleTypes);
  assert.ok(details);
  details.props.onChange({ ...details.props.draft, vehicleTypeId: 'sedan' });
  assert.deepEqual(state.values[2], { ...before, vehicleTypeId: 'sedan' });
});

test('uncertain package submissions freeze quoting and retry the original command', async t => {
  const original = globalThis.fetch; t.after(() => { globalThis.fetch = original; });
  const calls = [];
  globalThis.fetch = async (_url, init) => { calls.push(JSON.parse(init.body)); return Response.json({ message: 'Unavailable' }, { status: 503 }); };
  const { render, state } = await harness();
  await summary(render()).props.onSubmit();
  assert.equal(state.values[0], true);
  assert.equal(button(render(), 'Back').props.disabled, true);
  assert.equal(state.quoteOptions.frozen, true);
  await summary(render()).props.onSubmit();
  assert.deepEqual(calls[0], calls[1]);
  globalThis.fetch = async () => Response.json({ id: bookingId, bookingStatus: 'AWAITING_PAYMENT' }, { status: 201 });
  await summary(render()).props.onSubmit();
  assert.deepEqual(state.navigation, ['/my-bookings/' + bookingId + '?checkout=ready']);
});

test('network errors, malformed success and expired sessions retain recovery and the draft', async t => {
  const original = globalThis.fetch; t.after(() => { globalThis.fetch = original; });
  for (const result of ['network', 'invalid', 'unauthorized']) {
    globalThis.fetch = async () => { if (result === 'network') throw Error('Lost response'); return Response.json({}, { status: result === 'unauthorized' ? 401 : 201 }); };
    const { render, state } = await harness();
    const before = structuredClone(state.values[2]);
    await summary(render()).props.onSubmit();
    assert.equal(state.values[0], true);
    assert.deepEqual(state.values[2], before);
    assert.equal(state.refreshes, 0);
    assert.equal(button(render(), 'Back').props.disabled, true);
    if (result === 'unauthorized') assert.equal(button(render(), 'Log in in another tab').props.target, '_blank');
  }
});

test('package review retains multiline requests and distinguishes the fixed itinerary', async () => {
  const { render } = await harness();
  const review = nodes(render()).find(node => node.props?.fixedRoute);
  assert.match(review.props.draft.notes, /Requested pickup \/ drop-off: Synthetic pickup/);
  assert.match(review.props.draft.notes, /First line\nSecond line/);
});

test('duplicate booking submissions are ignored while the first command is pending', async t => {
  const original = globalThis.fetch; t.after(() => { globalThis.fetch = original; });
  let complete; let count = 0;
  globalThis.fetch = () => { count++; return new Promise(resolve => { complete = resolve; }); };
  const { render } = await harness();
  const first = summary(render()).props.onSubmit();
  assert.equal(nodes(render()).find(node => node.type === 'fieldset').props.disabled, true);
  await summary(render()).props.onSubmit();
  assert.equal(count, 1);
  complete(Response.json({ id: bookingId, bookingStatus: 'AWAITING_PAYMENT' }, { status: 201 }));
  await first;
});

test('expired quotes refresh without submitting a booking', async t => {
  const original = globalThis.fetch; t.after(() => { globalThis.fetch = original; });
  globalThis.fetch = () => { throw Error('Must not submit an expired quote'); };
  const { render, state } = await harness();
  state.quote.expiresAt = '2000-01-01T00:00:00Z';
  await summary(render()).props.onSubmit();
  assert.equal(state.refreshes, 1);
  assert.equal(state.values[0], false);
});
