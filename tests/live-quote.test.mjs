import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

const data = source => 'data:text/javascript;base64,' + Buffer.from(source).toString('base64');
let instance = 0;
async function compiled(path, imports) {
  const source = await readFile(new URL(path, import.meta.url), 'utf8');
  return ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText.replace(/from (["'])([^"']+)\1/g, (_match, _quote, path) => 'from ' + JSON.stringify(imports(path)));
}
async function harness() {
  const mockUrl = data(`export const state={values:[],refs:[],effects:[],queue:[],index:0,refIndex:0,effectIndex:0,timers:new Map(),next:0,pending:[]};
    export function useState(initial){const index=state.index++;if(!(index in state.values))state.values[index]=typeof initial==='function'?initial():initial;return [state.values[index],value=>{state.values[index]=typeof value==='function'?value(state.values[index]):value}];}
    export function useRef(initial){const index=state.refIndex++;return state.refs[index]??(state.refs[index]={current:initial});}
    export function useEffect(fn,deps){const index=state.effectIndex++,previous=state.effects[index];if(!deps||!previous||deps.some((value,i)=>!Object.is(value,previous.deps?.[i]))){state.queue.push(()=>{previous?.cleanup?.();state.effects[index]={deps,cleanup:fn()}})}}
    export function clockSetTimeout(fn,ms){const id=++state.next;state.timers.set(id,{fn,ms});return id}
    export function clockClearTimeout(id){state.timers.delete(id)}
    export function tripRequest(path,init){return new Promise((resolve,reject)=>state.pending.push({path,init,resolve,reject}))}
    export const manilaDateTime=value=>new Date(value);export const instance=${++instance};`);
  const mapUrl = data(await compiled('../lib/bookings/route-map.ts', () => mockUrl));
  const integrationUrl = data(await compiled('../lib/bookings/integration.ts', path => path === './route-map' ? mapUrl : mockUrl));
  const boundaryUrl = data(`export {isTripQuote} from ${JSON.stringify(integrationUrl)};export {tripRequest} from ${JSON.stringify(mockUrl)};`);
  const hookUrl = data(`import {clockSetTimeout as setTimeout,clockClearTimeout as clearTimeout} from ${JSON.stringify(mockUrl)};\n` + await compiled('../components/bookings/useLiveQuote.ts', path => path === 'react' ? mockUrl : path === '@/lib/bookings/route-map' ? mapUrl : boundaryUrl));
  const { useLiveQuote } = await import(hookUrl);
  const { state } = await import(mockUrl);
  const errors = [];
  const props = { request: '{"route":"A"}', endpoint: '/quote', frozen: false, onError: error => errors.push(error) };
  function useQuoteHarness() { state.index = 0; state.refIndex = 0; state.effectIndex = 0; const result = useLiveQuote(props); for (const effect of state.queue.splice(0)) effect(); return result; }
  function fire(delay = 600) { const timer = [...state.timers.entries()].find(([, timer]) => delay === 'expiry' ? timer.ms !== 600 : timer.ms === delay); assert.ok(timer, 'Expected timer'); state.timers.delete(timer[0]); return timer[1].fn(); }
  return { state, props, render: useQuoteHarness, fire, errors };
}
const quote = id => ({ quoteId: id, currency: 'PHP', totalDistanceKm: '42', estimatedDurationMinutes: 90, finalQuotedPrice: '3700', expiresAt: '2099-12-31T00:00:00Z' });

test('valid edits debounce requests and immediately invalidate the previous price', async () => {
  const h = await harness();
  assert.equal(h.render().updating, true);
  h.props.request = '{"route":"B"}'; h.render();
  assert.equal(h.state.pending.length, 0);
  assert.equal([...h.state.timers.values()].filter(timer => timer.ms === 600).length, 1);
  const task = h.fire();
  assert.equal(h.state.pending[0].init.body, h.props.request);
  h.state.pending[0].resolve(quote('B')); await task;
  assert.equal(h.render().quote.quoteId, 'B');
  h.props.request = '{"route":"C"}';
  assert.equal(h.render().quote, null);
});

test('obsolete requests are aborted and late responses cannot replace a current quote', async () => {
  const h = await harness(); h.render(); const first = h.fire(); const requestA = h.state.pending[0];
  h.props.request = '{"route":"B"}'; h.render();
  assert.equal(requestA.init.signal.aborted, true);
  const second = h.fire(); h.state.pending[1].resolve(quote('B')); await second;
  requestA.resolve(quote('A')); await first;
  assert.equal(h.render().quote.quoteId, 'B');
  assert.equal(h.errors.length, 0);
});

test('uncertain recovery preserves the original quote and suppresses expiry refresh', async () => {
  const h = await harness(); h.render(); const task = h.fire(); h.state.pending[0].resolve(quote('original')); await task; h.render();
  h.props.frozen = true; h.props.request = null;
  assert.equal(h.render().quote.quoteId, 'original');
  assert.equal(h.state.timers.size, 0);
  assert.equal(h.state.pending.length, 1);
});

test('expiry invalidates the displayed quote and automatically requests a replacement', async () => {
  const h = await harness(); h.render(); const task = h.fire(); h.state.pending[0].resolve(quote('old')); await task; h.render();
  h.fire('expiry'); assert.equal(h.render().quote, null);
  const replacement = h.fire(); h.state.pending[1].resolve(quote('new')); await replacement;
  assert.equal(h.render().quote.quoteId, 'new');
});

test('invalid responses show a recoverable error, and retries request a fresh quote', async () => {
  const h = await harness(); h.render(); const task = h.fire(); h.state.pending[0].resolve({ ...quote('invalid'), finalQuotedPrice: '-1' }); await task;
  assert.equal(h.render().quote, null); assert.ok(h.render().error); assert.equal(h.errors.length, 1);
  h.render().refresh(); h.render(); const retry = h.fire(); h.state.pending[1].resolve(quote('valid')); await retry;
  assert.equal(h.render().quote.quoteId, 'valid'); assert.equal(h.render().error, null);
});

test('custom trip quotes require the matching authoritative route and metrics', async () => {
  const route = { totalDistanceKm: '42', estimatedDurationMinutes: 90,
    stops: ['pickup', 'dropoff'].map(placeId => ({ placeId, locationName: placeId, formattedAddress: placeId, latitude: 10.3, longitude: 123.9, serviceArea: 'CEBU_PH' })),
    geometry: { type: 'LineString', coordinates: [[123.9, 10.3], [123.95, 10.35]] } };
  for (const returned of [undefined, { ...route, totalDistanceKm: '43' }, { ...route, stops: [...route.stops].reverse() }, route]) {
    const h = await harness();
    h.props.request = JSON.stringify({ bookingType: 'CUSTOM_TRIP', routePlaceIds: ['pickup', 'dropoff'] });
    h.render(); const task = h.fire(); h.state.pending[0].resolve({ ...quote('custom'), ...(returned ? { route: returned } : {}) }); await task;
    if (returned === route) assert.deepEqual(h.render().quote.route, route);
    else { assert.equal(h.render().quote, null); assert.ok(h.render().error); }
  }
});
