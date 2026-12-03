"use client";
import { useState } from "react";
import Button from "@/components/ui/button";
import { Badge, Stats } from "@/components/staff/StaffUI";
import "@/app/staff/staff.css";
import "@/app/staff/polish.css";
export default function OperationsUIShowcase() {
  const [state,setState] = useState("ready");
  return <div className="staff-portal operations-portal operations-ui-showcase space-y-5">
    <div className="flex flex-wrap gap-2">{["ready","loading","unavailable"].map(value => <Button key={value} size="sm" variant={state === value ? "primary" : "outline"} aria-pressed={state === value} onClick={() => setState(value)}>{value}</Button>)}</div>
    <Stats loading={state === "loading"} unavailable={state === "unavailable"} items={[{ label: "Example count", value: 12, note: "Showcase example only" }, { label: "Example empty count", value: 0, note: "A real zero differs from loading" }]} />
    <div className="flex flex-wrap gap-3" aria-label="Operational status examples">{["Dispatched","Paid","Awaiting Payment","Cancelled","Due within 3 days","Overdue","Unknown"].map(status => <Badge key={status} status={status} />)}</div>
  </div>;
}
