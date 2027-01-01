import { NextResponse } from "next/server";
import { downloadPhoto, uploadPhoto, removePhoto } from "@/lib/admin/photo-storage";
import sharp from "sharp";
import { backendRequest, BackendRequestError } from "@/lib/api/backend";
import { getAccessToken, getSessionState } from "@/lib/auth/session";
import { isRecord } from "@/lib/admin/config";
import { MAX_PHOTO_BYTES, PHOTO_TYPES } from "@/lib/admin/record-photos";

export const runtime = "nodejs";
type Context = { params: Promise<{ resource: string; id: string }> };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers });
class PhotoError extends Error { constructor(message: string, readonly status: number) { super(message); } }
async function target(context: Context) {
  const session = await getSessionState();
  if (session.status !== "authenticated") throw new PhotoError("Please sign in again.", session.status === "unavailable" ? 503 : 401);
  if (session.user.role !== "ADMIN") throw new PhotoError("Administrator access is required.", 403);
  const token = await getAccessToken();
  if (!token) throw new PhotoError("Please sign in again.", 401);
  const { resource, id } = await context.params;
  if (!["staff", "drivers", "vehicles"].includes(resource) || !uuid.test(id)) throw new PhotoError("Invalid photo record.", 400);
  const record = await backendRequest<unknown>((resource === "staff" ? "admin/staff/" : "staff/" + resource + "/") + id, { headers: { Authorization: "Bearer " + token } });
  if (!isRecord(record) || record.id !== id) throw new PhotoError("The record could not be verified.", 502);
  const ownerId = resource === "drivers" ? record.staffId : id;
  if (typeof ownerId !== "string" || !uuid.test(ownerId)) throw new PhotoError("The photo owner could not be verified.", 502);
  return { key: (resource === "vehicles" ? "vehicles/" : "staff/") + ownerId.toLowerCase() + ".webp", token, vehicle: resource === "vehicles" };
}
function origin(request: Request) {
  if (request.headers.get("origin") !== new URL(process.env.APP_ORIGIN || request.url).origin) throw new PhotoError("The request origin is not allowed.", 403);
}
function failure(error: unknown) {
  if (error instanceof PhotoError) return json({ message: error.message }, error.status);
  if (error instanceof BackendRequestError && [400, 401, 403, 404].includes(error.status)) return json({ message: "This record is unavailable or access was denied." }, error.status);
  return json({ message: "The photo service is unavailable. Reopen the record to check the saved photo before retrying." }, 503);
}
export async function GET(_request: Request, context: Context) {
  try {
    const { key, token } = await target(context);
    const photo = await downloadPhoto(key, token);
    return photo ? new Response(photo.body, { headers: { ...headers, "Content-Type": "image/webp", "Content-Security-Policy": "default-src 'none'; sandbox" } }) : new Response(null, { status: 404, headers });
  } catch (error) { return failure(error); }
}
async function readImage(request: Request): Promise<Buffer> {
  if (!(PHOTO_TYPES as readonly string[]).includes(request.headers.get("content-type")?.split(";")[0] ?? "")) throw new PhotoError("Choose a JPEG, PNG or WebP image.", 415);
  if (Number(request.headers.get("content-length")) > MAX_PHOTO_BYTES) throw new PhotoError("Photos must be 5 MB or smaller.", 413);
  const reader = request.body?.getReader();
  if (!reader) throw new PhotoError("Choose a photo to upload.", 400);
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const result = await reader.read();
      if (result.done) break;
      size += result.value.byteLength;
      if (size > MAX_PHOTO_BYTES) { await reader.cancel(); throw new PhotoError("Photos must be 5 MB or smaller.", 413); }
      chunks.push(result.value);
    }
  } finally { reader.releaseLock(); }
  if (!size) throw new PhotoError("The photo is empty.", 400);
  const buffer = Buffer.concat(chunks);
  const jpeg = buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const png = buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  const webp = buffer.length >= 12 && buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP";
  if (!jpeg && !png && !webp) throw new PhotoError("The file is not a JPEG, PNG or WebP image.", 422);
  return buffer;
}
export async function PUT(request: Request, context: Context) {
  try {
    origin(request);
    const destination = await target(context);
    const input = await readImage(request);
    let output: Buffer;
    try {
      const options = { limitInputPixels: 16000000, failOn: "warning" as const };
      const metadata = await sharp(input, options).metadata();
      if (!["jpeg", "png", "webp"].includes(metadata.format ?? "") || (metadata.pages ?? 1) !== 1) throw new Error("Unsupported image");
      output = await sharp(input, options).autoOrient().resize({ width: destination.vehicle ? 1600 : 512, height: destination.vehicle ? 1200 : 512, fit: "inside", withoutEnlargement: true }).webp({ quality: 85 }).toBuffer();
    } catch { throw new PhotoError("Use a valid, still JPEG, PNG or WebP photo with at most 16 million pixels.", 422); }
    await uploadPhoto(destination.key, destination.token, output);
    return json({ saved: true });
  } catch (error) { return failure(error); }
}
export async function DELETE(request: Request, context: Context) {
  try {
    origin(request);
    const { key, token } = await target(context);
    await removePhoto(key, token);
    return json({ removed: true });
  } catch (error) { return failure(error); }
}
