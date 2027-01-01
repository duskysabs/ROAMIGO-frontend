import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";

const data = source => "data:text/javascript;base64," + Buffer.from(source).toString("base64");
async function compile(path, imports = {}) {
  const source = await readFile(new URL(path, import.meta.url), "utf8");
  const result = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } });
  return data(result.outputText.replace(/from (["'])([^"']+)\1/g, (match, _quote, name) => imports[name] ? "from " + JSON.stringify(imports[name]) : match));
}
const configUrl = await compile("../lib/admin/config.ts");
const categoriesUrl = await compile("../lib/admin/vehicle-types.ts");
const nodes = tree => !tree || typeof tree !== "object" ? [] : Array.isArray(tree) ? tree.flatMap(nodes) : [tree, ...nodes(tree.props?.children)];
let instance = 0;
async function harness() {
  const mockUrl = data(`
    export const state = { values: [], index: 0, effects: [] };
    export function useState(initial) {
      const i = state.index++;
      if (!(i in state.values)) state.values[i] = typeof initial === 'function' ? initial() : initial;
      return [state.values[i], next => state.values[i] = typeof next === 'function' ? next(state.values[i]) : next];
    }
    export const useRef = initial => ({ current: initial });
    export const useEffect = callback => state.effects.push(callback);
    export function Modal() {} export function PageHeading() {} export function Button() {} export function Card() {}
    export function RecordPhotoEditor() {}
    export function Alert() {} export function EmptyState() {} export function FormField() {}
    export function Input() {} export function Textarea() {}
    export const instance = ${++instance};
  `);
  const jsxUrl = data("export const jsx = (type, props) => ({ type, props }); export const jsxs = jsx; export const Fragment = 'fragment';");
  const moduleUrl = await compile("../components/admin/AdminWorkspace.tsx", {
    "./RecordPhoto": mockUrl, "@/components/staff/WorkspaceSkeleton": data("export default function WorkspaceSkeleton() {}"), react: mockUrl, "react/jsx-runtime": jsxUrl, "@/components/ui": mockUrl,
    "@/components/staff/StaffUI": mockUrl, "@/lib/admin/config": configUrl,
    "@/lib/admin/vehicle-types": categoriesUrl,
  });
  const { default: Workspace } = await import(moduleUrl);
  const { state } = await import(mockUrl);
  return {
    state,
    render(Component = Workspace, props = { resource: "vehicles" }) {
      state.index = 0; state.effects = [];
      return Component(props);
    },
    editor(tree) { return nodes(tree).find(node => node.type?.name === "AdminEditor"); },
    reset() { state.values = []; },
  };
}
const catalog = [
  { id: "11111111-1111-4111-8111-111111111111", name: "VAN", isActive: true },
  { id: "22222222-2222-4222-8222-222222222222", name: "SEDAN", isActive: false },
];
async function load(h, t, categoryResponse) {
  const previous = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async url => {
    calls.push(url);
    return url === "/api/admin/vehicle-types" ? categoryResponse() : Response.json([]);
  };
  t.after(() => { globalThis.fetch = previous; });
  h.render();
  for (const effect of h.state.effects) {
    const cleanup = effect();
    if (cleanup) t.after(cleanup);
  }
  await new Promise(resolve => setImmediate(resolve));
  return calls;
}
function openCreate(h) {
  const heading = nodes(h.render()).find(node => node.type?.name === "PageHeading");
  assert.equal(heading.props.action.props.disabled, false);
  heading.props.action.props.onClick();
  return h.editor(h.render());
}

test("vehicle setup uses a labelled dropdown and allows preparing an inactive category", async t => {
  const h = await harness();
  await load(h, t, () => Response.json(catalog));
  const editor = openCreate(h);
  assert.equal(editor.props.catalogBlocked, false);
  h.reset();
  const fields = nodes(h.render(editor.type, editor.props));
  const category = fields.find(node => node.props?.id === "admin-vehicleTypeId");
  const rendered = nodes(category.type(category.props));
  const select = rendered.find(node => node.type === "select");
  assert.equal(select.props.name, "admin-vehicleTypeId");
  assert.equal(select.props.disabled, false);
  assert.equal(select.props["aria-describedby"], "admin-vehicleTypeId-hint");
  assert.equal(rendered.find(node => node.type === "label").props.htmlFor, select.props.id);
  const sedan = rendered.find(node => node.type === "option" && node.props.value === catalog[1].id);
  assert.equal(sedan.props.children, "SEDAN (Inactive)");
  assert.notEqual(sedan.props.disabled, true);
  category.props.onChange(catalog[1].id);
  const updated = nodes(h.render(editor.type, editor.props)).find(node => node.props?.id === "admin-vehicleTypeId");
  assert.equal(updated.props.value, catalog[1].id);
});

test("an empty or failed category list blocks vehicle submission without a manual ID fallback", async t => {
  for (const [name, response] of [["empty", () => Response.json([])], ["unavailable", () => Response.json({ message: "Unavailable" }, { status: 503 })]]) {
    await t.test(name, async subtest => {
      const h = await harness();
      await load(h, subtest, response);
      const editor = openCreate(h);
      assert.equal(editor.props.catalogBlocked, true);
      h.reset();
      const tree = nodes(h.render(editor.type, editor.props));
      assert.equal(tree.find(node => node.props?.type === "submit").props.disabled, true);
      const field = tree.find(node => node.props?.id === "admin-vehicleTypeId");
      assert.equal(nodes(field.type(field.props)).find(node => node.type === "select").props.disabled, true);
      await tree.find(node => node.type === "form").props.onSubmit({ preventDefault() {} });
    });
  }
});

test("refresh retries the category request and clears an earlier unavailable state", async t => {
  const h = await harness();
  let available = false;
  const calls = await load(h, t, () => available ? Response.json(catalog) : Response.json({}, { status: 503 }));
  assert.ok(nodes(h.render()).some(node => node.props?.children === "The category list is unavailable. Close any open form and refresh records to retry."));
  nodes(h.render()).find(node => node.props?.children === "Refresh Records").props.onClick();
  available = true;
  h.render();
  for (const effect of h.state.effects) {
    const cleanup = effect();
    if (cleanup) t.after(cleanup);
  }
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(calls.filter(url => url === "/api/admin/vehicle-types").length, 2);
  assert.equal(openCreate(h).props.catalogBlocked, false);
});
