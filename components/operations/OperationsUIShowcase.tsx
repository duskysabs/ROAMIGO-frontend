"use client";
import { useState } from "react";
import Button from "@/components/ui/button";
import { Badge, Modal, Stats } from "@/components/staff/StaffUI";
import { NotificationInbox, WorkspaceCards } from "@/components/staff/WorkspaceRecords";
import './workspace.css';
import "@/app/staff/staff.css";
import "@/app/staff/polish.css";
export default function OperationsUIShowcase() {
  const [state,setState] = useState("ready");
  const [dialog, setDialog] = useState<'default' | 'wide' | null>(null);
  const [nested, setNested] = useState(false);
  const [busy, setBusy] = useState(false);
  const [read, setRead] = useState(false);
  return <div className="staff-portal operations-portal operations-ui-showcase"><div className="operations-workspace">
    <div className="flex flex-wrap gap-2">{["ready","loading","unavailable"].map(value => <Button key={value} size="sm" variant={state === value ? "primary" : "outline"} aria-pressed={state === value} onClick={() => setState(value)}>{value}</Button>)}</div>
    <Stats loading={state === "loading"} unavailable={state === "unavailable"} items={[{ label: "Example count", value: 12, note: "Showcase example only" }, { label: "Example empty count", value: 0, note: "A real zero differs from loading" }]} />
    <div className="flex flex-wrap gap-3" aria-label="Operational status examples">{["Dispatched","Paid","Awaiting Payment","Cancelled","Due within 3 days","Overdue","Unknown"].map(status => <Badge key={status} status={status} />)}</div>
    <h3>Directory card example</h3><WorkspaceCards resource="fleet" data={{ page: 1, total: 1, columns: ['Vehicle','Plate Number','Category','Passengers','Recorded Status','Designated Driver'], rows: [{ id: '00000000-0000-4000-8000-000000000001', cells: ['Example van','DEMO 100','Van','10','AVAILABLE','Example driver'] }] }} onOpen={() => setDialog('default')} />
    <h3>Inbox example</h3><NotificationInbox data={{ page: 1, total: null, columns: ['Category','Notification','Message','Received (Manila)','Status'], rows: [{ id: 'showcase-notification', cells: ['BOOKING','Example booking update','Illustrative inbox message. No operational change is made.','Dec 10, 2026, 8:00 AM',read ? 'Read' : 'Unread'], unread: !read }] }} saving={null} onRead={() => setRead(true)} />
    <div className="operations-action-buttons"><Button onClick={() => setDialog('default')}>Open operational dialog</Button><Button variant="outline" onClick={() => setDialog('wide')}>Open wide operational dialog</Button></div>
    {dialog && <Modal title="Operational dialog example" wide={dialog === 'wide'} busy={busy} onClose={() => setDialog(null)} footer={<><Button disabled={busy} onClick={() => { setBusy(true); setTimeout(() => { setBusy(false); setDialog(null); }, 800); }}>{busy ? 'Saving example…' : 'Save operational example'}</Button><Button variant="outline" disabled={busy} onClick={() => setDialog(null)}>Cancel</Button></>}><p>Illustrative data only. The shared dialog keeps actions visible, contains keyboard focus and restores focus on close.</p><Button variant="outline" onClick={() => setNested(true)}>Open nested confirmation example</Button>{nested && <Modal title="Nested confirmation example" onClose={() => setNested(false)}><p>Press Escape to close this confirmation while keeping the operational details open.</p><Button onClick={() => setNested(false)}>Return to operational details</Button></Modal>}{Array.from({ length: 10 }, (_, index) => <label key={index}>Example operational field {index + 1}<input /></label>)}</Modal>}
  </div></div>;
}
