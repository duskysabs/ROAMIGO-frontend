import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import ts from "typescript";
const input = await readFile(new URL("../lib/admin/photo-storage.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(input.replace('import "server-only";', ""), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } });
const storage = await import("data:text/javascript;base64," + Buffer.from(outputText).toString("base64"));
const key = "staff/11111111-1111-4111-8111-111111111111.webp";

test("private photo reads use unique cache keys and never expose tokens in URLs", async t => {
  const previous = { fetch: globalThis.fetch, url: process.env.SUPABASE_URL, key: process.env.SUPABASE_PUBLISHABLE_KEY };
  t.after(() => { globalThis.fetch = previous.fetch; if (previous.url === undefined) delete process.env.SUPABASE_URL; else process.env.SUPABASE_URL = previous.url; if (previous.key === undefined) delete process.env.SUPABASE_PUBLISHABLE_KEY; else process.env.SUPABASE_PUBLISHABLE_KEY = previous.key; });
  process.env.SUPABASE_URL = "https://storage.example";
  process.env.SUPABASE_PUBLISHABLE_KEY = "synthetic-publishable-key";
  const requests = [];
  globalThis.fetch = async (url, init) => { requests.push({ url: String(url), init }); return new Response(new Uint8Array([1]), { headers: { "Content-Type": "image/webp" } }); };
  await storage.downloadPhoto(key, "synthetic-token");
  await storage.downloadPhoto(key, "synthetic-token");
  assert.notEqual(requests[0].url, requests[1].url);
  for (const request of requests) {
    const url = new URL(request.url);
    assert.equal(url.pathname, "/storage/v1/object/authenticated/record-photos/" + key);
    assert.ok(url.searchParams.get("v"));
    assert.ok(!request.url.includes("synthetic-token"));
    assert.equal(request.init.headers.get("Authorization"), "Bearer synthetic-token");
    assert.equal(request.init.cache, "no-store");
  }
  globalThis.fetch = async () => Response.json({ message: "Object not found" }, { status: 400 });
  assert.equal(await storage.downloadPhoto(key, "synthetic-token"), null);
  globalThis.fetch = async () => Response.json({ message: "Access denied" }, { status: 403 });
  await assert.rejects(storage.downloadPhoto(key, "synthetic-token"));
  await assert.rejects(storage.downloadPhoto("../private", "synthetic-token"));
});
