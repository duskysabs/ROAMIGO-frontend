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
const recoveryUrl = await compile('../lib/auth/password-recovery.ts');
const passwordUrl = await compile('../lib/auth/password.ts');
const { recoveryHashFromFragment, recoveryCredentialFromFragment, inspectRecoveryFragment, recoveryRedirectPath, recoveryCookieName, recoveryRequestMessage } = await import(recoveryUrl);
let instance = 0;
async function harness(initial = {}) {
  const mock = data(`export const state={calls:[],writes:[],clearedLogin:0,values:${JSON.stringify(initial)},result:null,failure:0,failureBody:null};
    export const cookies=async()=>({get:name=>state.values[name]?{value:state.values[name]}:undefined,set:(name,value,options)=>{state.writes.push({name,value,options});if(options.maxAge===0)delete state.values[name];else state.values[name]=value;}});
    export class BackendRequestError extends Error{constructor(status,body){super('private backend error');this.status=status;this.body=body;}}
    export async function backendRequest(path,init){state.calls.push({path,body:JSON.parse(init.body)});if(state.failure)throw new BackendRequestError(state.failure,state.failureBody);return state.result;}
    export const clearAccessToken=async()=>{state.clearedLogin++;};
    export const NextResponse={json:(...args)=>Response.json(...args)};export const instance=${++instance};`);
  const url = await compile('../app/api/auth/password-recovery/[action]/route.ts', {
    'next/headers': mock, 'next/server': mock, '@/lib/api/backend': mock, '@/lib/auth/session': mock,
    '@/lib/auth/password': passwordUrl, '@/lib/auth/password-recovery': recoveryUrl,
  });
  const { POST, GET } = await import(url);
  const { state } = await import(mock);
  const context = action => ({ params: Promise.resolve({ action }) });
  return { state, get: action => GET(new Request('https://roamigo.example/api/auth/password-recovery/' + action), context(action)),
    post: (action, body, origin = 'https://roamigo.example') => POST(new Request('https://roamigo.example/api/auth/password-recovery/' + action, {
      method: 'POST', headers: { 'Content-Type': 'application/json', ...(origin ? { Origin: origin } : {}) }, body: JSON.stringify(body),
    }), context(action)) };
}

test('recovery fragments reject other token types, duplicate fields and redirect injection', () => {
  const hash = 'a'.repeat(64);
  assert.equal(recoveryHashFromFragment('#token_hash=' + hash + '&type=recovery'), hash);
  for (const fragment of ['', '#token_hash=' + hash + '&type=signup', '#token_hash=short&type=recovery', '#token_hash=' + hash + '&type=recovery&next=https://other.example', '#token_hash=' + hash + '&type=recovery&type=recovery', '#access_token=ordinary-login-token&type=recovery']) assert.equal(recoveryHashFromFragment(fragment), null);
});

test('default Supabase email fragments are parsed without trusting the recovery flag as authority', () => {
  const fragment = '#access_token=synthetic.payload.signature&refresh_token=synthetic-refresh&type=recovery&expires_in=3600&token_type=bearer';
  assert.deepEqual(recoveryCredentialFromFragment(fragment), { accessToken: 'synthetic.payload.signature', refreshToken: 'synthetic-refresh' });
  assert.deepEqual(recoveryCredentialFromFragment('#token_hash=' + 'a'.repeat(64) + '&type=recovery'), { tokenHash: 'a'.repeat(64) });
  for (const invalid of [fragment + '&access_token=other.payload.signature', fragment + '&next=https://other.example', fragment + '&token_hash=' + 'a'.repeat(64), fragment.replace('type=recovery', 'type=signup'), '#access_token=synthetic.payload.signature&type=recovery', '#error=access_denied&error_code=otp_expired', '#' + 'x'.repeat(16385)]) assert.equal(recoveryCredentialFromFragment(invalid), null);
  assert.equal(recoveryRedirectPath('/', fragment), '/auth/reset-password' + fragment);
  assert.equal(recoveryRedirectPath('/auth/reset-password', fragment), null);
  assert.equal(recoveryRedirectPath('/', fragment.replace('type=recovery', 'type=signup')), null);
});

