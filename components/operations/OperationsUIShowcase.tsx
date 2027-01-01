"use client";
import WorkspaceSkeleton, { type WorkspaceSkeletonVariant } from "@/components/staff/WorkspaceSkeleton";
import { useState } from "react";
import Button from "@/components/ui/button";
import { Badge, Modal, Panel, Stats } from "@/components/staff/StaffUI";
import "@/app/staff/staff.css";
import "@/app/staff/polish.css";
export default function OperationsUIShowcase() {
  const [skeleton, setSkeleton] = useState<WorkspaceSkeletonVariant>("dashboard");
  const [state,setState] = useState("ready");
  const [dialog,setDialog] = useState<"center" | "side" | "wide" | null>(null);
  return <div className="staff-portal operations-portal operations-ui-showcase space-y-5">
    <div className="flex flex-wrap gap-2">{["ready","loading","unavailable"].map(value => <Button key={value} size="sm" variant={state === value ? "primary" : "outline"} aria-pressed={state === value} onClick={() => setState(value)}>{value}</Button>)}</div>
    <Stats loading={state === "loading"} unavailable={state === "unavailable"} items={[{ label: "Example count", value: 12, note: "Showcase example only" }, { label: "Example empty count", value: 0, note: "A real zero differs from loading" }]} />
    <div className="flex flex-wrap gap-3" aria-label="Operational status examples">{["Dispatched","Paid","Awaiting Payment","Cancelled","Due within 3 days","Overdue","Active","Suspended","Inactive","Unknown"].map(status => <Badge key={status} status={status} />)}</div>
    <div className="flex flex-wrap gap-3" aria-label="Dialog examples">
      <Button variant="outline" onClick={() => setDialog("side")}>Open record drawer</Button>
      <Button variant="outline" onClick={() => setDialog("wide")}>Open booking drawer</Button>
      <Button variant="outline" onClick={() => setDialog("center")}>Open confirmation dialog</Button>
    </div>
    <section aria-labelledby="workspace-skeleton-showcase" className="space-y-4">
      <h3 id="workspace-skeleton-showcase" className="text-lg font-semibold">Workspace Loading Layouts</h3>
      <label htmlFor="skeleton-layout" className="sr-only">Skeleton layout</label><select id="skeleton-layout" value={skeleton} onChange={event => setSkeleton(event.target.value as WorkspaceSkeletonVariant)}>{["dashboard", "table", "cards", "form", "detail", "policy", "calendar", "report", "lines"].map(value => <option key={value} value={value}>{value}</option>)}</select>
      <WorkspaceSkeleton variant={skeleton} heading label="Loading showcase example" />
    </section>
    {dialog && <Modal title={dialog === "center" ? "Confirm example action" : dialog === "wide" ? "Booking details example" : "Record details example"} placement={dialog === "center" ? "center" : "side"} wide={dialog === "wide"} onClose={() => setDialog(null)}>
      {dialog === "center" ? <div className="space-y-4"><p>Short confirmations stay centered.</p><Button onClick={() => setDialog(null)}>Close example</Button></div> : <div className="space-y-5"><p>Record views open from the right. The header stays visible while the content scrolls. On mobile, the drawer fills the screen.</p>{Array.from({ length: 8 }, (_, index) => <Panel key={index} title={`Example section ${index + 1}`}><p className="staff-form-pad">Synthetic record content for checking scrolling, keyboard focus and narrow layouts.</p></Panel>)}<Button variant="outline" onClick={() => setDialog(null)}>Close example</Button></div>}
    </Modal>}
  </div>;
}
