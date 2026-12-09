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
const calendarUrl = await compile('../lib/bookings/calendar.ts');
const { calendarPlacement, returnScheduleError } = await import(calendarUrl);

test('calendar opens above a low field and remains within a narrow viewport', () => {
  const result = calendarPlacement({ left: 280, top: 650, bottom: 698 }, 430, { width: 375, height: 760 });
  assert.ok(result.top < 650);
  assert.ok(result.left >= 12);
  assert.ok(result.left + result.width <= 363);
  assert.ok(result.top + Math.min(result.maxHeight, 430) <= 748);
});

test('short visual viewports constrain popup height and account for viewport offsets', () => {
  const result = calendarPlacement({ left: 130, top: 210, bottom: 258 }, 480, { width: 320, height: 300, left: 50, top: 100 });
  assert.equal(result.maxHeight, 276);
  assert.ok(result.top >= 112);
  assert.ok(result.left >= 62);
  assert.ok(result.top + result.maxHeight <= 388);
});

test('return warnings react to departure changes but allow a later same-day return', () => {
  assert.match(returnScheduleError('2026-12-13T09:00', '2026-12-12T17:00'), /return date/);
  assert.match(returnScheduleError('2026-12-13T09:00', '2026-12-13T08:00'), /return time/);
  assert.equal(returnScheduleError('2026-12-13T09:00', '2026-12-13T10:00'), undefined);
  assert.equal(returnScheduleError('2026-12-13T09:00', ''), undefined);
});

let instance = 0;
async function harness(options = {}) {
  const mockUrl = data(`export const state={values:[],refs:[],index:0,refIndex:0};
    export function useState(initial){const index=state.index++;if(!(index in state.values))state.values[index]=typeof initial==='function'?initial():initial;return [state.values[index],value=>{state.values[index]=typeof value==='function'?value(state.values[index]):value}];}
    export function useRef(initial){const index=state.refIndex++;return state.refs[index]??(state.refs[index]={current:initial});}
    export const useMemo=fn=>fn();export const useEffect=()=>{};export const useLayoutEffect=()=>{};
    export const createPortal=child=>child;export const instance=${++instance};`);
  const jsxUrl = data('export const jsx=(type,props)=>({type,props});export const jsxs=jsx;');
  const sourceUrl = await compile('../components/bookings/TripDatePicker.tsx', { react: mockUrl, 'react-dom': mockUrl, 'react/jsx-runtime': jsxUrl, '@/lib/bookings/calendar': calendarUrl });
  const { default: Calendar } = await import(sourceUrl);
  const { state } = await import(mockUrl);
  const changes = [];
  const props = { id: 'departure', label: 'Departure', value: '', min: '2099-12-11', shortcut: 'earliest', minimumDateMessage: 'Departures start December 11.', onChange: value => changes.push(value), ...options };
  function render() { state.index = 0; state.refIndex = 0; return Calendar(props); }
  function open() { nodes(render()).find(node => node.props?.['aria-haspopup'] === 'dialog').props.onClick(); return render(); }
  return { render, open, changes, props };
}
function nodes(tree) { return !tree || typeof tree !== 'object' ? [] : Array.isArray(tree) ? tree.flatMap(nodes) : [tree, ...nodes(tree.props?.children)]; }

test('booking calendar names the field, disables early days and selects the earliest date', async t => {
  const previous = globalThis.document;
  globalThis.document = { body: {} };
  t.after(() => { globalThis.document = previous; });
  const h = await harness();
  const tree = h.open();
  assert.ok(nodes(tree).some(node => JSON.stringify(node.props?.children) === JSON.stringify(['Choose ', 'departure', ' date'])));
  assert.equal(nodes(tree).find(node => node.props?.['data-date'] === '2099-12-10').props.disabled, true);
  assert.equal(nodes(tree).find(node => node.props?.['data-date'] === '2099-12-11').props.disabled, false);
  nodes(tree).find(node => node.props?.children === 'Earliest date').props.onClick();
  assert.deepEqual(h.changes, ['2099-12-11']);
});

test('birth-date calendars retain their initial month rather than opening at the minimum year', async t => {
  const previous = globalThis.document;
  globalThis.document = { body: {} };
  t.after(() => { globalThis.document = previous; });
  const h = await harness({ label: 'Birth date', min: '1900-01-01', max: '2099-12-31', initialMonth: '2000-01-01', shortcut: 'today', showYearSelect: true });
  const tree = h.open();
  assert.ok(nodes(tree).some(node => node.props?.children === 2000));
  assert.ok(nodes(tree).some(node => node.props?.children === 'Today'));
});

test('booking fields can display an unambiguous full month name', async () => {
  const h = await harness({ value: '2099-12-12', displayFormat: 'long' });
  const trigger = nodes(h.render()).find(node => node.props?.['aria-haspopup'] === 'dialog');
  assert.equal(trigger.props['aria-label'], 'Departure: 12 December 2099');
});

test('arrow navigation crosses month boundaries without selecting a date', async t => {
  const previous = globalThis.document;
  globalThis.document = { body: {} };
  t.after(() => { globalThis.document = previous; });
  const h = await harness({ value: '2099-12-31' });
  const tree = h.open();
  nodes(tree).find(node => node.props?.['data-date'] === '2099-12-31').props.onKeyDown({ key: 'ArrowRight', preventDefault() {} });
  assert.ok(nodes(h.render()).some(node => node.props?.['data-date'] === '2100-01-01'));
  assert.deepEqual(h.changes, []);
});
