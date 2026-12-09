import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

async function sourceModule(path, imports = {}) {
  const source = await readFile(new URL(path, import.meta.url), 'utf8');
  const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  const rewritten = compiled.replace(/from (["'])([^"']+)\1/g, (match, _quote, name) => imports[name] ? 'from ' + JSON.stringify(imports[name]) : match);
  return 'data:text/javascript;base64,' + Buffer.from(rewritten.replace(/import ["'][^"']+\.css["'];?/g, '')).toString('base64');
}
const mapUrl = await sourceModule('../lib/bookings/route-map.ts');
const iconsUrl = await sourceModule('../lib/bookings/route-icons.ts');
const framingUrl = await sourceModule('../lib/bookings/map-framing.ts');
const { groupNearbyPins } = await import(framingUrl);
const { parseRoadGeometry, parseMapRoute, parseQuotedMapRoute, geometryLines, draftMapPins, routeMatches, routeKey, isCebuLocation, isCebuCoordinate } = await import(mapUrl);
const { createRoutePreview } = await import(await sourceModule('../lib/bookings/route-preview.ts', { './route-map': mapUrl }));
const location = (placeId, latitude = 10.3, longitude = 123.9) => ({ placeId, formattedAddress: 'Synthetic ' + placeId, locationName: 'Synthetic ' + placeId, latitude, longitude, serviceArea: 'CEBU_PH' });
const response = (ids, distance = '12.50') => ({ totalDistanceKm: distance, estimatedDurationMinutes: 30,
  stops: ids.map(id => location(id)), geometry: { type: 'LineString', coordinates: [[123.9, 10.3], [123.95, 10.35]] } });
const deferred = () => { let resolve; const promise = new Promise(done => { resolve = done; }); return { promise, resolve }; };

test('saved coordinates remain displayable without becoming verified draft selections', () => {
  const saved = { latitude: 10.3, longitude: 123.9 };
  assert.equal(isCebuCoordinate(saved), true);
  assert.equal(isCebuLocation(saved), false);
  assert.equal(isCebuCoordinate({ latitude: 14.6, longitude: 121 }), false);
  assert.equal(isCebuCoordinate({ latitude: NaN, longitude: 123.9 }), false);
});

test('LineString and MultiLineString geometry preserve longitude/latitude ordering', () => {
  const line = { type: 'LineString', coordinates: [[123.9, 10.3], [123.95, 10.35, 5]] };
  assert.deepEqual(geometryLines(parseRoadGeometry(line)), [[[10.3, 123.9], [10.35, 123.95]]]);
  const multi = { type: 'MultiLineString', coordinates: [line.coordinates, [[124, 11], [124.1, 11.1]]] };
  assert.equal(geometryLines(parseRoadGeometry(multi)).length, 2);
  for (const invalid of [{ type: 'Point', coordinates: [1, 2] }, { type: 'LineString', coordinates: [[123, 10]] }, { type: 'LineString', coordinates: [[190, 10], [123, 10]] }, { type: 'MultiLineString', coordinates: [] }]) assert.equal(parseRoadGeometry(invalid), null);
});

test('pins use only verified selections and update intermediate numbering', () => {
  const stop = id => ({ id, searchText: 'Synthetic input', location: location(id), activity: '', plannedStopMinutes: null });
  const draft = { pickup: stop('p'), additionalStops: [stop('one'), stop('two')], dropoff: stop('d') };
  assert.deepEqual(draftMapPins(draft).map(pin => pin.label), ['Pickup', 'Stop 1', 'Stop 2', 'Drop-off']);
  assert.deepEqual(draftMapPins({ ...draft, additionalStops: [stop('two')] }).map(pin => pin.label), ['Pickup', 'Stop 1', 'Drop-off']);
  assert.equal(draftMapPins({ ...draft, pickup: { ...draft.pickup, location: null } }).some(pin => pin.kind === 'pickup'), false);
  assert.equal(draftMapPins({ ...draft, pickup: { ...draft.pickup, location: location('p', NaN) } }).some(pin => pin.kind === 'pickup'), false);
});

test('route contract rejects bad metrics, coordinates, geometry and stop order', () => {
  const valid = response(['p', 'd']);
  assert.ok(parseMapRoute(valid));
  for (const invalid of [{ ...valid, totalDistanceKm: '-1' }, { ...valid, estimatedDurationMinutes: NaN }, { ...valid, stops: [location('p', 100), location('d')] }, { ...valid, geometry: null }]) assert.equal(parseMapRoute(invalid), null);
  assert.equal(routeMatches(parseMapRoute(valid), ['d', 'p']), false);
});

test('outside-Cebu and old unverified selections cannot become pins or route evidence', () => {
  const foreign = location('foreign', 35.2, -80.8);
  const legacy = { ...location('legacy'), serviceArea: undefined };
  assert.equal(isCebuLocation(foreign), false);
  assert.equal(isCebuLocation(legacy), false);
  assert.equal(isCebuLocation(location('valid')), true);
  const stop = (id, selected) => ({ id, searchText: 'Preserved input', location: selected, activity: '', plannedStopMinutes: null });
  const draft = { pickup: stop('p', foreign), additionalStops: [stop('s', legacy)], dropoff: stop('d', location('valid')) };
  assert.deepEqual(draftMapPins(draft).map(pin => pin.label), ['Drop-off']);
  assert.equal(draft.pickup.searchText, 'Preserved input');
  for (const invalid of [foreign, legacy]) assert.equal(parseMapRoute({ ...response(['p', 'd']), stops: [invalid, location('d')] }), null);
});

test('pickup, stops and drop-off all require a Cebu-verified selection', async () => {
  const policyUrl = await sourceModule('../lib/bookings/advance-policy.ts');
  const integrationUrl = await sourceModule('../lib/bookings/integration.ts', { './route-map': mapUrl, './advance-policy': policyUrl });
  const { validateTripRoute } = await import(await sourceModule('../lib/bookings/validation.ts', { './route-map': mapUrl, './integration': integrationUrl, './advance-policy': policyUrl }));
  const stop = id => ({ id, searchText: 'Synthetic selection', location: location(id), activity: '', plannedStopMinutes: null });
  const valid = { pickup: stop('p'), additionalStops: [stop('s')], dropoff: stop('d'), notes: '' };
  assert.deepEqual(validateTripRoute(valid), {});
  for (const id of ['p', 's', 'd']) {
    const draft = structuredClone(valid);
    [draft.pickup, ...draft.additionalStops, draft.dropoff].find(item => item.id === id).location.serviceArea = undefined;
    assert.match(validateTripRoute(draft)[id], /Cebu, Philippines/);
  }
});

test('incomplete selections do not request routing; completed requests are reused', async () => {
  const calls = [];
  const preview = createRoutePreview(async ids => { calls.push(ids); return response(ids); }, 60000);
  preview.select(['p', '', 'd'], true);
  assert.equal(preview.getSnapshot().phase, 'incomplete');
  await preview.ensure(); assert.equal(calls.length, 0);
  preview.select(['p', 'd'], true);
  await preview.ensure(); await preview.ensure();
  assert.equal(calls.length, 1);
  assert.equal(preview.getSnapshot().phase, 'ready');
  preview.dispose();
});

test('changing selections immediately removes old geometry and cancels earlier requests', async () => {
  const first = deferred(); const second = deferred(); const signals = [];
  const preview = createRoutePreview((ids, signal) => { signals.push(signal); return ids[0] === 'old' ? first.promise : second.promise; }, 60000);
  preview.select(['old', 'd'], true); const oldRequest = preview.ensure();
  preview.select(['new', 'd'], true); const newRequest = preview.ensure();
  assert.equal(signals[0].aborted, true);
  assert.equal(preview.getSnapshot().route, null);
  second.resolve(response(['new', 'd'], '20.00')); await newRequest;
  first.resolve(response(['old', 'd'], '10.00')); await oldRequest;
  assert.equal(preview.getSnapshot().route.totalDistanceKm, '20.00');
  assert.equal(preview.getSnapshot().key, routeKey(['new', 'd']));
  preview.dispose();
});

test('new requests are debounced and an obsolete timer never sends a route', async () => {
  const calls = [];
  const preview = createRoutePreview(async ids => { calls.push(ids); return response(ids); }, 20);
  preview.select(['old', 'd'], true); preview.select(['new', 'd'], true);
  await new Promise(resolve => setTimeout(resolve, 60));
  assert.deepEqual(calls, [['new', 'd']]);
  preview.dispose();
});

test('failures are recoverable and rate limits prevent immediate retries', async () => {
  let fail = true; let count = 0;
  const preview = createRoutePreview(async ids => { count++; if (fail) throw { status: 503 }; return response(ids); }, 60000);
  preview.select(['p', 'd'], true); await preview.ensure();
  assert.equal(preview.getSnapshot().phase, 'error');
  fail = false; await preview.retry(); assert.equal(preview.getSnapshot().phase, 'ready');
  preview.dispose();
  const limited = createRoutePreview(async () => { count++; throw { status: 429, body: { retryAfterSeconds: 5 } }; }, 60000);
  limited.select(['p', 'd'], true); await limited.ensure();
  const before = count; await limited.retry(); assert.equal(count, before);
  assert.match(limited.getSnapshot().message, /5 seconds/); limited.dispose();
});

test('malformed or mismatched successful responses fail safely and clear metrics', async () => {
  for (const body of [{ ...response(['p', 'd']), geometry: null }, response(['wrong', 'd'])]) {
    const preview = createRoutePreview(async () => body, 60000);
    preview.select(['p', 'd'], true); await preview.ensure();
    assert.equal(preview.getSnapshot().phase, 'error'); assert.equal(preview.getSnapshot().route, null);
    preview.dispose();
  }
});

test('route validation can succeed independently of map rendering or tile availability', async () => {
  const preview = createRoutePreview(async ids => response(ids), 60000);
  preview.select(['p', 'd'], true);
  const route = await preview.ensure();
  assert.ok(route); assert.equal(routeMatches(route, ['p', 'd']), true);
  preview.dispose();
});

test('quotation route must match current IDs and the same quotation metrics', () => {
  const route = response(['p', 'd']);
  const quote = { totalDistanceKm: route.totalDistanceKm, estimatedDurationMinutes: route.estimatedDurationMinutes, route };
  assert.ok(parseQuotedMapRoute(quote, ['p', 'd']));
  assert.equal(parseQuotedMapRoute(quote, ['changed', 'd']), null);
  assert.equal(parseQuotedMapRoute({ ...quote, totalDistanceKm: '99.00' }, ['p', 'd']), null);
  assert.equal(parseQuotedMapRoute({ ...quote, route: undefined }, ['p', 'd']), null);
});

test('tile-display failure offers map-only retry without touching routing or form values', async () => {
  const data = source => 'data:text/javascript;base64,' + Buffer.from(source).toString('base64');
  const mockUrl = data(`export const state={values:[],index:0};
    export function useState(initial){const index=state.index++;if(!(index in state.values))state.values[index]=typeof initial==='function'?initial():initial;return [state.values[index],value=>{state.values[index]=typeof value==='function'?value(state.values[index]):value}];}
    export const useRef=()=>({current:null});export const useEffect=()=>{};export const useMemo=fn=>fn();
    export const mapTileConfig=()=>({});export default function Component(){};`);
  const stylesUrl = data('export default {map:"map",exploring:"exploring"};');
  const jsxUrl = data('export const jsx=(type,props)=>({type,props});export const jsxs=jsx;');
  const url = await sourceModule('../components/bookings/BookingMapCanvas.tsx', {
    react: mockUrl, 'react/jsx-runtime': jsxUrl, '@/components/ui/button': mockUrl, '@/components/ui/alert': mockUrl,
    '@/lib/bookings/map-config': mockUrl, '@/lib/bookings/route-map': mapUrl, './booking-map.module.css': stylesUrl,
    '@/lib/bookings/route-icons': iconsUrl,
    '@/lib/bookings/map-framing': framingUrl,
  });
  const { default: Canvas } = await import(url); const { state } = await import(mockUrl);
  const route = parseMapRoute(response(['p', 'd']));
  const props = { route, pins: [] };
  const render = () => { state.index = 0; return Canvas(props); };
  const walk = tree => !tree || typeof tree !== 'object' ? [] : Array.isArray(tree) ? tree.flatMap(walk) : [tree, ...walk(tree.props?.children)];
  const initial = walk(render());
  assert.equal(state.values[0], true);
  assert.ok(initial.some(node => node.props?.children === 'Lock map'));
  assert.equal(initial.some(node => node.props?.children === 'Explore map'), false);
  initial.find(node => node.props?.children === 'Lock map').props.onClick();
  assert.equal(state.values[0], false);
  assert.ok(walk(render()).some(node => node.props?.children === 'Unlock map'));
  state.values[2] = 'tiles';
  const failure = walk(render());
  assert.ok(failure.some(node => node.props?.title === 'Map display unavailable'));
  failure.find(node => node.props?.children === 'Retry map').props.onClick();
  assert.equal(state.values[2], 'loading'); assert.equal(state.values[1], 1);
  assert.equal(props.route, route);
});

test('compact preview keeps full location details available but collapsed by default', async () => {
  const data = source => 'data:text/javascript;base64,' + Buffer.from(source).toString('base64');
  const mockUrl = data('export const useState=initial=>[initial,()=>{}];export const formatDuration=value=>value+" min";export default function Component(){};');
  const jsxUrl = data('export const jsx=(type,props)=>({type,props});export const jsxs=jsx;');
  const url = await sourceModule('../components/bookings/BookingMapPreview.tsx', {
    react: mockUrl, 'react/jsx-runtime': jsxUrl, '@/components/ui/card': mockUrl, '@/components/ui/alert': mockUrl,
    '@/components/ui/button': mockUrl, '@/lib/bookings/display': mockUrl, './BookingMapCanvas': mockUrl, './RouteLocationIcon': mockUrl, './BookingMapDialog': mockUrl,
  });
  const { default: Preview } = await import(url);
  const { routeMapPins } = await import(mapUrl);
  const route = parseMapRoute(response(['p', 'd']));
  const tree = Preview({ pins: routeMapPins(route), route, phase: 'ready' });
  const walk = node => !node || typeof node !== 'object' ? [] : Array.isArray(node) ? node.flatMap(walk) : [node, ...walk(node.props?.children)];
  const nodes = walk(tree);
  const details = nodes.find(node => node.type === 'details');
  assert.ok(details); assert.equal(details.props.open, undefined);
  assert.equal(nodes.find(node => node.type === 'h3').props.children, 'Route Preview');
  assert.ok(nodes.some(node => node.props?.['aria-label'] === 'Map locations'));
  assert.ok(nodes.some(node => node.type === 'li' && node.props.children.includes('Synthetic p')));
});

test('pickup and drop-off markers share defined SVG glyphs while stops retain their numbers', async () => {
  const { createRouteMarkerContent, ROUTE_ICON_PATHS } = await import(iconsUrl);
  function element(tag) {
    return { tag, attributes: {}, children: [], textContent: '',
      setAttribute(name, value) { this.attributes[name] = value; },
      append(child) { this.children.push(child); },
    };
  }
  const document = { createElement: element, createElementNS: (_namespace, tag) => element(tag) };
  const classes = { pin: 'pin', destination: 'destination', symbol: 'symbol' };
  for (const kind of ['pickup', 'dropoff']) {
    const badge = createRouteMarkerContent(document, kind, '', classes);
    assert.equal(badge.children[0].children[0].tag, 'svg');
    assert.equal(badge.children[0].children[0].children[0].attributes.d, ROUTE_ICON_PATHS[kind]);
    assert.equal(badge.attributes['aria-hidden'], 'true');
  }
  const stop = createRouteMarkerContent(document, 'stop', '3', classes);
  assert.equal(stop.children[0].textContent, '3');
  assert.equal(stop.children[0].children.length, 0);
});

test('nearby map pins group without changing their geographic locations or stop identities', () => {
  const points = [{ x: 100, y: 100 }, { x: 110, y: 120 }, { x: 300, y: 300 }];
  const original = structuredClone(points);
  assert.deepEqual(groupNearbyPins(points), [[0, 1], [2]]);
  assert.deepEqual(points, original);
  assert.deepEqual(groupNearbyPins([{ x: 0, y: 0 }, { x: 100, y: 200 }]), [[0], [1]]);
  assert.deepEqual(groupNearbyPins([]), []);
  assert.deepEqual(groupNearbyPins([{ x: 10, y: 10 }, { x: 10, y: 10 }]), [[0, 1]]);
});
