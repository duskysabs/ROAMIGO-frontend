import { requireStaff } from "@/lib/auth/require-staff";
import CustomersView from "@/components/staff/CustomersView";
export default async function StaffCustomers() {
  await requireStaff("booking");
 return <CustomersView />; }
