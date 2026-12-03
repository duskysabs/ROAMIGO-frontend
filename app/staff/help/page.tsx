import { requireStaff } from "@/lib/auth/require-staff";
import Link from "next/link";
import { PageHeading, Panel } from "@/components/staff/StaffUI";
export default async function StaffHelp() {
  await requireStaff("booking");
  return <><PageHeading title="Help & User Guide" description="Bookings, payments and Driver activity in the Operations workspace."/><div className="staff-help">
    <Panel title="Find a booking"><p>Open <Link href="/staff/bookings">Bookings</Link> for all recorded bookings. Use Calendar for the Manila monthly schedule, or Outsourced reviews for requests needing an external transport offer. Open a record for its details.</p></Panel>
    <Panel title="Review an outsourced offer"><p>The assigned handler records external vehicle and Driver details and customer terms. The Customer must accept the displayed offer version before that booking can continue. Review actions remain separate from payment approval.</p></Panel>
    <Panel title="Create a booking"><p>Choose Create face-to-face booking. Select a recorded customer and enter the route, category, passengers and schedule. The server validates the quote and booking.</p></Panel>
    <Panel title="Follow Driver activity"><p>Open booking details to inspect dispatch, Driver stage notes, trip completion and turnaround checks. Drivers complete their own checks and confirm readiness. Missing checks, unresolved issues and active maintenance prevent resource release.</p></Panel>
    <Panel title="View reports and balances"><p>Reports contains monthly booking statistics and collections/refunds with CSV export. Payments contains all payment records, manual receipt review, history and balances/deadlines. Pending evidence is not verified cash received.</p></Panel>
  </div></>;
}
