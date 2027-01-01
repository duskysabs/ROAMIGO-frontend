import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import ts from "typescript";
import sharp from "sharp";
const require = createRequire(import.meta.url);
const dataUrl = source => "data:text/javascript;base64," + Buffer.from(source).toString("base64");
async function source(path, imports = {}) {
  const input = await readFile(new URL(path, import.meta.url), "utf8");
  const output = ts.transpileModule(input, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
  return dataUrl(output.replace(/from (["'])([^"']+)\1/g, (match, quote, name) => imports[name] ? "from " + JSON.stringify(imports[name]) : match));
}
const config = await source("../lib/admin/config.ts");
const helpers = await source("../lib/admin/record-photos.ts");
const staffId = "11111111-1111-4111-8111-111111111111";
const driverId = "22222222-2222-4222-8222-222222222222";
const vehicleId = "33333333-3333-4333-8333-333333333333";
let serial = 0;
async function harness(role = "ADMIN", status = "authenticated") {
  const mock = dataUrl(`
    export const serial = ${++serial};
    export const calls = [], files = new Map();
    export const NextResponse = { json: (body, init) => Response.json(body, init) };
    export class BackendRequestError extends Error { constructor(message, status) { super(message); this.status = status; } }
    export const getSessionState = async () => ({ status: ${JSON.stringify(status)}, user: { role: ${JSON.stringify(role)} } });
    export const getAccessToken = async () => "synthetic-token";
    export async function backendRequest(path) { calls.push(path); const id = path.split("/").at(-1); return { id, staffId: ${JSON.stringify(staffId)} }; }
    export const uploadPhoto = async (key, token, bytes) => { if (token !== "synthetic-token") throw Error("Missing token"); files.set(key, bytes); };
    export const downloadPhoto = async (key, token) => { if (token !== "synthetic-token") throw Error("Missing token"); return files.has(key) ? new Response(new Uint8Array(files.get(key)), { headers: { "Content-Type": "image/webp" } }) : null; };
    export const removePhoto = async (key, token) => { if (token !== "synthetic-token") throw Error("Missing token"); files.delete(key); };
  `);
  const route = await import(await source("../app/api/admin/photos/[resource]/[id]/route.ts", {
    "next/server": mock, "@/lib/admin/photo-storage": mock, "@/lib/api/backend": mock, "@/lib/auth/session": mock,
    "@/lib/admin/config": config, "@/lib/admin/record-photos": helpers, sharp: pathToFileURL(require.resolve("sharp")).href,
  }));
  return { route, mock: await import(mock) };
}
const context = (resource = "staff", id = staffId) => ({ params: Promise.resolve({ resource, id }) });
function request(method = "GET", body, type = "image/png", origin = "https://roamigo.example") {
  return new Request("https://roamigo.example/api/admin/photos/staff/" + staffId, { method, headers: { Origin: origin, "Content-Type": type }, ...(body ? { body } : {}) });
}

test("photo access rejects non-admin and unavailable sessions before looking up records", async () => {
  for (const [role, status, expected] of [["STAFF", "authenticated", 403], ["ADMIN", "unauthenticated", 401], ["ADMIN", "unavailable", 503]]) {
    const { route, mock } = await harness(role, status);
    for (const method of ["GET", "PUT", "DELETE"]) assert.equal((await route[method](request(method), context())).status, expected);
    assert.equal(mock.calls.length, 0);
    assert.equal(mock.files.size, 0);
  }
});

test("photo writes reject wrong origins, invalid IDs and unsupported uploads", async () => {
  const { route, mock } = await harness();
  assert.equal((await route.PUT(request("PUT", "text", "image/png", "https://untrusted.example"), context())).status, 403);
  assert.equal((await route.GET(request(), context("staff", "../../secret"))).status, 400);
  assert.equal((await route.PUT(request("PUT", "text", "image/svg+xml"), context())).status, 415);
  assert.equal((await route.PUT(request("PUT", "invalid image"), context())).status, 422);
  assert.equal((await route.PUT(request("PUT", new Uint8Array(5 * 1024 * 1024 + 1)), context())).status, 413);
  assert.equal(mock.files.size, 0);
});

test("driver and staff portraits share private storage and normalization removes metadata", async () => {
  const { route, mock } = await harness();
  const image = await sharp({ create: { width: 8, height: 8, channels: 3, background: "#cccccc" } }).withMetadata().png().toBuffer();
  assert.equal((await route.PUT(request("PUT", image), context("drivers", driverId))).status, 200);
  assert.equal(mock.files.size, 1);
  const response = await route.GET(request(), context("staff", staffId));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Content-Type"), "image/webp");
  assert.match(response.headers.get("Cache-Control"), /private.*no-store/);
  const metadata = await sharp(Buffer.from(await response.arrayBuffer())).metadata();
  assert.equal(metadata.format, "webp");
  assert.equal(metadata.exif, undefined);
  assert.equal((await route.GET(request(), context("vehicles", vehicleId))).status, 404);
  assert.equal((await route.DELETE(request("DELETE"), context("staff", staffId))).status, 200);
  assert.equal((await route.GET(request(), context("drivers", driverId))).status, 404);
});
