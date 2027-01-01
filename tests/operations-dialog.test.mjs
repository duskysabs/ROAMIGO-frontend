import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";
const data = source => "data:text/javascript;base64," + Buffer.from(source).toString("base64");
const react = data("export const useRef = () => ({current:null}); export const useId = () => 'dialog-title'; export const useEffect = () => {};");
const jsx = data("export const jsx = (type, props) => ({type,props}); export const jsxs = jsx; export const Fragment = 'fragment';");
const styles = data("export default {framed:'framed',side:'side',header:'header',frame:'frame',body:'body',footer:'footer'};");
const button = data("export default function Button() {};");
const source = await readFile(new URL("../components/ui/dialog.tsx", import.meta.url), "utf8");
const imports = { react, "react/jsx-runtime": jsx, "./button": button, "./dialog.module.css": styles };
const compiled = ts.transpileModule(source, { compilerOptions: {module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX} }).outputText;
const { default: Dialog } = await import(data(compiled.replace(/from (["'])([^"']+)\1/g, (_, quote, name) => "from " + JSON.stringify(imports[name]))));

test("only the current dialog handles Escape and busy dialogs cannot dismiss", () => {
  for (const busy of [false,true]) {
    let closed = 0, prevented = 0, stopped = 0;
    const tree = Dialog({title:"Details",children:"Record",busy,onClose:() => closed++});
    tree.props.onCancel({preventDefault:() => prevented++,stopPropagation:() => stopped++});
    assert.equal(prevented,1); assert.equal(stopped,1); assert.equal(closed,busy ? 0 : 1);
  }
});

test("side drawers opt into the shared scroll frame while centered dialogs keep their default layout", () => {
  const side = Dialog({title:"Details",children:"Record",placement:"side",size:"wide",onClose:() => {}});
  assert.equal(side.props["data-placement"],"side");
  assert.equal(side.props["data-size"],"wide");
  assert.equal(side.props["data-layout"],"framed");
  assert.match(side.props.className,/side/);
  assert.equal(side.props.children.props.className,"frame");
  const center = Dialog({title:"Confirm",children:"Review",onClose:() => {}});
  assert.equal(center.props["data-placement"],"center");
  assert.equal(center.props["data-layout"],undefined);
});
