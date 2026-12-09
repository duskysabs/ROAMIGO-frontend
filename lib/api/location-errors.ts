import { NextResponse } from "next/server";
import { BackendRequestError } from "./backend";

export function locationError(error: unknown) {
  const body = error instanceof BackendRequestError && error.body && typeof error.body === "object" ? error.body as Record<string, unknown> : null;
  const status = body?.code === "GEOAPIFY_RATE_LIMITED" ? 429 : error instanceof BackendRequestError ? error.status : 503;
  const message = body?.code === "LOCATION_OUTSIDE_CEBU" ? "Choose pickup, stops and drop-off within Cebu, Philippines."
    : status === 429 ? "Too many location searches. Wait a minute and try again."
    : status === 400 ? "The selected locations could not be resolved. Check them and try again."
    : "Location and routing services are unavailable. Please try again shortly.";
  return NextResponse.json({ message, ...(body?.code === "LOCATION_OUTSIDE_CEBU" ? { code: body.code } : {}), ...(status === 429 ? { retryAfterSeconds: 60 } : {}) }, { status, headers: { "Cache-Control": "no-store", ...(status === 429 ? { "Retry-After": "60" } : {}) } });
}
