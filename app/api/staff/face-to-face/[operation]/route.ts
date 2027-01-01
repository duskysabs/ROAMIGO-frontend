import { NextResponse } from "next/server";
import { backendRequest, BackendRequestError } from "@/lib/api/backend";
import { getAccessToken, getSessionState } from "@/lib/auth/session";
import { isStaffRole } from "@/lib/auth/roles";
import { isRecord } from "@/lib/admin/config";

const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
async function headers() {
  const session = await getSessionState();
  if (session.status === "unavailable") throw new BackendRequestError("Unable to verify operator access.", 503, null);
  if (session.status !== "authenticated") throw new BackendRequestError("Please log in.", 401, null);
  if (!isStaffRole(session.user.role)) throw new BackendRequestError("Staff access is required.", 403, null);
  const token = await getAccessToken();
  if (!token) throw new BackendRequestError("Please log in.", 401, null);
  return { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
}
function failure(error: unknown) {
  const status = error instanceof BackendRequestError && [400,401,403,404,409,422,429].includes(error.status) ? error.status : 503;
  const body = error instanceof BackendRequestError && isRecord(error.body) ? error.body : null;
  return json({ message: status >= 500 ? "The booking service is unavailable. Check the result before retrying a submission." : typeof body?.message === "string" ? body.message : error instanceof Error ? error.message : "Unable to complete the request." },status);
}
export async function GET(request: Request, { params }: { params: Promise<{ operation: string }> }) {
  try {
    const credentials = await headers();
    if ((await params).operation !== "customers") return json({ message: "Unknown operation." },404);
    const url = new URL(request.url); const query = (url.searchParams.get("q") ?? "").trim();
    if (query.length < 3 || query.length > 80 || Array.from(url.searchParams.keys()).some(key => key !== "q")) return json({ message: "Search with 3 to 80 characters." },400);
    return json(await backendRequest(`staff/bookings/face-to-face/customers?q=${encodeURIComponent(query)}`, { headers: credentials, signal: AbortSignal.timeout(25000) }));
  } catch(error) { return failure(error); }
}
export async function POST(request: Request, { params }: { params: Promise<{ operation: string }> }) {
  try {
    if (request.headers.get("origin") !== new URL(process.env.APP_ORIGIN || request.url).origin) return json({ message: "The request origin is not allowed." },403);
    const credentials = await headers(); const operation = (await params).operation;
    if (operation !== "quote" && operation !== "submit") return json({ message: "Unknown operation." },404);
    let body: unknown; try { body = await request.json(); } catch { return json({ message: "Invalid request body." },400); }
    const allowed = operation === "quote" ? ["customerUserId","reason","vehicleTypeId","bookingType","tourPackageId","startDatetime","endDatetime","passengerCount","notes","routePlaceIds","routeStopMinutes","stops"] : ["quoteId","idempotencyKey","requestReviewIfUnavailable"];
    if (!isRecord(body) || Object.keys(body).some(key => !allowed.includes(key))) return json({ message: "Unexpected booking field." },400);
    return json(await backendRequest(`staff/bookings/face-to-face${operation === "quote" ? "/quote" : ""}`, { method: "POST", headers: credentials, body: JSON.stringify(body), signal: AbortSignal.timeout(25000) }),201);
  } catch(error) { return failure(error); }
}
