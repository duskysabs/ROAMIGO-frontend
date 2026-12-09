import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

const data = source => 'data:text/javascript;base64,' + Buffer.from(source).toString('base64');
async function compile(path, imports = {}) {
  const source = await readFile(new URL(path, import.meta.url), 'utf8');
  const result = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } });
  return data(result.outputText.replace(/from (["'])([^"']+)\1/g, (match, _quote, name) => imports[name] ? 'from ' + JSON.stringify(imports[name]) : match));
}
const mapUrl = await compile('../lib/bookings/route-map.ts');
const typesUrl = await compile('../lib/bookings/types.ts');
const displayUrl = await compile('../lib/bookings/display.ts');
const policyUrl = await compile('../lib/bookings/advance-policy.ts');
const { formatDuration } = await import(displayUrl);
const nodes = tree => !tree || typeof tree !== 'object' ? [] : Array.isArray(tree) ? tree.flatMap(nodes) : [tree, ...nodes(tree.props?.children)];
let instance = 0;
async function harness(path, imports = {}) {
  const mockUrl = data(`export const state={values:[],refs:[],effects:[],index:0,refIndex:0};
    export function useState(initial){const i=state.index++;if(!(i in state.values))state.values[i]=typeof initial==='function'?initial():initial;return [state.values[i],v=>state.values[i]=typeof v==='function'?v(state.values[i]):v];}
    export function useRef(initial){const i=state.refIndex++;return state.refs[i]??(state.refs[i]={current:initial});}
    export const useEffect=fn=>state.effects.push(fn);export const useId=()=>"demo-dialog";
    export const tripInputClass="input";export const tripRequest=async()=>[];export const parseLocation=v=>v;
    export default function Component(){};export const instance=${++instance};`);
  const jsxUrl = data('export const jsx=(type,props)=>({type,props});export const jsxs=jsx;');
  const moduleUrl = await compile(path, {
    react: mockUrl, 'react/jsx-runtime': jsxUrl,
    '@/components/ui/button': mockUrl, '@/components/ui/input': mockUrl, '@/components/ui/card': mockUrl,
    '@/components/ui/alert': mockUrl, './TripField': mockUrl, './LocationField': mockUrl,
    './RouteLocationIcon': mockUrl, './BookingMapCanvas': mockUrl, './BookingMapDialog': mockUrl,
    './TripRouteStep': mockUrl, './BookingMapPreview': mockUrl,
    '@/lib/bookings/integration': mockUrl, '@/lib/bookings/route-map': mapUrl,
    '@/lib/bookings/types': typesUrl, '@/lib/bookings/display': displayUrl,
    '@/lib/bookings/advance-policy': policyUrl, ...imports,
  });
  const { default: Component } = await import(moduleUrl);
  const { state } = await import(mockUrl);
  return { state, render(props) { state.index = 0; state.refIndex = 0; state.effects = []; return Component(props); } };
}
const location = { placeId: 'synthetic', locationName: 'Example hotel', formattedAddress: 'Example hotel, a deliberately long street address, Cebu City, Cebu, Philippines', latitude: 10.3, longitude: 123.9, serviceArea: 'CEBU_PH' };
const stop = id => ({ id, searchText: location.formattedAddress, location, activity: '', plannedStopMinutes: null });

test('route showcase accepts clearing an initially selected location and adding an empty stop', async () => {
  const h = await harness('../components/bookings/BookingRouteShowcase.tsx');
  const before = nodes(h.render({})).find(node => node.props?.draft);
  assert.ok(before.props.draft.pickup.location);
  const draft = { ...before.props.draft,
    pickup: { ...before.props.draft.pickup, location: null, searchText: '' },
    additionalStops: [...before.props.draft.additionalStops, { ...stop('new-stop'), location: null, searchText: '' }],
  };
  before.props.onChange(draft);
  const after = nodes(h.render({})).find(node => node.props?.draft);
  assert.equal(after.props.draft.pickup.location, null);
  assert.equal(after.props.draft.additionalStops.at(-1).location, null);
  nodes(h.render({})).find(node => node.props?.children === 'Reset example').props.onClick();
  assert.ok(nodes(h.render({})).find(node => node.props?.draft).props.draft.pickup.location);
});

test('selected address wraps in full and Change location returns to the search field', async t => {
  const original = globalThis.requestAnimationFrame;
  globalThis.requestAnimationFrame = fn => { fn(); return 1; };
  t.after(() => { globalThis.requestAnimationFrame = original; });
  const h = await harness('../components/bookings/LocationField.tsx');
  let changed;
  const props = { stop: stop('pickup'), label: 'Where should we pick you up?', onChange: value => { changed = value; } };
  const tree = nodes(h.render(props));
  assert.ok(tree.some(node => node.props?.children === 'Example hotel'));
  assert.ok(tree.some(node => node.props?.children === location.formattedAddress && node.props.className.includes('break-words')));
  assert.equal(tree.some(node => node.props?.role === 'combobox'), false);
  const change = tree.find(node => node.props?.children === 'Change location');
  assert.match(change.props['aria-label'], /Where should we pick you up/);
  change.props.onClick();
  assert.equal(changed.location, null);
  assert.equal(changed.activity, props.stop.activity);
  assert.ok(nodes(h.render({ ...props, stop: changed })).some(node => node.props?.role === 'combobox'));
});

test('stop details start collapsed, reveal errors and preserve existing values', async () => {
  const h = await harness('../components/bookings/TripRouteStep.tsx');
  const draft = { pickup: stop('p'), additionalStops: [{ ...stop('s'), activity: 'Synthetic activity', plannedStopMinutes: 30 }], dropoff: stop('d'), notes: '' };
  const props = { draft, errors: {}, onChange() {}, map: 'Map example' };
  const tree = nodes(h.render(props));
  assert.equal(tree.find(node => node.type === 'details').props.open, undefined);
  assert.ok(tree.some(node => node.props?.value === 'Synthetic activity'));
  assert.ok(tree.some(node => node.props?.value === 30));
  assert.equal(tree.find(node => node.type === 'aside').props.className.includes('sticky'), false);
  assert.equal(nodes(h.render({ ...props, errors: { 's-minutes': 'Invalid duration' } })).find(node => node.type === 'details').props.open, true);
  assert.ok(tree.some(node => node.props?.label === 'Where is your final destination?'));
});

test('driving time is written in full without changing existing compact consumers', () => {
  for (const [minutes, expected] of [[0, '0 minutes'], [1, '1 minute'], [60, '1 hour'], [61, '1 hour 1 minute'], [215, '3 hours 35 minutes']]) {
    assert.equal(formatDuration(minutes, 'long'), expected);
  }
  assert.equal(formatDuration(215), '3 hr 35 min');
});

test('larger map is optional and can be closed without changing the draft route', async () => {
  const h = await harness('../components/bookings/BookingMapPreview.tsx');
  const props = { pins: [], route: null, phase: 'empty' };
  nodes(h.render(props)).find(node => node.props?.children === 'View larger map').props.onClick();
  const dialog = nodes(h.render(props)).find(node => typeof node.props?.onClose === 'function');
  assert.ok(dialog);
  assert.equal(dialog.props.route, props.route);
  dialog.props.onClose();
  assert.equal(nodes(h.render(props)).some(node => typeof node.props?.onClose === 'function'), false);
});

test('map dialog supports Escape and restores focus and body scrolling', async t => {
  const previousDocument = globalThis.document;
  const previousHTMLElement = globalThis.HTMLElement;
  let focused = false;
  class Element { focus() { focused = true; } }
  globalThis.HTMLElement = Element;
  globalThis.document = { activeElement: new Element(), body: { style: { overflow: 'auto' } } };
  t.after(() => { globalThis.document = previousDocument; globalThis.HTMLElement = previousHTMLElement; });
  const h = await harness('../components/bookings/BookingMapDialog.tsx');
  let closed = false;
  const tree = h.render({ pins: [], route: null, onClose() { closed = true; } });
  let modal = false;
  tree.props.ref.current = { showModal() { modal = true; }, close() { modal = false; } };
  const cleanup = h.state.effects[0]();
  assert.equal(modal, true);
  assert.equal(globalThis.document.body.style.overflow, 'hidden');
  assert.equal(tree.props['aria-labelledby'], 'demo-dialog');
  tree.props.onCancel({ preventDefault() {} });
  assert.equal(closed, true);
  cleanup();
  assert.equal(modal, false);
  assert.equal(focused, true);
  assert.equal(globalThis.document.body.style.overflow, 'auto');
});

test('review uses month names, Philippine time labels and matching endpoint icons', async () => {
  const h = await harness('../components/bookings/TripReviewStep.tsx');
  const draft = { pickup: stop('p'), additionalStops: [stop('s')], dropoff: stop('d'), notes: '', vehicleTypeId: 'van', passengerCount: 2,
    startDatetime: '2099-12-12T09:00', endDatetime: '2099-12-12T17:00' };
  const tree = nodes(h.render({ draft, vehicleTypes: [], onEdit() {}, useManilaTime: true }));
  assert.ok(tree.some(node => typeof node.props?.children === 'string' && node.props.children.includes('12 December 2099')));
  assert.ok(tree.some(node => node.props?.children === 'Departure (Philippine time, UTC+8)'));
  assert.ok(tree.some(node => node.props?.kind === 'pickup'));
  assert.ok(tree.some(node => node.props?.kind === 'dropoff'));
});
