"use client";

import { useEffect, useState } from "react";
import { Alert, Button, EmptyState, Input } from "@/components/ui";
import { Badge, Modal, PageHeading, Panel } from "@/components/staff/StaffUI";
import StaffIcon from "@/components/staff/StaffIcon";
import WorkspaceSkeleton from "@/components/staff/WorkspaceSkeleton";
import { RecordIdentity } from "./RecordPhoto";
import { AdminEditor } from "./AdminWorkspace";
import { adminResources, isRecord, type AdminAction } from "@/lib/admin/config";
import { parseStaffPage, parseStaffRecord, staffName, staffRole, staffStatus, type StaffPage, type StaffRecord } from "@/lib/admin/staff";

type Filters = { search: string; employmentStatus: string; accountStatus: string; hasDriver: string };
const initialFilters: Filters = { search: "", employmentStatus: "", accountStatus: "", hasDriver: "" };
type Editor = { action: AdminAction; row?: StaffRecord; returnId?: string };
const actions = adminResources.staff.actions;
function message(response: Response, body: unknown): string {
  if (response.status === 401) return "Your session expired. Sign in again to manage staff.";
  if (response.status === 403) return "Administrator access is required.";
  if (response.status === 404) return "This staff record is no longer available.";
  return isRecord(body) && typeof body.message === "string" ? body.message : "Staff records could not be loaded. Try again.";
}
function StaffDetails({ id, onClose, onEdit }: { id: string; onClose: () => void; onEdit: (action: AdminAction, row: StaffRecord) => void }) {
  const [record, setRecord] = useState<StaffRecord | null>(null);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/admin/staff?id=" + encodeURIComponent(id), { cache: "no-store", signal: AbortSignal.any([controller.signal, AbortSignal.timeout(20000)]) }).then(async response => {
      const body: unknown = await response.json();
      if (!response.ok) throw new Error(message(response, body));
      const parsed = parseStaffRecord(body);
      if (!parsed) throw new Error("The staff record could not be verified. Try again.");
      if (!controller.signal.aborted) setRecord(parsed);
    }).catch(failure => { if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : "Unable to load staff details."); });
    return () => controller.abort();
  }, [id, revision]);
  const date = (value: string) => new Intl.DateTimeFormat("en-PH", { timeZone: "Asia/Manila", dateStyle: "long" }).format(new Date(value));
  return <Modal title={record ? staffName(record) : "Staff Details"} placement="side" onClose={onClose}>
    {error ? <Alert variant="danger"><p>{error}</p><Button className="mt-3" size="sm" variant="outline" onClick={() => { setError(""); setRecord(null); setRevision(value => value + 1); }}>Retry</Button></Alert> : !record ? <WorkspaceSkeleton variant="detail" label="Loading staff details" /> : <div className="admin-directory-details">
      <RecordIdentity resource="staff" id={record.id} name={staffName(record)} description={staffRole(record.user.role)}><Badge status={staffStatus(record.employmentStatus)} /></RecordIdentity>
      <Panel title="Staff Profile"><dl className="operations-record-fields"><div><dt>Full Name</dt><dd>{staffName(record)}</dd></div><div><dt>Role</dt><dd>{staffRole(record.user.role)}</dd></div><div><dt>Phone</dt><dd>{record.user.phoneNumber || "Not provided"}</dd></div><div><dt>Birth Date</dt><dd>{record.user.birthDate ? date(record.user.birthDate) : "Not provided"}</dd></div><div><dt>Home Address</dt><dd>{record.user.homeAddress || "Not provided"}</dd></div><div><dt>Employment Status</dt><dd><Badge status={staffStatus(record.employmentStatus)} /></dd></div><div><dt>Account Status</dt><dd><Badge status={staffStatus(record.user.accountStatus)} /></dd></div></dl></Panel>
      <Panel title="Driver Link">{record.driver ? <dl className="operations-record-fields"><div><dt>Licence Number</dt><dd>{record.driver.licenseNumber}</dd></div><div><dt>Licence Expiry</dt><dd>{date(record.driver.licenseExpiry)}</dd></div><div><dt>Driver Status</dt><dd><Badge status={staffStatus(record.driver.driverStatus)} /></dd></div></dl> : <p className="staff-form-pad">This staff member has no linked driver record.</p>}</Panel>
      <div className="admin-directory-detail-actions">{actions.filter(action => action.record).map(action => <Button key={action.id} variant={action.id === "edit" ? "primary" : "outline"} onClick={() => onEdit(action, record)}>{action.label}</Button>)}</div>
      <details className="admin-directory-references"><summary>Technical References</summary><dl className="operations-record-fields"><div><dt>Staff Record ID</dt><dd>{record.id}</dd></div><div><dt>Auth User ID</dt><dd>{record.userId}</dd></div>{record.driver && <div><dt>Driver ID</dt><dd>{record.driver.id}</dd></div>}</dl></details>
    </div>}
  </Modal>;
}
export default function StaffDirectory() {
  const [filters, setFilters] = useState<Filters>(initialFilters);
  const [page, setPage] = useState(1);
  const [data, setData] = useState<StaffPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [revision, setRevision] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editor, setEditor] = useState<Editor | null>(null);
  const filtered = Object.values(filters).some(Boolean);
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      const query = new URLSearchParams({ page: String(page) });
      for (const [key, value] of Object.entries(filters)) if (value.trim()) query.set(key, value.trim());
      let correctingPage = false;
      try {
        const response = await fetch("/api/admin/staff?" + query, { cache: "no-store", signal: AbortSignal.any([controller.signal, AbortSignal.timeout(20000)]) });
        const body: unknown = await response.json();
        if (!response.ok) throw new Error(message(response, body));
        const parsed = parseStaffPage(body);
        if (!parsed || parsed.page !== page) throw new Error("Staff records could not be verified. Try again.");
        if (!controller.signal.aborted) {
          if (page > parsed.pages) { correctingPage = true; setPage(parsed.pages); return; }
          setData(parsed); setError("");
        }
      } catch (failure) { if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : "Unable to load staff records."); }
      finally { if (!controller.signal.aborted && !correctingPage) setLoading(false); }
    }, 250);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [filters, page, revision]);
  function reload() { setLoading(true); setError(""); setData(null); setRevision(value => value + 1); }
  function changeFilter(key: keyof Filters, value: string) { setFilters(current => ({ ...current, [key]: value })); setPage(1); setLoading(true); setError(""); setData(null); }
  function closeEditor(saved: boolean) {
    const returnId = editor?.returnId;
    setEditor(null);
    if (returnId) setSelectedId(returnId);
    if (saved) setNotice("Staff changes saved.");
    reload();
  }
  return <div className="admin-directory">
    <PageHeading title="Staff" description="Manage staff profiles, contact details, and employment status." action={<Button disabled={loading} onClick={() => { setNotice(""); setEditor({ action: actions[0] }); }}>Create Staff Profile</Button>} />
    {notice && <Alert variant="success">{notice}</Alert>}
    <div className="admin-directory-filters"><div className="admin-directory-search"><label htmlFor="staff-search">Search Staff</label><Input id="staff-search" type="search" value={filters.search} maxLength={100} placeholder="First name, last name or phone number" onChange={event => changeFilter("search", event.target.value)} /></div>
      <div><label htmlFor="staff-employment">Employment Status</label><select id="staff-employment" value={filters.employmentStatus} onChange={event => changeFilter("employmentStatus", event.target.value)}><option value="">All Statuses</option><option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option><option value="SUSPENDED">Suspended</option></select></div>
      <div><label htmlFor="staff-account">Account Status</label><select id="staff-account" value={filters.accountStatus} onChange={event => changeFilter("accountStatus", event.target.value)}><option value="">All Statuses</option><option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option></select></div>
      <div><label htmlFor="staff-driver">Driver Link</label><select id="staff-driver" value={filters.hasDriver} onChange={event => changeFilter("hasDriver", event.target.value)}><option value="">All Staff</option><option value="true">Linked to a Driver</option><option value="false">No Driver Link</option></select></div>
      {filtered && <Button variant="quiet" onClick={() => { setFilters(initialFilters); setPage(1); reload(); }}>Clear Filters</Button>}
    </div>
    {loading ? <WorkspaceSkeleton variant="table" label="Loading staff directory" /> : error ? <Alert variant="danger"><p>{error}</p><Button className="mt-3" variant="outline" onClick={reload}>Retry</Button></Alert> : data && <Panel title={`${data.total.toLocaleString("en-PH")} ${data.total === 1 ? "Staff Record" : "Staff Records"}`}>
      {data.rows.length ? <div className="staff-table-wrap staff-responsive-table"><table className="staff-table admin-directory-table"><caption className="sr-only">Staff directory, {data.total} matching records</caption><thead><tr>{["Name", "Role", "Phone", "Employment Status", "Account Status", "Details"].map(label => <th key={label} scope="col">{label}</th>)}</tr></thead><tbody>{data.rows.map(row => <tr key={row.id}><th scope="row" data-label="Name"><strong>{staffName(row)}</strong><small>{row.driver ? "Driver Linked" : "No Driver Link"}</small></th><td data-label="Role">{staffRole(row.user.role)}</td><td data-label="Phone" className={row.user.phoneNumber ? undefined : "admin-directory-missing"}>{row.user.phoneNumber || "Not provided"}</td><td data-label="Employment Status"><Badge status={staffStatus(row.employmentStatus)} /></td><td data-label="Account Status"><Badge status={staffStatus(row.user.accountStatus)} /></td><td data-label="Details"><Button variant="quiet" size="sm" className="admin-directory-view" aria-label={"View Details for " + staffName(row)} onClick={() => setSelectedId(row.id)}>View Details<StaffIcon name="arrow" /></Button></td></tr>)}</tbody></table></div> : <EmptyState title={filtered ? "No Matching Staff" : "No Staff Records"} description={filtered ? "Change or clear your filters to see more staff." : "Create a staff profile to get started."} />}
      <div className="staff-pagination"><span>{data.total === 0 ? "No matching records" : `Showing ${(data.page - 1) * 20 + 1} to ${Math.min(data.page * 20, data.total)} of ${data.total}`}</span><div><Button variant="outline" size="sm" disabled={page <= 1} onClick={() => { setPage(value => value - 1); setLoading(true); setData(null); }}>Previous</Button><span>Page {data.page} of {data.pages}</span><Button variant="outline" size="sm" disabled={page >= data.pages} onClick={() => { setPage(value => value + 1); setLoading(true); setData(null); }}>Next</Button></div></div>
    </Panel>}
    {selectedId && <StaffDetails key={selectedId} id={selectedId} onClose={() => setSelectedId(null)} onEdit={(action, row) => { setEditor({ action, row, returnId: row.id }); setSelectedId(null); setNotice(""); }} />}
    {editor && <AdminEditor key={editor.action.id + (editor.row?.id ?? "new")} editor={editor} resource="staff" catalog={[]} catalogBlocked={false} onClose={() => closeEditor(false)} onSaved={() => closeEditor(true)} />}
  </div>;
}
