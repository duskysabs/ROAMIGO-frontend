import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";

async function load(path) {
  const source = await readFile(new URL(path, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } });
  return import("data:text/javascript;base64," + Buffer.from(outputText).toString("base64"));
}
const { buildAdminFields, manilaDateTime, parseManilaDateTime } = await load("../lib/admin/forms.ts");
const { adminResources } = await load("../lib/admin/config.ts");

test("editing a staff profile without a phone can clear birth date and address", () => {
  const fields = adminResources.staff.actions.find(action => action.id === "edit").fields;
  assert.deepEqual(buildAdminFields(fields, { firstName: "Juan", lastName: "Reyes (DEMO)", phoneNumber: "", birthDate: "", homeAddress: "" }), {
    firstName: "Juan", lastName: "Reyes (DEMO)", birthDate: null, homeAddress: null,
  });
  const create = adminResources.staff.actions.find(action => action.id === "create").fields;
  assert.throws(() => buildAdminFields(create, { userId: "demo", firstName: "Juan", lastName: "Reyes (DEMO)" }), /phone/);
});

test("required numbers cannot silently become zero, while zero coordinates remain valid", () => {
  const fields = [{ name: "latitude", label: "Latitude", kind: "number" }];
  assert.equal(buildAdminFields(fields, { latitude: "0" }).latitude, 0);
  for (const latitude of ["", " ", "not a number", "Infinity"]) assert.throws(() => buildAdminFields(fields, { latitude }));
});

test("pricing effective dates use Manila time across midnight regardless of host timezone", () => {
  assert.equal(manilaDateTime(new Date("2026-12-09T16:30:00Z")), "2026-12-10T00:30");
  assert.equal(parseManilaDateTime("2026-12-10T00:30").toISOString(), "2026-12-09T16:30:00.000Z");
  for (const value of ["2026-02-30T12:00", "2026-12-10", "", "2026-12-10T25:00"]) assert.throws(() => parseManilaDateTime(value));
});
