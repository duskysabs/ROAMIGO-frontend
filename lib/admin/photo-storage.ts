import "server-only";
import { randomUUID } from "node:crypto";

const bucket = "record-photos";
function configuration() {
  const url = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_PUBLISHABLE_KEY?.trim();
  if (!url || !key) throw new Error("Photo storage is not configured.");
  const base = new URL(url);
  if (base.protocol !== "https:" && !(base.protocol === "http:" && ["localhost", "127.0.0.1"].includes(base.hostname))) throw new Error("Invalid storage URL.");
  return { base, key };
}
async function request(path: string, token: string, init: RequestInit = {}) {
  const { base, key } = configuration();
  const headers = new Headers(init.headers);
  headers.set("apikey", key);
  headers.set("Authorization", "Bearer " + token);
  return fetch(new URL("/storage/v1/" + path, base), {
    ...init, headers,
    cache: "no-store", redirect: "error", signal: AbortSignal.timeout(20000),
  });
}
function objectPath(key: string) {
  if (!/^(staff|vehicles)\/[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.webp$/.test(key)) throw new Error("Invalid photo key.");
  return bucket + "/" + key.split("/").map(encodeURIComponent).join("/");
}
export async function downloadPhoto(key: string, token: string): Promise<Response | null> {
  const response = await request("object/authenticated/" + objectPath(key) + "?v=" + randomUUID(), token);
  if (!response.ok) {
    const body: unknown = await response.json().catch(() => null);
    if ((response.status === 400 || response.status === 404) && body && typeof body === "object" && "message" in body && body.message === "Object not found") return null;
    throw new Error("Photo download failed.");
  }
  if (!response.headers.get("content-type")?.toLowerCase().startsWith("image/webp")) throw new Error("Invalid stored photo.");
  return response;
}
export async function uploadPhoto(key: string, token: string, image: Uint8Array): Promise<void> {
  const response = await request("object/" + objectPath(key), token, { method: "POST", headers: { "Content-Type": "image/webp", "x-upsert": "true", "Cache-Control": "max-age=0" }, body: new Blob([new Uint8Array(image)], { type: "image/webp" }) });
  if (!response.ok) throw new Error("Photo upload failed.");
  await response.arrayBuffer();
}
export async function removePhoto(key: string, token: string): Promise<void> {
  objectPath(key);
  const response = await request("object/" + bucket, token, { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ prefixes: [key] }) });
  if (!response.ok) throw new Error("Photo removal failed.");
  await response.arrayBuffer();
}
