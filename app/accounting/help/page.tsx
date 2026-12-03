import { requireStaff } from "@/lib/auth/require-staff";
import { PageHeading, Panel } from "@/components/staff/StaffUI";
export default async function Page() {
  await requireStaff("accounting");
  return <><PageHeading title="Help & User Guide" description="Financial evidence and outstanding bookings in Operations."/><div className="staff-help">
    <Panel title="Review payment evidence"><p>Payments lists recorded payment statuses across online and manual channels. Use Pending manual review to record, approve or reject receipt evidence. Verify the exact full PHP amount against external records before approval.</p></Panel>
    <Panel title="Balances and deadlines"><p>Customer balances are shown per booking awaiting payment. Verified payments reduce the balance; pending receipts do not. Deadline indicators identify overdue and due-soon bookings. Recording a receipt does not automatically prove payment.</p></Panel>
    <Panel title="Allocation and recovery"><p>This queue is for paid bookings needing resources or recovery. Inspect the booking and resource readiness before retrying allocation. It is not the full list of dispatched trips.</p></Panel>
    <Panel title="Refunds and reports"><p>Refunds displays recorded method, status and reference evidence. The screen does not send refunds or simulate status changes. Reports contains monthly booking statistics, collections and processed refunds. CSV exports use the displayed live report data; collections are not accounting revenue.</p></Panel>
  </div></>;
}
