import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

const data = source => 'data:text/javascript;base64,' + Buffer.from(source).toString('base64');
const nodes = tree => !tree || typeof tree !== 'object' ? [] : Array.isArray(tree) ? tree.flatMap(nodes) : [tree, ...nodes(tree.props?.children)];
const stop = id => ({ id, searchText: id, location: { placeId: id, locationName: id, formattedAddress: id, latitude: 10.3, longitude: 123.9, serviceArea: 'CEBU_PH' }, activity: '', plannedStopMinutes: null });
const draft = { startDatetime: '2099-12-14T09:00', endDatetime: '2099-12-14T17:00', passengerCount: 4, vehicleTypeId: 'sedan', pickup: stop('pickup'), additionalStops: [], dropoff: stop('dropoff'), notes: 'Keep my notes' };
let instance = 0;
async function harness() {
  const mock = data(`
    export const state={values:[],refs:[],index:0,refIndex:0,blocked:false,quote:{quoteId:'current',currency:'PHP',totalDistanceKm:'42',estimatedDurationMinutes:90,finalQuotedPrice:'2100',expiresAt:'2099-12-31T00:00:00Z'}};
    export function useState(initial){const i=state.index++;if(!(i in state.values))state.values[i]=typeof initial==='function'?initial():initial;return [state.values[i],next=>state.values[i]=typeof next==='function'?next(state.values[i]):next];}
    export function useRef(initial){const i=state.refIndex++;return state.refs[i]??(state.refs[i]={current:initial});}
    export const useEffect=()=>{},startTransition=fn=>fn(),useRouter=()=>({push:()=>{}});
    export const createEmptyTripDraft=()=>(${JSON.stringify(draft)});
    export const validateTripDetails=()=>({}),validateTripRoute=()=>({});
    export const buildTripRequest=()=>({bookingType:'CUSTOM_TRIP',routePlaceIds:['pickup','dropoff']}),tripPlaceIds=()=>['pickup','dropoff'];
    export const draftMapPins=()=>[],routeMapPins=()=>[],isCebuLocation=()=>true,routeMatches=()=>false;
    export const useRoutePreview=()=>({route:null,phase:'ready',message:'',retry:()=>{},ensure:async()=>null});
    export const useLiveQuote=options=>{state.quoteOptions=options;return {quote:state.quote,updating:false,error:null,refresh:()=>{}}};
    export const useBookingAdvancePolicy=()=>({policy:null,blocked:state.blocked,loading:false,error:'',acceptError:()=>false});
    export const saveLoginDraft=()=>true,takeLoginDraft=()=>null,isSubmittedTrip=()=>false,tripRequest=()=>{throw Error('No network request expected')};
    export class TripRequestError extends Error {}
    export default function Component(){}
    export const instance=${++instance};
  `);
  const jsx = data('export const jsx=(type,props)=>({type,props});export const jsxs=jsx;export const Fragment=Symbol.for("react.fragment");');
  const source = await readFile(new URL('../components/bookings/CustomTripForm.tsx', import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } });
  const moduleUrl = data(outputText.replace(/^import (.*?) from (["'])([^"']+)\2/gm, (_match, imports, _quote, name) => 'import ' + imports + ' from ' + JSON.stringify(name === 'react/jsx-runtime' ? jsx : mock)));
  const { default: Form } = await import(moduleUrl);
  const { state } = await import(mock);
  const render = () => { state.index = 0; state.refIndex = 0; return Form({ vehicleTypes: [{ id: 'sedan', name: 'SEDAN', maximumPassengerCapacity: 4 }] }); };
  render();
  state.values[0] = 'review';
  return { render, state };
}

test('custom review keeps one quotation beside the map and outside the editable-details fieldset', async () => {
  const { render, state } = await harness();
  const tree = nodes(render());
  const sidebar = tree.find(node => node.type === 'aside' && node.props['aria-label'] === 'Route and quotation');
  assert.ok(sidebar);
  assert.equal(tree.filter(node => typeof node.props?.onQuote === 'function').length, 1);
  assert.equal(nodes(sidebar).filter(node => typeof node.props?.onQuote === 'function').length, 1);
  assert.equal(nodes(tree.find(node => node.type === 'fieldset')).some(node => typeof node.props?.onQuote === 'function'), false);
  assert.ok(nodes(sidebar).some(node => node.props?.review && Array.isArray(node.props?.pins)));
  const before = structuredClone(state.values[1]);
  tree.find(node => typeof node.props?.onEdit === 'function').props.onEdit('route');
  assert.equal(state.values[0], 'route');
  assert.deepEqual(state.values[1], before);
});

test('uncertain review freezes edits without disabling quotation recovery through its parent fieldset', async () => {
  const { render, state } = await harness();
  state.values[6] = true;
  state.blocked = true;
  const tree = nodes(render());
  assert.equal(tree.find(node => node.type === 'fieldset').props.disabled, true);
  assert.equal(tree.find(node => typeof node.props?.onEdit === 'function').props.disabled, true);
  const sidebar = tree.find(node => node.type === 'aside');
  const quotation = nodes(sidebar).find(node => typeof node.props?.onQuote === 'function');
  assert.equal(quotation.props.uncertain, true);
  assert.equal(quotation.props.busy, false);
  assert.equal(state.quoteOptions.frozen, true);
  state.values[3] = true;
  assert.equal(nodes(render()).find(node => typeof node.props?.onQuote === 'function').props.busy, true);
});
