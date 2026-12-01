import { postCustomerBooking } from "@/lib/bookings/customer-command";

export function POST(request: Request) {
  return postCustomerBooking(request, "bookings/quote");
}
