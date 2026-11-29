import { requireStaff } from "@/lib/auth/require-staff";
import { getTourPackages, getVehicleTypes } from "@/lib/tour-packages/server";
import FaceToFaceBooking from "@/components/staff/FaceToFaceBooking";
import { Alert, Button } from "@/components/ui";
import "./booking.css";

export default async function NewStaffBookingPage() {
  await requireStaff("booking");
  let options: { vehicleTypes: Awaited<ReturnType<typeof getVehicleTypes>>; packages: Awaited<ReturnType<typeof getTourPackages>> } | null = null;
  try {
    const [vehicleTypes, packages] = await Promise.all([getVehicleTypes(), getTourPackages()]);
    options = { vehicleTypes, packages };
  } catch {
    options = null;
  }
  return options
    ? <FaceToFaceBooking vehicleTypes={options.vehicleTypes} packages={options.packages} />
    : <Alert variant="warning">Booking options are unavailable. <Button href="/staff/bookings/new" variant="outline">Try again</Button></Alert>;
}