test('current Supabase redirects accept the empty sb marker without forwarding it as authority', () => {
  const fragment = '#access_token=synthetic.payload.signature&expires_at=2000000000&expires_in=3600&refresh_token=synthetic-refresh&sb=&token_type=bearer&type=recovery';
  assert.deepEqual(recoveryCredentialFromFragment(fragment), { accessToken: 'synthetic.payload.signature', refreshToken: 'synthetic-refresh' });
  assert.deepEqual(recoveryCredentialFromFragment(fragment.replace('&sb=', '&sb')), { accessToken: 'synthetic.payload.signature', refreshToken: 'synthetic-refresh' });
  for (const invalid of [fragment + '&sb=', fragment.replace('&sb=', '&sb=unexpected'), fragment + '&next=https://other.example', fragment.replace('type=recovery', 'type=signup')]) assert.equal(recoveryCredentialFromFragment(invalid), null);
});

test('link diagnostics use fixed codes and never reflect parameter names or values', () => {
  assert.equal(inspectRecoveryFragment('').code, 'LINK_NO_FRAGMENT');
  assert.equal(inspectRecoveryFragment('#error=private-provider-message').code, 'LINK_PROVIDER_ERROR');
  const bad = inspectRecoveryFragment('#type=recovery&private-token-name=private-token-value');
  assert.deepEqual(bad, { credential: null, code: 'LINK_UNSUPPORTED_FIELDS' });
  assert.equal(JSON.stringify(bad).includes('private'), false);
  assert.equal(inspectRecoveryFragment('#type=recovery&type=recovery').code, 'LINK_DUPLICATE_FIELDS');
  assert.equal(inspectRecoveryFragment('#type=recovery&access_token=bad').code, 'LINK_INVALID_ACCESS_TOKEN');
});

test('client instrumentation relays recovery fragments and removes only known extension attributes', async t => {
  const previousWindow = globalThis.window, previousDocument = globalThis.document;
  t.after(() => { globalThis.window = previousWindow; globalThis.document = previousDocument; });
  const fragment = '#access_token=synthetic.payload.signature&refresh_token=synthetic-refresh&type=recovery';
  const redirects = [], removed = [];
  globalThis.window = { location: { pathname: '/', hash: fragment, replace: path => redirects.push(path) } };
  globalThis.document = { body: { removeAttribute: name => removed.push(name) } };
  await import(await compile('../instrumentation-client.ts', { './lib/auth/password-recovery': recoveryUrl }));
  assert.deepEqual(redirects, ['/auth/reset-password' + fragment]);
  assert.deepEqual(removed, ['data-new-gr-c-s-check-loaded', 'data-gr-ext-installed']);
});

test('cross-origin, missing-origin, unknown action and injected inputs never reach the backend', async () => {
  const h = await harness();
  for (const origin of ['https://other.example', null]) assert.equal((await h.post('request', { email: 'synthetic@example.com' }, origin)).status, 403);
  assert.equal((await h.post('unknown', {})).status, 404);
  assert.equal((await h.post('request', { email: 'synthetic@example.com', redirectTo: 'https://other.example' })).status, 400);
  assert.equal((await h.post('verify', { tokenHash: 'short' })).status, 400);
  assert.equal((await h.post('request', { email: 'x'.repeat(5000) })).status, 413);
  assert.equal(h.state.calls.length, 0);
});

test('requests return a generic confirmation without inspecting account identity', async () => {
  const h = await harness();
  h.state.result = { message: 'provider-only message' };
  const response = await h.post('request', { email: ' Synthetic@Example.com ' });
  assert.equal(response.status, 202);
  assert.deepEqual(await response.json(), { message: recoveryRequestMessage });
  assert.equal(response.headers.get('cache-control'), 'no-store');
  assert.deepEqual(h.state.calls, [{ path: 'auth/password-recovery/request', body: { email: 'synthetic@example.com' } }]);
  assert.equal(h.state.writes.length, 0);
});

test('verification sets only a scoped HTTP-only recovery cookie and hides the ticket', async () => {
  const h = await harness();
  const ticket = 't'.repeat(43);
  h.state.result = { ticket, expiresIn: 600, ignoredPrivateField: 'private-provider-session' };
  const response = await h.post('verify', { tokenHash: 'a'.repeat(64) });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { success: true });
  const cookie = h.state.writes.at(-1);
  assert.equal(cookie.name, recoveryCookieName);
  assert.equal(cookie.value, ticket);
  assert.equal(cookie.options.httpOnly, true);
  assert.equal(cookie.options.sameSite, 'strict');
  assert.equal(cookie.options.path, '/api/auth/password-recovery');
  assert.equal(cookie.options.maxAge, 600);
  assert.equal(h.state.clearedLogin, 0);
});

