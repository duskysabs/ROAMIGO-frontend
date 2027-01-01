import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";
const source = await readFile(new URL("../lib/operations/loading.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } });
const { workspaceLoadingVariant } = await import("data:text/javascript;base64," + Buffer.from(outputText).toString("base64"));

test("overview and policy routes select matching loading layouts", () => {
  for (const path of ["/admin", "/staff", "/accounting"]) assert.equal(workspaceLoadingVariant(path), "dashboard");
  for (const path of ["/admin/payment-policy", "/admin/booking-policy"]) assert.equal(workspaceLoadingVariant(path), "policy");
});
test("new booking and profile forms take precedence over booking details", () => {
  assert.equal(workspaceLoadingVariant("/staff/bookings/new"), "form");
  assert.equal(workspaceLoadingVariant("/staff/profile"), "form");
  assert.equal(workspaceLoadingVariant("/staff/bookings/11111111-1111-4111-8111-111111111111"), "detail");
});
test("records, calendar, reports and admin catalogs use their own structures", () => {
  assert.equal(workspaceLoadingVariant("/staff/bookings"), "table");
  assert.equal(workspaceLoadingVariant("/staff/fleet"), "table");
  assert.equal(workspaceLoadingVariant("/staff/calendar"), "calendar");
  assert.equal(workspaceLoadingVariant("/staff/reports"), "report");
  assert.equal(workspaceLoadingVariant("/accounting/reports"), "report");
  assert.equal(workspaceLoadingVariant("/admin/vehicles"), "table");
  assert.equal(workspaceLoadingVariant("/admin/staff"), "table");
  assert.equal(workspaceLoadingVariant("/admin/drivers"), "table");
  assert.equal(workspaceLoadingVariant("/staff/help"), "lines");
});
