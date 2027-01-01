import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";

const moduleUrl = source => "data:text/javascript;base64," + Buffer.from(source).toString("base64");
async function loadSource(path, imports = {}) {
  const source = await readFile(new URL(path, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } });
  return moduleUrl(outputText.replace(/from (["'])([^"']+)\1/g, (match, quote, name) => imports[name] ? "from " + JSON.stringify(imports[name]) : match));
}
const config = await loadSource("../lib/admin/config.ts");
const categories = await loadSource("../lib/admin/vehicle-types.ts");
const { buildAdminOverview } = await import(await loadSource("../lib/admin/overview.ts", { "./config": config, "./vehicle-types": categories }));
const empty = () => ({ staff: 0, vehicles: [], drivers: [], packages: [], categories: [], pricing: [] });
const now = new Date("2026-12-31T16:00:00Z");
const driver = (id, expiry, employmentStatus = "ACTIVE") => ({ id, licenseExpiry: expiry, driverStatus: "AVAILABLE", staff: { employmentStatus, user: { accountStatus: "ACTIVE" } } });

test("empty sources preserve real zero counts and no attention items", () => {
  const result = buildAdminOverview(empty(), now);
  assert.deepEqual(result.metrics.map(metric => metric.value), [0, 0, 0, 0]);
  assert.deepEqual(result.attention, []);
  assert.deepEqual(result.unavailable, []);
});

test("missing sources stay unavailable rather than becoming zero or healthy", () => {
  const result = buildAdminOverview({ staff: null, vehicles: null, drivers: null, packages: null, categories: null, pricing: null }, now);
  assert.equal(result.unavailable.length, 6);
  assert.deepEqual(result.metrics.map(metric => metric.value), [null, null, null, null]);
  assert.deepEqual(result.attention, []);
});

test("licence checks use Philippine dates and include the 30-day boundary", () => {
  const result = buildAdminOverview({ ...empty(), drivers: [
    driver("expired", "2026-12-31T00:00:00Z"),
    driver("today", "2027-01-01T00:00:00Z"),
    driver("boundary", "2027-01-31T00:00:00Z"),
    driver("later", "2027-02-01T00:00:00Z"),
    driver("inactive", "2026-01-01T00:00:00Z", "INACTIVE"),
  ] }, now);
  assert.equal(result.metrics[2].value, 4);
  assert.equal(result.attention.find(item => item.title === "Expired Driver Licences").count, 1);
  assert.equal(result.attention.find(item => item.title === "Licences Expiring Soon").count, 2);
});

test("pairing checks exclude inactive vehicles and accept all readiness states", () => {
  const result = buildAdminOverview({ ...empty(), vehicles: [
    { id: "ready", vehicleStatus: "AVAILABLE", assignedDriverId: "driver" },
    { id: "turnaround", vehicleStatus: "TURNAROUND", assignedDriverId: null },
    { id: "assigned", vehicleStatus: "ASSIGNED", assignedDriverId: "driver-2" },
    { id: "inactive", vehicleStatus: "INACTIVE", assignedDriverId: null },
  ] }, now);
  assert.equal(result.metrics[1].value, 1);
  assert.equal(result.attention.find(item => item.title === "Vehicles Without a Driver").count, 1);
});

test("pricing attention requires active categories and currently effective prices", () => {
  const price = { id: "current", vehicleTypeId: "sedan", isActive: true, effectiveFrom: now.toISOString(), effectiveUntil: now.toISOString() };
  const result = buildAdminOverview({ ...empty(), categories: [
    { id: "sedan", vehicleType: "SEDAN", isActive: true },
    { id: "van", vehicleType: "VAN", isActive: true },
    { id: "bus", vehicleType: "BUS", isActive: false },
  ], pricing: [price, { ...price, id: "future", vehicleTypeId: "van", effectiveFrom: "2027-02-01T00:00:00Z", effectiveUntil: null }] }, now);
  assert.equal(result.attention.find(item => item.title === "Categories Need Pricing").count, 1);
});

test("malformed data affects its own source without hiding other valid counts", () => {
  const result = buildAdminOverview({ ...empty(), staff: 3, vehicles: [{ id: "unknown", vehicleStatus: "UNKNOWN", assignedDriverId: null }], packages: [{ id: "published", packageStatus: "ACTIVE" }] }, now);
  assert.deepEqual(result.metrics.map(metric => metric.value), [3, null, 0, 1]);
  assert.deepEqual(result.unavailable, ["Vehicles"]);
});
