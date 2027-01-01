import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";
const url = source => "data:text/javascript;base64," + Buffer.from(source).toString("base64");
const compile = source => ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } }).outputText;
const config = url(compile(await readFile(new URL("../lib/admin/config.ts", import.meta.url), "utf8")));
const source = compile(await readFile(new URL("../lib/admin/staff.ts", import.meta.url), "utf8"));
const { parseStaffRecord, parseStaffPage, staffName, staffRole } = await import(url(source.replace('from "./config"', 'from ' + JSON.stringify(config))));
const row = { id: "11111111-1111-4111-8111-111111111111", userId: "22222222-2222-4222-8222-222222222222", employmentStatus: "ACTIVE", user: { firstName: "Demo", lastName: "Staff", phoneNumber: null, birthDate: null, homeAddress: null, role: "STAFF", accountStatus: "ACTIVE" }, driver: null };
test("staff records retain nullable contact data without inventing identities", () => {
  assert.ok(parseStaffRecord(row));
  assert.equal(staffName(row), "Demo Staff");
  assert.equal(staffRole("ADMIN"), "Administrator");
  for (const invalid of [{ ...row, id: "invalid" }, { ...row, employmentStatus: ["ACTIVE"] }, { ...row, user: { ...row.user, role: "SUPERADMIN" } }, { ...row, driver: {} }]) assert.equal(parseStaffRecord(invalid), null);
});
test("directory totals and pagination reject malformed or incomplete pages", () => {
  const page = { data: [row], meta: { page: 1, limit: 20, total: 1, totalPages: 1 } };
  assert.equal(parseStaffPage(page).total, 1);
  assert.equal(parseStaffPage({ data: [], meta: { page: 1, limit: 20, total: 0, totalPages: 0 } }).pages, 1);
  assert.equal(parseStaffPage({ ...page, meta: { ...page.meta, total: 2 } }), null);
  assert.equal(parseStaffPage({ ...page, data: [row, row], meta: { ...page.meta, total: 2 } }), null);
});