test('default email credentials are forwarded only for verification and never returned to JavaScript', async () => {
  const h = await harness();
  h.state.result = { ticket: 't'.repeat(43), expiresIn: 600 };
  const pair = { accessToken: 'synthetic.payload.signature', refreshToken: 'synthetic-refresh' };
  const response = await h.post('verify', pair);
  assert.equal(response.status, 200);
  assert.deepEqual(h.state.calls[0].body, pair);
  assert.deepEqual(await response.json(), { success: true });
  assert.equal(h.state.writes.at(-1).options.httpOnly, true);
  for (const body of [{ ...pair, tokenHash: 'a'.repeat(64) }, { accessToken: pair.accessToken }, { ...pair, accessToken: 'invalid' }, { ...pair, accessToken: 'a'.repeat(8193) + '.b.c' }]) assert.equal((await h.post('verify', body)).status, 400);
  assert.equal((await h.post('verify', { accessToken: 'a'.repeat(17000) })).status, 413);
  assert.equal(h.state.calls.length, 1);
});

test('GET cannot verify email links and status reveals no cookie values', async () => {
  const h = await harness({ [recoveryCookieName]: 't'.repeat(43) });
  assert.equal((await h.get('verify')).status, 404);
  assert.deepEqual(await (await h.get('status')).json(), { ready: true });
  assert.equal(h.state.calls.length, 0);
});

test('malformed successful responses cannot establish recovery or report a confirmed password update', async () => {
  const h = await harness();
  h.state.result = { ticket: 'private-provider-token', expiresIn: 600 };
  assert.equal((await h.post('verify', { tokenHash: 'a'.repeat(64) })).status, 502);
  assert.equal(h.state.values[recoveryCookieName], undefined);
  h.state.values[recoveryCookieName] = 't'.repeat(43);
  h.state.result = {};
  assert.equal((await h.post('reset', { password: 'Synthetic-password' })).status, 503);
  assert.equal(h.state.clearedLogin, 0);
});

test('ordinary login cookies cannot reset a password, and caller-supplied tickets are rejected', async () => {
  const h = await harness({ roamigo_access_token: 'ordinary-login-token' });
  assert.equal((await h.post('reset', { password: 'Synthetic-password' })).status, 401);
  assert.equal((await h.post('reset', { password: 'Synthetic-password', ticket: 't'.repeat(43) })).status, 400);
  assert.equal(h.state.calls.length, 0);
});

test('reset uses the cookie credential and clears both cookies only on confirmed success', async () => {
  const ticket = 't'.repeat(43);
  const h = await harness({ [recoveryCookieName]: ticket });
  h.state.result = { success: true };
  assert.equal((await h.post('reset', { password: 'short' })).status, 400);
  assert.equal(h.state.calls.length, 0);
  const response = await h.post('reset', { password: 'Synthetic-password' });
  assert.equal(response.status, 200);
  assert.deepEqual(h.state.calls[0].body, { ticket, password: 'Synthetic-password' });
  assert.equal(h.state.clearedLogin, 1);
  assert.equal(h.state.values[recoveryCookieName], undefined);
  assert.equal(JSON.stringify(await response.json()).includes(ticket), false);
});

test('expired sessions, rate limits and uncertain updates use safe recovery messages', async () => {
  const h = await harness({ [recoveryCookieName]: 't'.repeat(43) });
  h.state.failure = 429;
  assert.equal((await h.post('reset', { password: 'Synthetic-password' })).status, 429);
  assert.ok(h.state.values[recoveryCookieName]);
  h.state.failure = 503;
  const unavailable = await (await h.post('reset', { password: 'Synthetic-password' })).json();
  assert.match(unavailable.message, /could not be confirmed/);
  assert.equal(h.state.clearedLogin, 0);
  h.state.failure = 401;
  const expired = await h.post('reset', { password: 'Synthetic-password' });
  assert.equal((await expired.json()).restartRequired, true);
  assert.equal(h.state.values[recoveryCookieName], undefined);
});

