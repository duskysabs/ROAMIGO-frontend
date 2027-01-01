import { backendRequest, BackendRequestError } from "@/lib/api/backend";
import { clearAccessToken, getAccessToken, getSessionState } from "@/lib/auth/session";
import { parseAdvancePolicy } from "./advance-policy";

const fields = {
  "bookings/quote": ["bookingType", "tourPackageId", "vehicleTypeId", "startDatetime", "endDatetime", "passengerCount", "notes", "routePlaceIds", "routeStopMinutes", "stops"],
  bookings: ["quoteId", "idempotencyKey", "requestReviewIfUnavailable"],
};

function json(body: unknown, status: number) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

export async function postCustomerBooking(request: Request, path: keyof typeof fields) {
  if (request.headers.get("origin") !== new URL(process.env.APP_ORIGIN || request.url).origin) {
    return json({ message: "The request origin is not allowed." }, 403);
  }
  try {
    const session = await getSessionState();
    if (session.status === "unavailable") return json({ message: "Unable to verify your account." }, 503);
    if (session.status === "unauthenticated") return json({ message: "Please log in to continue." }, 401);
    if (session.user.role !== "CUSTOMER") return json({ message: "Customer access is required." }, 403);

    const body: unknown = await request.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).some(key => !fields[path].includes(key))) {
      return json({ message: "Invalid booking details." }, 400);
    }

    const token = await getAccessToken();
    if (!token) return json({ message: "Please log in to continue." }, 401);
    const result = await backendRequest(path, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return json(result, 201);
  } catch (error) {
    if (error instanceof BackendRequestError && error.body && typeof error.body === "object") {
      const result = error.body as Record<string, unknown>;
      const policy = parseAdvancePolicy(result.policy);
      if (error.status === 400 && result.code === "BOOKING_ADVANCE_NOTICE_REQUIRED" && policy) {
        return json({ code: result.code, message: result.message, policy }, 400);
      }
      if (error.status === 503 && result.code === "BOOKING_ADVANCE_POLICY_UNAVAILABLE") {
        return json({ code: result.code, message: "Booking notice settings are unavailable. Please try again." }, 503);
      }
    }
    if (!(error instanceof BackendRequestError) || error.status >= 500) {
      return json({ message: "The booking service is temporarily unavailable." }, 503);
    }
    if (error.status === 401) await clearAccessToken();
    const detail = error.body && typeof error.body === "object" && "message" in error.body ? error.body.message : null;
    const message = Array.isArray(detail) ? detail.filter(item => typeof item === "string").join(" ") : detail;
    return json({ message: typeof message === "string" && message ? message : "Unable to complete the booking request." }, error.status);
  }
}
