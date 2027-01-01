import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

const data = source => 'data:text/javascript;base64,' + Buffer.from(source).toString('base64');
let instance = 0;
async function harness(file, props) {
  const mockUrl = data(`export const state={values:[],refs:[],index:0,refIndex:0};
    export function useState(initial){const index=state.index++;if(!(index in state.values))state.values[index]=typeof initial==='function'?initial():initial;return [state.values[index],value=>{state.values[index]=typeof value==='function'?value(state.values[index]):value}];}
    export function useRef(initial){const index=state.refIndex++;return state.refs[index]??(state.refs[index]={current:initial});}
    export const useEffect=()=>{};export const useRouter=()=>({replace:()=>{},refresh:()=>{}});
    export const formatCurrency=value=>String(value);export const formatDuration=value=>String(value)+' minutes';export const Button='button',Alert='alert';export default function Component(){};export const instance=${++instance};`);
  const jsxUrl = data('export const jsx=(type,props)=>({type,props});export const jsxs=jsx;export const Fragment=Symbol.for("react.fragment");');
  const source = await readFile(new URL('../components/bookings/' + file, import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } });
  const url = data(outputText.replace(/^import (.*?) from (["'])([^"']+)\2/gm, (_m, imports, _q, name) => 'import ' + imports + ' from ' + JSON.stringify(name === 'react/jsx-runtime' ? jsxUrl : mockUrl)));
  const { default: Component } = await import(url);
  const { state } = await import(mockUrl);
  const render = () => { state.index = 0; state.refIndex = 0; return Component(props); };
  return { render, props };
}
function nodes(tree) { return !tree || typeof tree !== 'object' ? [] : Array.isArray(tree) ? tree.flatMap(nodes) : [tree, ...nodes(tree.props?.children)]; }
function button(tree, label) { return nodes(tree).find(node => node.props?.children === label); }

test('clock applies midnight and noon correctly, while Cancel preserves the previous value', async () => {
  const changes = [];
  const h = await harness('TripTimePicker.tsx', { id: 'departure', label: 'Departure', value: '13:47', onChange: value => changes.push(value) });
  const open = () => nodes(h.render()).find(node => node.props?.['aria-haspopup'] === 'dialog').props.onClick();
  open(); button(h.render(), 'Cancel').props.onClick(); assert.deepEqual(changes, []);
  open(); nodes(h.render()).find(node => node.props?.['aria-label'] === '12 hours').props.onClick();
  button(h.render(), 'AM').props.onClick();
  nodes(h.render()).find(node => node.props?.['aria-label'] === '0 minutes').props.onClick();
  button(h.render(), 'Apply time').props.onClick(); assert.deepEqual(changes, ['00:00']);
  open(); nodes(h.render()).find(node => node.props?.['aria-label'] === '12 hours').props.onClick();
  nodes(h.render()).find(node => node.props?.['aria-label'] === '0 minutes').props.onClick();
  button(h.render(), 'Apply time').props.onClick(); assert.equal(changes.at(-1), '12:00');
});

test('clock preserves exact minutes and blocks invalid numeric input', async () => {
  const changes = [];
  const h = await harness('TripTimePicker.tsx', { id: 'departure', label: 'Departure', value: '13:47', onChange: value => changes.push(value) });
  nodes(h.render()).find(node => node.props?.['aria-haspopup'] === 'dialog').props.onClick();
  button(h.render(), 'Apply time').props.onClick(); assert.deepEqual(changes, ['13:47']);
  nodes(h.render()).find(node => node.props?.['aria-haspopup'] === 'dialog').props.onClick();
  nodes(h.render()).find(node => node.props?.min === 1).props.onChange({ target: { value: '0' } });
  assert.equal(button(h.render(), 'Apply time').props.disabled, true);
});

test('each new quote requires explicit confirmation before proceeding', async () => {
  const quote = { quoteId: 'one', finalQuotedPrice: '3700', totalDistanceKm: '42', estimatedDurationMinutes: 90, expiresAt: '2099-12-31T00:00:00Z' };
  const h = await harness('TripQuoteSummary.tsx', { quote, busy: false, updating: false, error: null, uncertain: false, review: true, onQuote() {}, onSubmit() {} });
  assert.equal(button(h.render(), 'Proceed to payment').props.disabled, true);
  nodes(h.render()).find(node => node.props?.type === 'checkbox').props.onChange({ target: { checked: true } });
  assert.equal(button(h.render(), 'Proceed to payment').props.disabled, false);
  h.props.quote = { ...quote, quoteId: 'two' };
  assert.equal(button(h.render(), 'Proceed to payment').props.disabled, true);
  h.props.quote = null; h.props.updating = true;
  assert.equal(button(h.render(), 'Proceed to payment').props.disabled, true);
});

test('quotation updates block confirmation and submission without hiding the current total', async () => {
  const quote = { quoteId: 'current', finalQuotedPrice: '3700', totalDistanceKm: '42', estimatedDurationMinutes: 90, expiresAt: '2099-12-31T00:00:00Z' };
  const h = await harness('TripQuoteSummary.tsx', { quote, busy: false, updating: false, error: null, uncertain: false, review: true, onQuote() {}, onSubmit() {} });
  nodes(h.render()).find(node => node.props?.type === 'checkbox').props.onChange({ target: { checked: true } });
  assert.equal(button(h.render(), 'Proceed to payment').props.disabled, false);
  h.props.updating = true;
  assert.equal(button(h.render(), 'Proceed to payment').props.disabled, true);
  assert.equal(nodes(h.render()).find(node => node.props?.type === 'checkbox').props.disabled, true);
  assert.ok(nodes(h.render()).some(node => node.props?.children === '3700'));
});

test('uncertain quotations retain recovery actions without requiring another confirmation', async () => {
  let retried = 0;
  const h = await harness('TripQuoteSummary.tsx', { quote: null, busy: false, updating: false, error: null, uncertain: true, review: true, onQuote() {}, onSubmit() { retried++; } });
  assert.equal(nodes(h.render()).some(node => node.props?.type === 'checkbox'), false);
  button(h.render(), 'Retry same submission').props.onClick();
  assert.equal(retried, 1);
  assert.equal(button(h.render(), 'Check my bookings').props.target, '_blank');
  h.props.busy = true;
  assert.equal(button(h.render(), 'Checking request...').props.disabled, true);
});

test('quotation price breakdown remains available inside a collapsed disclosure', async () => {
  const breakdown = { modelVersion: 'custom-trip-tariff-v1' };
  const quote = { quoteId: 'current', finalQuotedPrice: '3700', totalDistanceKm: '42', estimatedDurationMinutes: 90, expiresAt: '2099-12-31T00:00:00Z', pricingBreakdown: breakdown };
  const h = await harness('TripQuoteSummary.tsx', { quote, busy: false, updating: false, error: null, uncertain: false, review: true, onQuote() {}, onSubmit() {} });
  const details = nodes(h.render()).find(node => node.type === 'details');
  assert.ok(details);
  assert.notEqual(details.props.open, true);
  assert.ok(nodes(details).some(node => node.type === 'summary' && node.props.children === 'View price breakdown'));
  assert.ok(nodes(details).some(node => node.props?.breakdown === breakdown));
});

test('checkout result is based on payment evidence, with unknown states distinct from pending', async () => {
  for (const [states, status, unavailable, title] of [
    [[], 'DISPATCHED', false, 'Payment confirmation pending'],
    [['PENDING'], 'AWAITING_PAYMENT', false, 'Payment confirmation pending'],
    [['PAID'], 'PAID_AWAITING_ASSIGNMENT', false, 'Payment confirmed'],
    [['FAILED'], 'AWAITING_PAYMENT', false, 'Payment was not completed'],
    [['PAID', 'REFUNDED'], 'CANCELLED', false, 'Payment refunded'],
    [[], 'Unknown', true, 'Unable to check payment'],
  ]) {
    const h = await harness('PaymentResultDialog.tsx', { bookingId: 'fixture', paymentStates: states, bookingStatus: status, unavailable });
    assert.equal(h.render().props.title, title);
    if (unavailable) assert.equal(nodes(h.render()).some(node => typeof node.props?.children === 'string' && node.props.children.startsWith('Your payment has not been confirmed')), false);
  }
});
