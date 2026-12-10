import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";

const data = source => "data:text/javascript;base64," + Buffer.from(source).toString("base64");
async function compile(path, imports = {}) {
  const source = await readFile(new URL(path, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } });
  return data(outputText.replace(/from (["'])([^"']+)\1/g, (match, _quote, name) => imports[name] ? "from " + JSON.stringify(imports[name]) : match));
}
const jsxUrl = data("export const jsx=(type,props)=>({type,props}); export const jsxs=jsx; export const Fragment='fragment';");
const stubUrl = data("export default function Component(){}; export const earliestBookingDateValue=()=> '2099-01-01'; export const returnScheduleError=()=>undefined;");
const iconUrl = await compile("../components/bookings/VehicleCategoryIcon.tsx", { "react/jsx-runtime": jsxUrl });
const { default: Icon, vehicleCategoryLabel } = await import(iconUrl);
const selectorUrl = await compile("../components/bookings/VehicleCategorySelector.tsx", {
  "react/jsx-runtime": jsxUrl, "@/components/ui/alert": stubUrl, "./VehicleCategoryIcon": iconUrl,
});
const { default: Selector } = await import(selectorUrl);
const { default: TripDetails } = await import(await compile("../components/bookings/TripDetailsStep.tsx", {
  "react/jsx-runtime": jsxUrl, "./TripDateTimeRow": stubUrl, "./PassengerCounter": stubUrl,
  "./VehicleCategorySelector": selectorUrl, "@/lib/bookings/schedule": stubUrl, "@/lib/bookings/calendar": stubUrl,
  "@/components/ui/card": stubUrl,
}));
const nodes = tree => !tree || typeof tree !== "object" ? [] : Array.isArray(tree) ? tree.flatMap(nodes) : [tree, ...nodes(tree.props?.children)];
const categories = [
  { id: "sedan", name: "SEDAN", maximumPassengerCapacity: 4 },
  { id: "suv", name: "SUV", maximumPassengerCapacity: 6 },
  { id: "van", name: "VAN", maximumPassengerCapacity: 14 },
  { id: "minibus", name: "MINIBUS", maximumPassengerCapacity: 28 },
  { id: "bus", name: "BUS", maximumPassengerCapacity: 40 },
];
const props = { id: "test-vehicle", vehicleTypes: categories, value: "", passengerCount: 1, onChange() {} };

test("customer cards show only returned categories, including Bus, without unavailable placeholders", () => {
  const all = nodes(Selector(props));
  assert.equal(all.filter(node => node.type === "input" && node.props.type === "radio").length, 5);
  assert.ok(all.some(node => node.props?.children === "Bus"));
  const vanOnly = nodes(Selector({ ...props, vehicleTypes: [categories[2]] }));
  assert.equal(vanOnly.filter(node => node.type === "input").length, 1);
  assert.ok(vanOnly.some(node => node.props?.children === "Van"));
  assert.equal(vanOnly.some(node => node.props?.children === "Sedan"), false);
  assert.equal(vanOnly.some(node => node.props?.children === "Unavailable"), false);
  assert.equal(vanOnly.find(node => node.props?.id === "test-vehicle-0-capacity").props.children[1], 14);
});

test("native radio inputs are labelled, reflect selection and submit only a catalog ID", () => {
  const changes = [];
  const tree = nodes(Selector({ ...props, value: "suv", onChange: id => changes.push(id) }));
  const inputs = tree.filter(node => node.type === "input");
  assert.equal(inputs[1].props.checked, true);
  assert.equal(inputs[0].props.checked, false);
  for (const input of inputs) {
    assert.equal(input.props.type, "radio");
    assert.equal(input.props.name, "test-vehicle");
    assert.ok(tree.some(node => node.props?.htmlFor === input.props.id));
    assert.ok(tree.some(node => node.props?.id === input.props["aria-labelledby"]));
  }
  inputs[0].props.onChange({ currentTarget: { checked: false } });
  assert.deepEqual(changes, []);
  inputs[0].props.onChange({ currentTarget: { checked: true } });
  assert.deepEqual(changes, ["sedan"]);
});

test("passenger increases disable undersized categories and explain an invalid existing selection", () => {
  const changes = [];
  const tree = nodes(Selector({ ...props, passengerCount: 7, value: "suv", onChange: id => changes.push(id) }));
  const inputs = tree.filter(node => node.type === "input");
  assert.equal(inputs[0].props.disabled, true);
  assert.equal(inputs[1].props.disabled, true);
  assert.equal(inputs[1].props.checked, true);
  assert.ok(inputs.every(input => input.props["aria-invalid"] === undefined));
  assert.ok(inputs[1].props["aria-describedby"].split(" ").includes("test-vehicle-capacity"));
  assert.ok(tree.some(node => node.props?.id === "test-vehicle-capacity"));
  assert.equal(inputs[2].props.disabled, false);
  assert.ok(tree.some(node => node.props?.children === "Your group needs more seats. Choose another vehicle category."));
  inputs[1].props.onChange({ currentTarget: { checked: true } });
  assert.deepEqual(changes, []);
  inputs[2].props.onChange({ currentTarget: { checked: true } });
  assert.deepEqual(changes, ["van"]);
  assert.equal(nodes(Selector({ ...props, passengerCount: 2 })).find(node => node.type === "input").props.disabled, false);
});

test("empty catalogs, groups beyond all capacities and stale selections have explicit recovery messages", () => {
  const empty = nodes(Selector({ ...props, vehicleTypes: [] }));
  assert.equal(empty.some(node => node.type === "input"), false);
  assert.ok(empty.some(node => node.props?.children === "No vehicle categories are currently offered. Please try again later."));
  const tooMany = nodes(Selector({ ...props, passengerCount: 41 }));
  assert.ok(tooMany.filter(node => node.type === "input").every(node => node.props.disabled));
  assert.ok(tooMany.some(node => node.props?.children === "None of these vehicles can seat your group. Contact us to discuss your trip."));
  const stale = nodes(Selector({ ...props, value: "removed-category" }));
  assert.equal(stale.find(node => node.props?.role === "alert").props.children, "Choose a vehicle category again.");
  const invalid = nodes(Selector({ ...props, error: "Choose a vehicle category." }));
  assert.ok(invalid.find(node => node.type === "fieldset").props["aria-describedby"].includes("test-vehicle-error"));
  for (const input of invalid.filter(node => node.type === "input")) {
    assert.equal(input.props["aria-invalid"], undefined);
    assert.ok(input.props["aria-describedby"].split(" ").includes("test-vehicle-error"));
  }
});

test("each known vehicle has a distinct decorative silhouette and readable category name", () => {
  const paths = categories.map(type => nodes(Icon({ name: type.name })).filter(node => node.type === "path").map(node => node.props.d).join(" "));
  assert.equal(new Set(paths).size, 5);
  assert.equal(Icon({ name: "VAN" }).props["aria-hidden"], "true");
  assert.equal(Icon({ name: "SEDAN" }).props.focusable, "false");
  assert.equal(vehicleCategoryLabel("suv"), "SUV");
  assert.equal(vehicleCategoryLabel("SEDAN"), "Sedan");
  assert.equal(vehicleCategoryLabel("Custom vehicle"), "Custom vehicle");
});

test("Custom Trip uses the selector without clearing schedule, route or passenger values", () => {
  const draft = { startDatetime: "2099-12-13T09:00", endDatetime: "2099-12-13T18:00", passengerCount: 2, vehicleTypeId: "suv", notes: "Keep these notes", pickup: { searchText: "Example pickup" } };
  let changed;
  const selector = nodes(TripDetails({ draft, errors: {}, vehicleTypes: categories, onChange: next => { changed = next; } })).find(node => node.type === Selector);
  assert.equal(selector.props.passengerCount, 2);
  assert.equal(selector.props.vehicleTypes, categories);
  selector.props.onChange("van");
  assert.deepEqual(changed, { ...draft, vehicleTypeId: "van" });
  assert.equal(changed.pickup, draft.pickup);
});

test("package duration keeps the computed return read-only without changing vehicle selection", () => {
  const draft = { startDatetime: "2099-12-13T09:00", endDatetime: "2099-12-13T12:00", passengerCount: 2, vehicleTypeId: "suv" };
  let changed;
  const props = { draft, errors: {}, vehicleTypes: categories, onChange: next => { changed = next; } };
  const custom = nodes(TripDetails(props));
  assert.ok(custom.some(node => node.props?.id === "endDatetime" && typeof node.props.onChange === "function"));
  const fixed = nodes(TripDetails({ ...props, durationMinutes: 180 }));
  assert.equal(fixed.some(node => node.props?.id === "endDatetime" && typeof node.props.onChange === "function"), false);
  assert.ok(fixed.some(node => Array.isArray(node.props?.children) && node.props.children.includes(180)));
  fixed.find(node => node.type === Selector).props.onChange("van");
  assert.deepEqual(changed, { ...draft, vehicleTypeId: "van" });
  assert.doesNotThrow(() => TripDetails({ ...props, durationMinutes: 180, draft: { ...draft, startDatetime: "", endDatetime: "" } }));
});
