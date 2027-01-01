"use client";
import WorkspaceSkeleton from "@/components/staff/WorkspaceSkeleton";

import Link from 'next/link';
import { useEffect, useState } from 'react';
import Button from '@/components/ui/button';
import { csvCell } from '@/lib/staff/data';
import { manilaMonth, parseWorkspacePage, workspaceTitles, type WorkspacePage, type WorkspaceResource, type WorkspaceRow } from '@/lib/staff/workspace';
import { useStaff } from './StaffProvider';
import { Empty, Modal, PageHeading, Panel } from './StaffUI';

const descriptions: Record<WorkspaceResource, string> = {
  calendar: 'Booking schedules overlapping the selected month. All times use Asia/Manila.',
  customers: 'Customer names, contact details and booking counts from recorded profiles.',
  reports: 'Booking status totals by departure month in Asia/Manila.',
  fleet: 'Recorded vehicle statuses and designated drivers. Trip eligibility is checked separately during booking.',
  notifications: 'One inbox for Booking and Accounting. Filter by category or read status. Read changes are saved to your account.',
};

export default function LiveStaffResource({ resource }: { resource: WorkspaceResource }) {
  const { announce } = useStaff();
  const [month, setMonth] = useState(manilaMonth);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [cursors, setCursors] = useState<string[]>([]);
  const [data, setData] = useState<WorkspacePage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const [category, setCategory] = useState('');
  const [readStatus, setReadStatus] = useState('');
  const [saving, setSaving] = useState(false);
  const [selected, setSelected] = useState<WorkspaceRow | null>(null);
  const [saveError, setSaveError] = useState('');
  const period = resource === 'calendar' || resource === 'reports';
  const searchable = resource === 'fleet' || resource === 'customers';

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ page: String(page), month, search: search.trim() });
    if (resource === 'notifications') { if (category) params.set('type', category); if (readStatus) params.set('status', readStatus); }
    if (cursors.length) params.set('cursor', cursors[cursors.length - 1]);
    const timer = setTimeout(async () => {
      setLoading(true); setError(''); setData(null);
      try {
        const response = await fetch(`/api/staff/workspace/${resource}?${params}`, { cache: 'no-store', signal: controller.signal });
        if (!response.ok) throw new Error(response.status === 401 ? 'Your session expired. Please log in again.' : response.status === 403 ? 'You do not have access to these records.' : 'Live records could not be loaded. Please retry.');
        const parsed = parseWorkspacePage(await response.json());
        if (!parsed) throw new Error('The service returned an invalid response. Please retry.');
        setData(parsed);
      } catch (failure) {
        if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : 'Unable to load records.');
      } finally { if (!controller.signal.aborted) setLoading(false); }
    }, 200);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [resource, month, search, page, cursors, revision, category, readStatus]);

  function reset() { setPage(1); setCursors([]); setData(null); setLoading(true); }

  async function markRead(id: string) {
    if (saving) return;
    setSaving(true); setSaveError('');
    try {
      const response = await fetch('/api/staff/workspace/notifications', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }) });
      if (!response.ok) throw new Error('Read status could not be saved. Please retry.');
      announce(id === 'all' ? 'All notifications marked as read.' : 'Notification marked as read.');
      setRevision(value => value + 1);
    } catch (failure) { setSaveError(failure instanceof Error ? failure.message : 'Unable to save.'); }
    finally { setSaving(false); }
  }

  function exportReport() {
    if (!data || loading || error) return;
    const rows = [['Departure Month', ...data.columns], ...data.rows.map(row => [month, ...row.cells])];
    const url = URL.createObjectURL(new Blob(['\uFEFF' + rows.map(row => row.map(csvCell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    const anchor = document.createElement('a'); anchor.href = url; anchor.download = `roamigo-booking-status-${month}.csv`; anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return <>
    <PageHeading title={workspaceTitles[resource]} description={descriptions[resource]} />
    <div className="staff-filter-bar">
      {resource === 'notifications' && <>
        <label>Category<select aria-label="Notification category" value={category} onChange={event => { reset(); setCategory(event.target.value); }}><option value="">All categories</option>{['BOOKING','PAYMENT','ASSIGNMENT','CANCELLATION','REFUND','TRIP','SYSTEM'].map(type => <option key={type} value={type}>{type.charAt(0) + type.slice(1).toLowerCase()}</option>)}</select></label>
        <label>Read status<select aria-label="Notification read status" value={readStatus} onChange={event => { reset(); setReadStatus(event.target.value); }}><option value="">All notifications</option><option value="unread">Unread</option><option value="read">Read</option></select></label>
      </>}
      {period && <label>Month<input type="month" value={month} onChange={event => { if (event.target.value) { reset(); setMonth(event.target.value); } }} /></label>}
      {searchable && <input aria-label={`Search ${resource}`} placeholder={resource === 'fleet' ? 'Search model or plate number' : 'Search customer name or phone'} value={search} onChange={event => { reset(); setSearch(event.target.value); }} />}
      <Button variant="outline" size="sm" disabled={loading || saving} onClick={() => { setData(null); setLoading(true); setRevision(value => value + 1); }}>Refresh</Button>
      {resource === 'reports' && <Button size="sm" disabled={loading || !data?.rows.length || Boolean(error)} onClick={exportReport}>Export CSV</Button>}
      {resource === 'notifications' && <Button size="sm" disabled={loading || saving || Boolean(error)} title="Includes notifications outside the current filters" onClick={() => markRead('all')}>Mark entire inbox read</Button>}
    </div>
    {saveError && <p role="alert">{saveError}</p>}
    <Panel title={resource === 'calendar' ? 'Monthly Schedule' : workspaceTitles[resource]}>
      {loading ? <WorkspaceSkeleton variant={resource === "calendar" ? "calendar" : resource === "reports" ? "report" : "table"} label="Loading live records" /> : error ? <div role="alert" className="staff-form-pad"><p>{error}</p><Button variant="outline" onClick={() => setRevision(value => value + 1)}>Retry</Button></div> : data && <>
        {resource === 'reports' && <p className="staff-form-pad">{data.total} bookings departing in {month}.</p>}
        {data.rows.length ? <div className="staff-table-wrap staff-responsive-table"><table className="staff-table"><thead><tr>{data.columns.map(column => <th scope="col" key={column}>{column}</th>)}<th scope="col">Actions</th></tr></thead><tbody>{data.rows.map(row => <tr key={row.id}>{row.cells.map((cell, index) => <td key={data.columns[index]} data-label={data.columns[index]}>{cell}</td>)}<td data-label="Actions">{resource !== 'notifications' && <Button size="sm" variant="outline" onClick={() => setSelected(row)}>View details</Button>}{row.href && <Link href={row.href}>Open</Link>}{row.unread && <Button size="sm" variant="outline" disabled={saving} onClick={() => markRead(row.id)}>Mark as read</Button>}</td></tr>)}</tbody></table></div> : <Empty text="No recorded data for this selection." />}
        {resource !== 'reports' && <div className="staff-pagination"><span>{data.total === null ? `Page ${page}` : `${data.total} records`}</span><div><Button size="sm" variant="outline" disabled={page === 1 || saving} onClick={() => { setData(null); setLoading(true); setPage(value => value - 1); if (resource === 'notifications') setCursors(value => value.slice(0, -1)); }}>Previous</Button><Button size="sm" variant="outline" disabled={saving || (resource === 'notifications' ? !data.nextCursor : page * 20 >= (data.total ?? 0))} onClick={() => { if (resource === 'notifications' && data.nextCursor) setCursors(value => [...value, data.nextCursor!]); setData(null); setLoading(true); setPage(value => value + 1); }}>Next</Button></div></div>}
      </>}
    </Panel>
    {selected && data && <Modal title={workspaceTitles[resource]} onClose={() => setSelected(null)} placement="side"><dl className="operations-record-fields">{selected.cells.map((cell,index)=><div key={data.columns[index]}><dt>{data.columns[index]}</dt><dd>{cell}</dd></div>)}</dl>{resource==='customers' && <div className="staff-form-pad"><Button href={'/staff/bookings?customerId='+encodeURIComponent(selected.id)}>View customer bookings</Button></div>}</Modal>}
  </>;
}