test('verification exposes only allow-listed failure codes, never private provider errors', async () => {
  const h = await harness();
  h.state.failure = 401;
  h.state.failureBody = { code: 'RECOVERY_AUTH_METHOD_REJECTED', message: 'private-provider-message', token: 'private-token' };
  const allowed = await (await h.post('verify', { tokenHash: 'a'.repeat(64) })).json();
  assert.equal(allowed.code, 'RECOVERY_AUTH_METHOD_REJECTED');
  assert.equal(JSON.stringify(allowed).includes('private'), false);
  h.state.failureBody = { code: 'private-provider-code', message: 'private-provider-message' };
  assert.equal((await (await h.post('verify', { tokenHash: 'a'.repeat(64) })).json()).code, undefined);
  h.state.failure = 404;
  const missing = await h.post('verify', { tokenHash: 'a'.repeat(64) });
  assert.equal(missing.status, 503);
  assert.equal((await missing.json()).code, 'RECOVERY_BACKEND_ROUTE_MISSING');
});

test('a new email link can cancel only the previous recovery cookie, not normal login', async () => {
  const h = await harness({ [recoveryCookieName]: 't'.repeat(43), roamigo_access_token: 'ordinary-login-token' });
  assert.equal((await h.post('cancel', {})).status, 200);
  assert.equal(h.state.values[recoveryCookieName], undefined);
  assert.equal(h.state.values.roamigo_access_token, 'ordinary-login-token');
  assert.equal(h.state.calls.length, 0);
});

const nodes = tree => !tree || typeof tree !== 'object' ? [] : Array.isArray(tree) ? tree.flatMap(nodes) : [tree, ...nodes(tree.props?.children)];
async function formHarness(path) {
  const mock = data(`export const state={values:[],index:0,refs:[],refIndex:0,effects:[],calls:[],result:{ok:true,status:200,message:'private-provider-message'}};
    export function useState(initial){const i=state.index++;if(!(i in state.values))state.values[i]=initial;return[state.values[i],v=>{state.values[i]=v;}];}
    export const useRef=initial=>{const i=state.refIndex++;return state.refs[i]??=( {current:initial});};export const useEffect=effect=>state.effects.push(effect);
    function Control(){};export default Control;export const Alert=Control,Button=Control,FormField=Control,Input=Control;
    export const recoveryRequestMessage=${JSON.stringify(recoveryRequestMessage)};
    export { inspectRecoveryFragment } from ${JSON.stringify(recoveryUrl)};export async function recoveryRequest(action,body){state.calls.push({action,body});return state.result;}
    export const instance=${++instance};`);
  const jsx = data('export const jsx=(type,props)=>({type,props});export const jsxs=jsx;export const Fragment="fragment";');
  const url = await compile(path, { react: mock, 'react/jsx-runtime': jsx, 'next/link': mock, '@/components/ui': mock,
    '@/lib/auth/password-recovery': mock, '@/lib/auth/password': passwordUrl, './PasswordInput': mock });
  const { default: Form } = await import(url);
  const { state } = await import(mock);
  return { state, render() { state.index = 0; state.refIndex = 0; state.effects = []; return Form(); } };
}

test('reset page scrubs the default email fragment and waits for explicit verification', async t => {
  const previous = globalThis.window;
  t.after(() => { globalThis.window = previous; });
  const history = [];
  globalThis.window = { location: { pathname: '/auth/reset-password', search: '', hash: '#access_token=synthetic.payload.signature&refresh_token=synthetic-refresh&sb=&type=recovery' }, history: { state: null, replaceState: (...args) => history.push(args) } };
  const h = await formHarness('../components/auth/ResetPasswordForm.tsx');
  h.render();
  h.state.effects[0]();
  assert.equal(h.state.values[0], 'loading');
  assert.equal(h.state.values[2], '');
  assert.equal(h.state.values[3], '');
  await Promise.resolve();
  assert.deepEqual(history[0], [null, '', '/auth/reset-password']);
  assert.deepEqual(h.state.calls, [{ action: 'cancel', body: {} }]);
  assert.equal(h.state.values[0], 'confirm');
  assert.equal(h.state.values[3], 'LINK_SESSION_READY');
  await nodes(h.render()).find(node => node.props?.children === 'Continue to reset password').props.onClick();
  assert.deepEqual(h.state.calls[1], { action: 'verify', body: { accessToken: 'synthetic.payload.signature', refreshToken: 'synthetic-refresh' } });
  assert.equal(h.state.values[0], 'password');
});

