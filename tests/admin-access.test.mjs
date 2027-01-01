import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";

const url = source => "data:text/javascript;base64," + Buffer.from(source).toString("base64");
async function moduleSource(path, imports = {}) {
  const source = await readFile(new URL(path, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
  return url(outputText.replace(/from (["'])([^"']+)\1/g, (match, quote, name) => imports[name] ? "from " + JSON.stringify(imports[name]) : match));
}
const configUrl = await moduleSource("../lib/admin/config.ts");
const fleetUrl = await moduleSource("../lib/admin/fleet.ts", { "./config": configUrl });
const vehicleTypesUrl = await moduleSource("../lib/admin/vehicle-types.ts");
const { parseAdminVehicleTypes } = await import(vehicleTypesUrl);
const { isAdministrator, isAdminResource, adminResources } = await import(configUrl);
test("vehicle categories validate active and inactive rows without inventing missing categories", () => {
  const row = { id: "11111111-1111-4111-8111-111111111111", vehicleType: "SEDAN", isActive: false };
  assert.deepEqual(parseAdminVehicleTypes([row]), [{ id: row.id, name: "SEDAN", isActive: false }]);
  assert.deepEqual(parseAdminVehicleTypes([{ id: row.id, name: "VAN", isActive: true }]), [{ id: row.id, name: "VAN", isActive: true }]);
  assert.deepEqual(parseAdminVehicleTypes([]), []);
  for (const invalid of [null, {}, [null], [{ ...row, isActive: "false" }], [{ ...row, vehicleType: "OTHER" }], [{ ...row, id: "" }], [row, row], [row, { ...row, id: "22222222-2222-4222-8222-222222222222" }]]) {
    assert.equal(parseAdminVehicleTypes(invalid), null);
  }
});

test("Admin category reads include inactive categories through the authenticated management endpoint", async () => {
  const session = { status: "authenticated", user: { role: "ADMIN" } };
  const records = [
    { id: "11111111-1111-4111-8111-111111111111", vehicleType: "SEDAN", isActive: false },
    { id: "22222222-2222-4222-8222-222222222222", vehicleType: "VAN", isActive: true },
  ];
  const result = await harness(session, undefined, undefined, "vehicle-types", records);
  assert.equal(result.response.status, 200);
  assert.equal(result.response.headers.get("Cache-Control"), "no-store");
  assert.equal(result.calls.length, 1);
  assert.equal(result.calls[0][0], "admin/vehicle-types");
  assert.equal(result.calls[0][1].headers.Authorization, "Bearer synthetic-token");
  assert.deepEqual(await result.response.json(), records.map(({ id, vehicleType, isActive }) => ({ id, name: vehicleType, isActive })));
  const invalid = await harness(session, undefined, undefined, "vehicle-types", [{ id: records[0].id, name: "SEDAN" }]);
  assert.equal(invalid.response.status, 502);
});

test("category creation leaves activation to the backend and status changes require explicit confirmation", async () => {
  const session = { status: "authenticated", user: { role: "ADMIN" } };
  const id = "11111111-1111-4111-8111-111111111111";
  const created = await harness(session, { operation: "create", values: { vehicleType: "SEDAN" } }, undefined, "vehicle-types");
  assert.equal(created.response.status, 201);
  assert.equal(created.calls[0][0], "admin/vehicle-types");
  assert.equal(created.calls[0][1].method, "POST");
  assert.deepEqual(JSON.parse(created.calls[0][1].body), { vehicleType: "SEDAN" });
  for (const operation of ["activate", "deactivate"]) {
    const changed = await harness(session, { operation, id, values: {}, confirmed: true }, undefined, "vehicle-types");
    assert.equal(changed.response.status, 200);
    assert.equal(changed.calls[0][0], `admin/vehicle-types/${id}`);
    assert.equal(changed.calls[0][1].method, "PATCH");
    assert.deepEqual(JSON.parse(changed.calls[0][1].body), { isActive: operation === "activate" });
    const unconfirmed = await harness(session, { operation, id, values: {} }, undefined, "vehicle-types");
    assert.equal(unconfirmed.response.status, 400);
    assert.equal(unconfirmed.calls.length, 0);
  }
  for (const body of [
    { operation: "create", values: {} },
    { operation: "create", values: { vehicleType: "OTHER" } },
    { operation: "create", values: { vehicleType: "SUV", isActive: true } },
    { operation: "activate", id, values: { isActive: false }, confirmed: true },
    { operation: "activate", id: "../vehicles", values: {}, confirmed: true },
    { operation: "activate", id, values: {}, confirmed: true, actorUserId: id },
  ]) {
    const denied = await harness(session, body, undefined, "vehicle-types");
    assert.equal(denied.response.status, 400);
    assert.equal(denied.calls.length, 0);
  }
  const foreign = await harness(session, { operation: "activate", id, values: {}, confirmed: true }, "https://foreign.example", "vehicle-types");
  assert.equal(foreign.response.status, 403);
  assert.equal(foreign.calls.length, 0);
});

test("category management never reaches the backend for non-Admin or unverified sessions", async () => {
  const sessions = [
    ...["STAFF", "CUSTOMER", "DRIVER"].map(role => [{ status: "authenticated", user: { role } }, 403]),
    [{ status: "unauthenticated" }, 401],
    [{ status: "unavailable" }, 503],
  ];
  for (const [session, status] of sessions) {
    for (const body of [undefined, { operation: "create", values: { vehicleType: "SUV" } }]) {
      const denied = await harness(session, body, undefined, "vehicle-types");
      assert.equal(denied.response.status, status);
      assert.equal(denied.calls.length, 0);
    }
  }
});

test("only ADMIN has administrator access", () => {
  assert.equal(isAdministrator("ADMIN"), true);
  for (const role of ["STAFF", "CUSTOMER", "DRIVER", null, undefined, "admin"]) assert.equal(isAdministrator(role), false);
});

test('booking notice writes require Admin, a valid positive integer and a current version', async () => {
  const session = { status: 'authenticated', user: { role: 'ADMIN' } };
  for (const values of [{ minimumAdvanceDays: 0, expectedVersion: 1 }, { minimumAdvanceDays: -1, expectedVersion: 1 }, { minimumAdvanceDays: 1.5, expectedVersion: 1 }, { minimumAdvanceDays: '3', expectedVersion: 1 }, { minimumAdvanceDays: 3 }, { expectedVersion: 1 }]) {
    const result = await harness(session, { operation: 'update', values }, undefined, 'booking-policy');
    assert.equal(result.response.status, 400); assert.equal(result.calls.length, 0);
  }
  const valid = await harness(session, { operation: 'update', values: { minimumAdvanceDays: 3, expectedVersion: 1 } }, undefined, 'booking-policy');
  assert.equal(valid.response.status, 200);
  assert.equal(valid.calls[0][0], 'admin/booking-advance-policy');
  assert.equal(valid.calls[0][1].method, 'PATCH');
  for (const role of ['STAFF', 'CUSTOMER', 'DRIVER']) {
    const result = await harness({ status: 'authenticated', user: { role } }, { operation: 'update', values: { minimumAdvanceDays: 3, expectedVersion: 1 } }, undefined, 'booking-policy');
    assert.equal(result.response.status, 403); assert.equal(result.calls.length, 0);
  }
});
test("only known sections and relative backend paths are configured", () => {
  for (const name of ["constructor", "__proto__", "unknown", "../staff", "https://example.test"]) assert.equal(isAdminResource(name), false);
  for (const definition of Object.values(adminResources)) {
    assert.ok(!definition.listPath.includes("://"));
    for (const action of definition.actions) assert.match(action.path, /^(admin|staff)\/[a-z-]+/);
  }
});
let counter = 0;
async function harness(session, body, origin = "https://roamigo.example", resource = "staff", responseBody = [], query = "") {
  const mockUrl = url([
    "export const state = { calls: [] };",
    "export class BackendRequestError extends Error { constructor(message,status,body){super(message);this.status=status;this.body=body;} }",
    "export const getSessionState = async () => (" + JSON.stringify(session) + ");",
    "export const getAccessToken = async () => 'synthetic-token';",
    "export const backendRequest = async (...args) => { state.calls.push(args); return " + JSON.stringify(responseBody) + "; };",
    "export const NextResponse = { json: (...args) => Response.json(...args) };",
    "export const instance = " + (++counter) + ";",
  ].join("\n"));
  const policyUrl = await moduleSource('../lib/admin/payment-policy.ts', { './config': configUrl });
  const routeUrl = await moduleSource("../app/api/admin/[resource]/route.ts", {
    "next/server": mockUrl, "@/lib/api/backend": mockUrl, "@/lib/auth/session": mockUrl, "@/lib/admin/config": configUrl, "@/lib/admin/payment-policy": policyUrl, "@/lib/admin/vehicle-types": vehicleTypesUrl, "@/lib/admin/fleet": fleetUrl,
  });
  const route = await import(routeUrl);
  const mock = await import(mockUrl);
  const request = new Request("https://roamigo.example/api/admin/" + resource + query, {
    method: body ? "POST" : "GET", headers: { Origin: origin, "Content-Type": "application/json" },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const response = await route[body ? "POST" : "GET"](request, { params: Promise.resolve({ resource }) });
  return { response, calls: mock.state.calls };
}
test("non-Admin reads and mutations never reach the backend", async () => {
  for (const role of ["STAFF", "CUSTOMER", "DRIVER"]) {
    const session = { status: "authenticated", user: { role } };
    for (const body of [undefined, { operation: "create", values: {} }]) {
      const result = await harness(session, body);
      assert.equal(result.response.status, 403);
      assert.equal(result.calls.length, 0);
    }
  }
  const anonymous = await harness({ status: "unauthenticated" });
  assert.equal(anonymous.response.status, 401);
});
test("Admin proxy rejects foreign origins, unknown operations and privilege fields", async () => {
  const session = { status: "authenticated", user: { role: "ADMIN" } };
  for (const [body, origin, status] of [
    [{ operation: "create", values: {} }, "https://other.example", 403],
    [{ operation: "delete-everything", values: {} }, "https://roamigo.example", 400],
    [{ operation: "create", values: { role: "ADMIN" } }, "https://roamigo.example", 400],
    [{ operation: "edit", id: "../staff", values: {} }, "https://roamigo.example", 400],
  ]) {
    const result = await harness(session, body, origin);
    assert.equal(result.response.status, status);
    assert.equal(result.calls.length, 0);
  }
});
test("valid Admin read forwards the server token to the known endpoint", async () => {
  const result = await harness({ status: "authenticated", user: { role: "ADMIN" } });
  assert.equal(result.response.status, 200);
  assert.equal(result.calls[0][0], "admin/staff?limit=20&page=1");
  assert.equal(result.calls[0][1].headers.Authorization, "Bearer synthetic-token");
});

test("named staff picker forwards server-side eligibility and paginated search", async () => {
  const result = await harness({ status: "authenticated", user: { role: "ADMIN" } }, undefined, undefined, "staff", [], "?page=2&search=Maria%20Santos&eligibleDriver=true");
  assert.equal(result.response.status, 200);
  const target = new URL(result.calls[0][0], "https://backend.example/");
  assert.equal(target.pathname, "/admin/staff");
  assert.deepEqual(Object.fromEntries(target.searchParams), { limit: "20", page: "2", search: "Maria Santos", hasDriver: "false", employmentStatus: "ACTIVE", accountStatus: "ACTIVE" });
});

test("driver picker encodes a name as a search value without forwarding injected filters", async () => {
  const result = await harness({ status: "authenticated", user: { role: "ADMIN" } }, undefined, undefined, "drivers", [], "?search=Rafael%26role%3DADMIN");
  assert.equal(result.response.status, 200);
  const target = new URL(result.calls[0][0], "https://backend.example/");
  assert.equal(target.pathname, "/staff/drivers");
  assert.equal(target.searchParams.get("search"), "Rafael&role=ADMIN");
  assert.equal(target.searchParams.has("role"), false);
});

test("picker filters reject invalid scope, oversized searches and ineligible callers", async () => {
  for (const [resource, query] of [["packages", "?search=Maria"], ["drivers", "?eligibleDriver=true"], ["staff", "?eligibleDriver=false"], ["staff", "?search=" + "a".repeat(101)], ["staff", "?page=0"]]) {
    const result = await harness({ status: "authenticated", user: { role: "ADMIN" } }, undefined, undefined, resource, [], query);
    assert.equal(result.response.status, 400); assert.equal(result.calls.length, 0);
  }
  for (const role of ["STAFF", "CUSTOMER", "DRIVER"]) {
    const result = await harness({ status: "authenticated", user: { role } }, undefined, undefined, "staff", [], "?eligibleDriver=true");
    assert.equal(result.response.status, 403); assert.equal(result.calls.length, 0);
  }
});

test("Admin category choices include categories without vehicles and inactive categories", async () => {
  const categories = [
    { id: "11111111-1111-4111-8111-111111111111", vehicleType: "SUV", isActive: true },
    { id: "22222222-2222-4222-8222-222222222222", vehicleType: "MINIBUS", isActive: false },
  ];
  const result = await harness({ status: "authenticated", user: { role: "ADMIN" } }, undefined, undefined, "vehicle-types", categories);
  assert.equal(result.response.status, 200);
  assert.equal(result.calls[0][0], "admin/vehicle-types");
  assert.deepEqual(await result.response.json(), categories.map(row => ({ id: row.id, name: row.vehicleType, isActive: row.isActive })));
  const invalid = await harness({ status: "authenticated", user: { role: "ADMIN" } }, undefined, undefined, "vehicle-types", [{ id: "broken" }]);
  assert.equal(invalid.response.status, 502);
});

test("pricing switches require explicit confirmation and a bounded unique set of UUIDs", async () => {
  const session = { status: "authenticated", user: { role: "ADMIN" } };
  const id = "11111111-1111-4111-8111-111111111111";
  const previous = "22222222-2222-4222-8222-222222222222";
  for (const values of [{}, { expectedActiveIds: "all" }, { expectedActiveIds: ["invalid"] }, { expectedActiveIds: [previous, previous] }, { expectedActiveIds: [], role: "ADMIN" }]) {
    const result = await harness(session, { operation: "switch", id, values, confirmed: true }, undefined, "pricing");
    assert.equal(result.response.status, 400);
    assert.equal(result.calls.length, 0);
  }
  const denied = await harness(session, { operation: "switch", id, values: { expectedActiveIds: [] } }, undefined, "pricing");
  assert.equal(denied.response.status, 400);
  assert.equal(denied.calls.length, 0);
  const valid = await harness(session, { operation: "switch", id, values: { expectedActiveIds: [previous] }, confirmed: true }, undefined, "pricing");
  assert.equal(valid.response.status, 201);
  assert.equal(valid.calls[0][0], `admin/pricing-configurations/${id}/switch`);
  assert.deepEqual(JSON.parse(valid.calls[0][1].body), { expectedActiveIds: [previous] });
});

test('pricing creation allows complete category tariffs and rejects partial or invalid rate cards', async () => {
  const session = { status: 'authenticated', user: { role: 'ADMIN' } };
  const values = { vehicleTypeId: '11111111-1111-4111-8111-111111111111', baseRate: 2500, minimumFare: 2500, includedDistanceKm: 40, includedMinutes: 240, ratePerKm: 25, ratePerHour: 200, packageVehicleSurcharge: 300, minAdjustmentPct: 0, maxAdjustmentPct: 0, effectiveFrom: '2099-01-01T00:00:00Z' };
  const valid = await harness(session, { operation: 'create', values }, undefined, 'pricing');
  assert.equal(valid.response.status, 201);
  assert.equal(JSON.parse(valid.calls[0][1].body).packageVehicleSurcharge, 300);
  for (const changed of [{ includedMinutes: 1441 }, { ratePerKm: -1 }, { minimumFare: 0 }, { ratePerHour: '200' }, { ratePerHour: undefined }, { baseRate: 0.001 }]) {
    const result = await harness(session, { operation: 'create', values: { ...values, ...changed } }, undefined, 'pricing');
    assert.equal(result.response.status, 400); assert.equal(result.calls.length, 0);
  }
});


test('payment policy activation validates settings, reviewed version and confirmation', async () => {
  const session = { status: 'authenticated', user: { role: 'ADMIN' } };
  const values = { daysBefore: 3, cutoffMinute: 1020, lateBookingMode: 'REJECT', graceMinutes: 0, expectedActiveId: null };
  for (const change of [{ ...values, daysBefore: 31 }, { ...values, cutoffMinute: 1440 }, { ...values, expectedActiveId: 'invalid' }, { ...values, lateBookingMode: 'GRACE', graceMinutes: 0 }, { ...values, timezone: 'UTC' }, { ...values, automaticCancellationEnabled: true }]) {
    const denied = await harness(session, { operation: 'activate', values: change, confirmed: true }, undefined, 'payment-policy');
    assert.equal(denied.response.status, 400); assert.equal(denied.calls.length, 0);
  }
  const relative = await harness(session, { operation: 'activate', values: { ...values, cutoffMinute: null, lateBookingMode: 'REVIEW' }, confirmed: true }, undefined, 'payment-policy');
  assert.equal(relative.response.status, 201);
  assert.equal(JSON.parse(relative.calls[0][1].body).cutoffMinute, null);
  assert.equal(JSON.parse(relative.calls[0][1].body).lateBookingMode, 'REVIEW');
  for (const invalid of [{ ...values, cutoffMinute: null, daysBefore: 0 }, { ...values, cutoffMinute: null, lateBookingMode: 'REVIEW', graceMinutes: 1 }]) {
    const denied = await harness(session, { operation: 'activate', values: invalid, confirmed: true }, undefined, 'payment-policy');
    assert.equal(denied.response.status, 400);
    assert.equal(denied.calls.length, 0);
  }
  const unconfirmed = await harness(session, { operation: 'activate', values }, undefined, 'payment-policy');
  assert.equal(unconfirmed.response.status, 400);
  const valid = await harness(session, { operation: 'activate', values, confirmed: true }, undefined, 'payment-policy');
  assert.equal(valid.response.status, 201);
  assert.equal(valid.calls[0][0], 'admin/payment-policies/activate');
  assert.deepEqual(JSON.parse(valid.calls[0][1].body), { ...values, confirmed: true });
  for (const role of ['STAFF','CUSTOMER','DRIVER']) {
    const denied = await harness({ status: 'authenticated', user: { role } }, { operation: 'activate', values, confirmed: true }, undefined, 'payment-policy');
    assert.equal(denied.response.status, 403); assert.equal(denied.calls.length, 0);
  }
  const foreign = await harness(session, { operation: 'activate', values, confirmed: true }, 'https://foreign.example', 'payment-policy');
  assert.equal(foreign.response.status, 403); assert.equal(foreign.calls.length, 0);
});

test("staff filters are validated and forwarded before backend pagination", async () => {
  const session = { status: "authenticated", user: { role: "ADMIN" } };
  const result = await harness(session, undefined, undefined, "staff", [], "?page=2&search=Demo%20Staff&employmentStatus=ACTIVE&accountStatus=ACTIVE&hasDriver=false");
  assert.equal(result.response.status, 200);
  const target = new URL(result.calls[0][0], "https://backend.example/");
  assert.equal(target.pathname, "/admin/staff");
  assert.equal(target.searchParams.get("search"), "Demo Staff");
  assert.equal(target.searchParams.get("page"), "2");
  assert.equal(target.searchParams.get("limit"), "20");
  assert.equal(target.searchParams.get("employmentStatus"), "ACTIVE");
  assert.equal(target.searchParams.get("accountStatus"), "ACTIVE");
  assert.equal(target.searchParams.get("hasDriver"), "false");
  for (const query of ["?employmentStatus=ADMIN", "?accountStatus=BLOCKED", "?hasDriver=1", "?hasDriver=true&hasDriver=false", "?role=ADMIN", "?search=" + "a".repeat(101)]) {
    const denied = await harness(session, undefined, undefined, "staff", [], query);
    assert.equal(denied.response.status, 400);
    assert.equal(denied.calls.length, 0);
  }
});

test("staff detail reads require one validated ID and retain admin authorization", async () => {
  const session = { status: "authenticated", user: { role: "ADMIN" } };
  const id = "11111111-1111-4111-8111-111111111111";
  const result = await harness(session, undefined, undefined, "staff", { id }, "?id=" + id);
  assert.equal(result.response.status, 200);
  assert.equal(result.calls[0][0], "admin/staff/" + id);
  for (const query of ["?id=../staff", "?id=" + id + "&page=1", "?id=" + id + "&id=" + id]) {
    const denied = await harness(session, undefined, undefined, "staff", [], query);
    assert.equal(denied.response.status, 400);
    assert.equal(denied.calls.length, 0);
  }
  const denied = await harness({ status: "authenticated", user: { role: "STAFF" } }, undefined, undefined, "staff", {}, "?id=" + id);
  assert.equal(denied.response.status, 403);
  assert.equal(denied.calls.length, 0);
});


test("fleet filters and record reads are forwarded through the admin guard", async () => {
  const admin = { status: "authenticated", user: { role: "ADMIN" } };
  const id = "11111111-1111-4111-8111-111111111111";
  for (const resource of ["vehicles", "drivers"]) {
    const result = await harness(admin, undefined, undefined, resource, [], "?page=2&search=Demo&status=AVAILABLE");
    assert.equal(result.response.status, 200);
    assert.equal(result.calls[0][0], `staff/${resource}?limit=20&page=2&search=Demo&status=AVAILABLE`);
    const detail = await harness(admin, undefined, undefined, resource, { id }, "?id=" + id);
    assert.equal(detail.response.status, 200);
    assert.equal(detail.calls[0][0], `staff/${resource}/${id}`);
    const denied = await harness({ status: "authenticated", user: { role: "STAFF" } }, undefined, undefined, resource, [], "?id=" + id);
    assert.equal(denied.response.status, 403);
    assert.equal(denied.calls.length, 0);
  }
});

test("fleet filters reject unsupported keys, duplicates and invalid identifiers", async () => {
  const admin = { status: "authenticated", user: { role: "ADMIN" } };
  for (const [resource, query] of [["drivers", "?vehicleTypeId=11111111-1111-4111-8111-111111111111"], ["drivers", "?status=MAINTENANCE"], ["vehicles", "?vehicleTypeId=invalid"], ["vehicles", "?status=AVAILABLE&status=INACTIVE"], ["vehicles", "?includeDeleted=true"], ["drivers", "?id=invalid"], ["drivers", "?id=11111111-1111-4111-8111-111111111111&page=1"]]) {
    const result = await harness(admin, undefined, undefined, resource, [], query);
    assert.equal(result.response.status, 400);
    assert.equal(result.calls.length, 0);
  }
  const category = await harness(admin, undefined, undefined, "vehicles", [], "?vehicleTypeId=11111111-1111-4111-8111-111111111111");
  assert.equal(category.response.status, 200);
  assert.equal(category.calls[0][0], "staff/vehicles?limit=20&page=1&vehicleTypeId=11111111-1111-4111-8111-111111111111");
});
