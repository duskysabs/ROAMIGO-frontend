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
const formsUrl = await compile("../lib/admin/forms.ts");
const nodes = tree => !tree || typeof tree !== "object" ? [] : Array.isArray(tree) ? tree.flatMap(nodes) : [tree, ...nodes(tree.props?.children), ...nodes(tree.props?.footer)];
const catalog = [
  { id: "11111111-1111-4111-8111-111111111111", name: "VAN", isActive: true },
  { id: "22222222-2222-4222-8222-222222222222", name: "SEDAN", isActive: false },
];
const vehicle = { id: "33333333-3333-4333-8333-333333333333", vehicleModel: "Synthetic vehicle", vehicleTypeId: catalog[0].id };
let instance = 0;
async function harness(resource = "vehicles") {
  const mockUrl = data(`
    export const state = { values: [], index: 0, effects: [] };
    export function useState(initial) {
      const i = state.index++;
      if (!(i in state.values)) state.values[i] = typeof initial === 'function' ? initial() : initial;
      return [state.values[i], next => state.values[i] = typeof next === 'function' ? next(state.values[i]) : next];
    }
    export const useRef = initial => ({ current: initial });
    export const useId = () => 'admin-vehicle-test';
    export const useEffect = callback => state.effects.push(callback);
    export function Modal() {} export function RecordPhotoEditor() {} export function PageHeading() {} export function Button() {} export function Card() {}
    export function Alert() {} export function EmptyState() {} export function FormField() {}
    export function Input() {} export function Textarea() {} export function Badge() {}
    export default function Component() {}
    export const instance = ${++instance};
  `);
  const jsxUrl = data("export const jsx = (type, props) => ({ type, props }); export const jsxs = jsx; export const Fragment = 'fragment';");
  const moduleUrl = await compile("../components/admin/AdminWorkspace.tsx", {
    "./RecordPhoto": mockUrl, "@/components/staff/WorkspaceSkeleton": mockUrl, react: mockUrl, "react/jsx-runtime": jsxUrl, "@/components/ui": mockUrl,
    "@/components/ui/dialog": mockUrl, "./AdminPersonPicker": mockUrl, "next/link": mockUrl,
    "@/components/staff/StaffUI": mockUrl, "@/lib/admin/config": configUrl,
    "@/lib/admin/vehicle-types": categoriesUrl, "@/lib/admin/forms": formsUrl,
  });
  const { default: Workspace } = await import(moduleUrl);
  const { state } = await import(mockUrl);
  return {
    state,
    render(Component = Workspace, props = { resource }) {
      state.index = 0; state.effects = [];
      return Component(props);
    },
    editor(tree) { return nodes(tree).find(node => node.type?.name === "AdminEditor"); },
    reset() { state.values = []; },
  };
}
async function effects(h, t) {
  for (const effect of h.state.effects) {
    const cleanup = effect();
    if (cleanup) t.after(cleanup);
  }
  await new Promise(resolve => setImmediate(resolve));
}
async function load(h, t, categoryResponse, rows = []) {
  const previous = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async url => {
    calls.push(url);
    return url === "/api/admin/vehicle-types" ? categoryResponse() : Response.json(rows);
  };
  t.after(() => { globalThis.fetch = previous; });
  h.render();
  await effects(h, t);
  return calls;
}
function createButton(h) { return nodes(h.render()).find(node => node.type?.name === "PageHeading").props.action; }
function openCreate(h) {
  const button = createButton(h);
  assert.equal(button.props.disabled, false);
  button.props.onClick({ currentTarget: {} });
  return h.editor(h.render());
}

test("vehicle setup uses a labelled dropdown and allows preparing an inactive category", async t => {
  const h = await harness();
  await load(h, t, () => Response.json(catalog));
  const editor = openCreate(h);
  assert.equal(editor.props.catalogBlocked, false);
  h.reset();
  const tree = nodes(h.render(editor.type, editor.props));
  const field = tree.find(node => node.props?.id === "admin-vehicleTypeId");
  const rendered = nodes(field.type(field.props));
  assert.equal(rendered[0].props.label, "Vehicle Category");
  const selectComponent = rendered.find(node => node.type?.name === "CategorySelect");
  const select = selectComponent.type(selectComponent.props);
  assert.equal(select.type, "select");
  assert.equal(select.props.name, "admin-vehicleTypeId");
  assert.equal(rendered[0].props.htmlFor, select.props.id);
  const sedan = nodes(select).find(node => node.type === "option" && node.props.value === catalog[1].id);
  assert.equal(sedan.props.children.join(""), "SEDAN (Inactive)");
  assert.notEqual(sedan.props.disabled, true);
  field.props.onChange(catalog[1].id);
  const updated = nodes(h.render(editor.type, editor.props)).find(node => node.props?.id === "admin-vehicleTypeId");
  assert.equal(updated.props.value, catalog[1].id);
});

test("empty or failed categories block creation and prevent editing a vehicle with an unverified category", async t => {
  for (const [name, response] of [["empty", () => Response.json([])], ["unavailable", () => Response.json({}, { status: 503 })]]) {
    await t.test(name, async subtest => {
      const h = await harness();
      await load(h, subtest, response, [vehicle]);
      assert.equal(createButton(h).props.disabled, true);
      nodes(h.render()).find(node => node.props?.id === "edit-" + vehicle.id).props.onClick({ currentTarget: {} });
      const editor = h.editor(h.render());
      assert.equal(editor.props.catalogBlocked, true);
      h.reset();
      const tree = nodes(h.render(editor.type, editor.props));
      assert.equal(tree.find(node => node.props?.type === "submit").props.disabled, true);
      assert.equal(tree.find(node => node.type === "fieldset").props.disabled, true);
      await tree.find(node => node.type === "form").props.onSubmit({ preventDefault() {} });
    });
  }
});

test("refresh retries categories and recovers from an unavailable catalog", async t => {
  const h = await harness();
  let available = false;
  const calls = await load(h, t, () => available ? Response.json(catalog) : Response.json({}, { status: 503 }));
  assert.equal(createButton(h).props.disabled, true);
  nodes(h.render()).find(node => node.props?.children === "Refresh records").props.onClick();
  available = true;
  h.render();
  await effects(h, t);
  assert.equal(calls.filter(url => url === "/api/admin/vehicle-types").length, 2);
  assert.equal(openCreate(h).props.catalogBlocked, false);
});

test("category management shows setup status without a dead edit action or package pricing", async t => {
  const h = await harness("vehicle-types");
  await load(h, t, () => Response.json(catalog), catalog);
  const tree = nodes(h.render());
  assert.equal(tree.some(node => String(node.props?.id).startsWith("edit-")), false);
  const summary = tree.find(node => node.type?.name === "RecordSummary");
  const rendered = nodes(summary.type(summary.props));
  assert.equal(rendered.some(node => node.props?.children === "Booking readiness"), true);
  assert.equal(rendered.some(node => node.props?.children === "Base price"), false);
});
