import { backendRequest } from "@/lib/api/backend";
import { parseAdvancePolicy } from "@/lib/bookings/advance-policy";

export async function GET() {
  const headers = { "Cache-Control": "no-store" };
  try {
    const policy = parseAdvancePolicy(await backendRequest("booking-options/advance-policy"));
    if (!policy) throw new Error("Invalid booking notice policy");
    return Response.json(policy, { headers });
  } catch {
    return Response.json({ code: "BOOKING_ADVANCE_POLICY_UNAVAILABLE", message: "Booking notice settings are unavailable. Please try again." }, { status: 503, headers });
  }
}