test('invalid-link initialization updates state only after the recovery-cookie response', async t => {
  const previous = globalThis.window;
  t.after(() => { globalThis.window = previous; });
  const history = [];
  globalThis.window = { location: { pathname: '/auth/reset-password', search: '', hash: '#type=recovery&access_token=invalid' }, history: { state: null, replaceState: (...args) => history.push(args) } };
  const h = await formHarness('../components/auth/ResetPasswordForm.tsx');
  h.render();
  h.state.effects[0]();
  assert.deepEqual(history[0], [null, '', '/auth/reset-password']);
  assert.equal(h.state.values[0], 'loading');
  assert.equal(h.state.values[2], '');
  assert.equal(h.state.values[3], '');
  await Promise.resolve();
  assert.equal(h.state.values[0], 'invalid');
  assert.match(h.state.values[2], /incomplete or unsupported/);
  assert.equal(h.state.values[3], 'LINK_INVALID_ACCESS_TOKEN');
  assert.deepEqual(h.state.calls, [{ action: 'cancel', body: {} }]);
});

test('invalid reset links show a single actionable alert rather than competing messages', async () => {
  const h = await formHarness('../components/auth/ResetPasswordForm.tsx');
  h.render();
  h.state.values[0] = 'invalid';
  h.state.values[2] = 'This reset link is incomplete or unsupported.';
  const alerts = nodes(h.render()).filter(node => node.props?.variant === 'warning' || node.props?.variant === 'danger');
  assert.equal(alerts.length, 1);
  assert.equal(alerts[0].props.children, 'This reset link is incomplete or unsupported.');
});

test('reset form rejects mismatched passwords and submits only a confirmed password', async t => {
  const previous = globalThis.FormData;
  globalThis.FormData = class { constructor(form) { this.fields = form.fields; } get(key) { return this.fields[key]; } };
  t.after(() => { globalThis.FormData = previous; });
  const h = await formHarness('../components/auth/ResetPasswordForm.tsx');
  h.render(); h.state.values[0] = 'password';
  let cleared = false;
  const form = { fields: { password: 'Synthetic-password', passwordConfirmation: 'Different-password' }, reset() { cleared = true; } };
  const submit = () => nodes(h.render()).find(node => node.type === 'form').props.onSubmit({ preventDefault() {}, currentTarget: form });
  await submit();
  assert.equal(h.state.calls.length, 0);
  assert.ok(nodes(h.render()).some(node => node.props?.children === 'The passwords do not match.'));
  form.fields.passwordConfirmation = form.fields.password;
  await submit();
  assert.deepEqual(h.state.calls, [{ action: 'reset', body: { password: 'Synthetic-password' } }]);
  assert.equal(cleared, true);
  assert.equal(h.state.values[0], 'done');
});

test('request form shows generic confirmation rather than a provider message and blocks immediate resend', async t => {
  const previous = globalThis.FormData;
  globalThis.FormData = class { constructor(form) { this.fields = form.fields; } get(key) { return this.fields[key]; } };
  t.after(() => { globalThis.FormData = previous; });
  const h = await formHarness('../components/auth/ForgotPasswordForm.tsx');
  assert.ok(nodes(h.render()).some(node => node.props?.label === 'Email Address'));
  assert.ok(nodes(h.render()).some(node => node.props?.children === 'Send Reset Link'));
  const form = { fields: { email: 'synthetic@example.com' } };
  const submit = () => h.render().props.onSubmit({ preventDefault() {}, currentTarget: form });
  await submit();
  assert.ok(nodes(h.render()).some(node => node.props?.children === recoveryRequestMessage));
  assert.ok(nodes(h.render()).some(node => node.props?.children === 'Resend Link'));
  assert.equal(nodes(h.render()).some(node => node.props?.children === 'private-provider-message'), false);
  await submit();
  assert.equal(h.state.calls.length, 1);
  assert.ok(nodes(h.render()).some(node => node.props?.children === 'Wait one minute before requesting another email.'));
});
