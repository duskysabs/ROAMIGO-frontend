"use client";
import WorkspaceSkeleton from "@/components/staff/WorkspaceSkeleton";

import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import Button from '@/components/ui/button';
import { Alert } from '@/components/ui';
import { csvCell } from '@/lib/staff/data';
import { manilaMonth, parseWorkspacePage, workspaceTitles, type WorkspacePage, type WorkspaceResource } from '@/lib/staff/workspace';
import { Empty, Modal, PageHeading, Panel } from './StaffUI';
import { workspaceFilters } from '@/lib/staff/workspace-navigation';
import { WorkspaceCards, WorkspaceFields, NotificationInbox } from './WorkspaceRecords';

const descriptions: Record<WorkspaceResource, string> = {
  calendar: 'Booking schedules overlapping the selected month. All times use Asia/Manila.',
  customers: 'Customer names, contact details and booking counts from recorded profiles.',
  reports: 'Booking status totals by departure month in Asia/Manila.',
  fleet: 'Recorded vehicle statuses and designated drivers. Trip eligibility is checked separately during booking.',
  notifications: 'One inbox for Booking and Accounting. Filter by category or read status. Read changes are saved to your account.',
};

export default function LiveStaffResource({ resource }: { resource: WorkspaceResource }) {
  const pathname = usePathname(), params = useSearchParams();
  const { month, search, page, cursors, category, readStatus, detail } = workspaceFilters(new URLSearchParams(params.toString()), resource, manilaMonth());
  const cursor = cursors.at(-1) ?? '';
  const [data, setData] = useState<WorkspacePage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const [saving, setSaving] = useState<string | null>(null);
  const [confirmAll, setConfirmAll] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [notice, setNotice] = useState('');
  const previousDetail = useRef(detail);
  const restoreInboxFocus = useRef('');
  const period = resource === 'calendar' || resource === 'reports';
  const searchable = resource === 'fleet' || resource === 'customers';

  useEffect(() => {
    if (previousDetail.current && !detail) document.getElementById(`details-${previousDetail.current}`)?.focus();
    previousDetail.current = detail;
    if (!loading && restoreInboxFocus.current) {
      (document.getElementById(restoreInboxFocus.current) || document.getElementById('notifications-list'))?.focus();
      restoreInboxFocus.current = '';
    }
  }, [detail, loading]);

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ page: String(page), month, search: search.trim() });
    if (resource === 'notifications') { if (category) params.set('type', category); if (readStatus) params.set('status', readStatus); }
    if (cursor) params.set('cursor', cursor);
    const timer = setTimeout(async () => {
      setLoading(true); setError(''); setData(null);
      try {
        const response = await fetch(`/api/staff/workspace/${resource}?${params}`, { cache: 'no-store', signal: controller.signal });
        if (!response.ok) throw new Error(response.status === 401 ? 'Your session expired. Please log in again.' : response.status === 403 ? 'You do not have access to these records.' : 'Live records could not be loaded. Please retry.');
        const parsed = parseWorkspacePage(await response.json());
        if (!parsed) throw new Error('The service returned an invalid response. Please retry.');
        if (!controller.signal.aborted) setData(parsed);
      } catch (failure) {
        if (!controller.signal.aborted) setError(failure instanceof Error ? failure.message : 'Unable to load records.');
      } finally { if (!controller.signal.aborted) setLoading(false); }
    }, 200);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [resource, month, search, page, cursor, revision, category, readStatus]);

  function updateFilters(changes: Record<string, string | null>, push = false) {
    const next = new URLSearchParams(params.toString());
    for (const [key, value] of Object.entries(changes)) { if (!value) next.delete(key); else next.set(key, value); }
    if (Object.keys(changes).some(key => key !== 'detail')) { setData(null); setLoading(true); }
    const href = pathname + (next.size ? '?' + next : '');
    if (push) window.history.pushState(null, '', href); else window.history.replaceState(null, '', href);
  }
  const selected = data?.rows.find(row => row.id === detail) ?? null;
  const returnTo = pathname + (params.size ? '?' + params.toString() : '');
  function closeDetails() { updateFilters({ detail: null }); }

  async function markRead(id: string) {
    if (saving) return;
    setSaving(id); setSaveError(''); setNotice('');
    try {
      const response = await fetch('/api/staff/workspace/notifications', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }) });
      if (!response.ok) throw new Error('Read status could not be saved. Please retry.');
      setNotice(id === 'all' ? 'All notifications marked as read.' : 'Notification marked as read.');
      restoreInboxFocus.current = id === 'all' ? 'mark-inbox-read' : `notification-${id}`;
      setConfirmAll(false); setData(null); setLoading(true);
      if (id === 'all') updateFilters({ cursors: null, page: null });
      setRevision(value => value + 1);
    } catch (failure) { setSaveError(failure instanceof Error ? failure.message : 'Unable to save.'); }
    finally { setSaving(null); }
  }

  function exportReport() {
    if (!data || loading || error) return;
    const rows = [['Departure Month', ...data.columns], ...data.rows.map(row => [month, ...row.cells])];
    const url = URL.createObjectURL(new Blob(['\uFEFF' + rows.map(row => row.map(csvCell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    const anchor = document.createElement('a'); anchor.href = url; anchor.download = `roamigo-booking-status-${month}.csv`; anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return <div className="operations-workspace operations-directory-workspace">
    <PageHeading title={workspaceTitles[resource]} description={descriptions[resource]} />
    <div className="staff-filter-bar">
      {resource === 'notifications' && <>
        <label>Category<select aria-label="Notification category" value={category} onChange={event => updateFilters({ category: event.target.value, page: null, cursors: null })}><option value="">All categories</option>{['BOOKING','PAYMENT','ASSIGNMENT','CANCELLATION','REFUND','TRIP','SYSTEM'].map(type => <option key={type} value={type}>{type.charAt(0) + type.slice(1).toLowerCase()}</option>)}</select></label>
        <label>Read status<select aria-label="Notification read status" value={readStatus} onChange={event => updateFilters({ status: event.target.value, page: null, cursors: null })}><option value="">All notifications</option><option value="unread">Unread</option><option value="read">Read</option></select></label>
      </>}
      {period && <label>Month<input type="month" value={month} onChange={event => { if (event.target.value) updateFilters({ month: event.target.value, page: null, detail: null }); }} /></label>}
      {searchable && <label className="operations-search-field">{resource === 'fleet' ? 'Find a vehicle' : 'Find a customer'}<input type="search" aria-label={`Search ${resource}`} maxLength={100} placeholder={resource === 'fleet' ? 'Model or plate number' : 'Customer name or phone'} value={search} onChange={event => updateFilters({ search: event.target.value, page: null, detail: null })} /></label>}
      <Button variant="outline" size="sm" disabled={loading || Boolean(saving)} onClick={() => { setData(null); setLoading(true); setRevision(value => value + 1); }}>Refresh</Button>
      {resource === 'reports' && <Button size="sm" disabled={loading || !data?.rows.length || Boolean(error)} onClick={exportReport}>Export CSV</Button>}
      {(search || category || readStatus) && <Button variant="quiet" onClick={() => updateFilters({ search: null, category: null, status: null, page: null, cursors: null, detail: null })}>Clear filters</Button>}
      {resource === 'notifications' && <Button id="mark-inbox-read" size="sm" disabled={loading || Boolean(saving) || Boolean(error)} onClick={() => { setSaveError(''); setConfirmAll(true); }}>Mark entire inbox read</Button>}
    </div>
    {notice && <Alert variant="success">{notice}</Alert>}
    {saveError && !confirmAll && <Alert variant="danger">{saveError}</Alert>}
    <Panel title={resource === 'calendar' ? 'Monthly Schedule' : resource === 'notifications' ? 'Your inbox' : resource === 'fleet' ? 'Recorded fleet' : resource === 'customers' ? 'Customer directory' : workspaceTitles[resource]} subtitle={data && !loading && !error ? `${data.rows.length} records on this page${data.total === null ? '' : ` · ${data.total} matching records`}` : undefined}>
      {loading ? <WorkspaceSkeleton variant={resource === "calendar" ? "calendar" : resource === "reports" ? "report" : "table"} label="Loading live records" /> : error ? <div role="alert" className="staff-form-pad"><p>{error}</p><Button variant="outline" onClick={() => setRevision(value => value + 1)}>Retry</Button></div> : data && <>
        {resource === 'reports' && <p className="staff-form-pad">{data.total} bookings departing in {month}.</p>}
        {data.rows.length ? resource === 'fleet' || resource === 'customers' ? <WorkspaceCards resource={resource} data={data} onOpen={id => updateFilters({ detail: id }, true)} /> : resource === 'notifications' ? <NotificationInbox data={data} saving={saving} onRead={markRead} /> : <div className="staff-table-wrap staff-responsive-table"><table className="staff-table"><thead><tr>{data.columns.map(column => <th scope="col" key={column}>{column}</th>)}</tr></thead><tbody>{data.rows.map(row => <tr key={row.id}>{row.cells.map((cell, index) => <td key={data.columns[index]} data-label={data.columns[index]}>{cell}</td>)}</tr>)}</tbody></table></div> : <Empty text={search || category || readStatus ? 'No matching records. Try changing or clearing the filters.' : resource === 'notifications' ? 'Your inbox is empty. New operational messages will appear here.' : 'No records have been returned for this view.'} />}
        {resource !== 'reports' && <div className="staff-pagination"><span>Page {page}{data.total === null ? '' : ` of ${Math.max(1, Math.ceil(data.total / 20))}`}</span><div><Button size="sm" variant="outline" disabled={page === 1 || Boolean(saving)} onClick={() => updateFilters({ page: String(page - 1), cursors: resource === 'notifications' ? cursors.slice(0, -1).join(',') : null, detail: null })}>Previous</Button><Button size="sm" variant="outline" disabled={Boolean(saving) || (resource === 'notifications' ? !data.nextCursor || cursors.length >= 100 : page * 20 >= (data.total ?? 0))} onClick={() => updateFilters({ page: String(page + 1), cursors: resource === 'notifications' && data.nextCursor ? [...cursors, data.nextCursor].join(',') : null, detail: null })}>Next</Button></div></div>}
      </>}
    </Panel>
    {selected && data && <Modal title={resource === 'fleet' ? 'Vehicle details' : 'Customer details'} onClose={closeDetails} footer={<>{resource === 'customers' && <Button href={`/staff/bookings?customerId=${encodeURIComponent(selected.id)}&customerReturnTo=${encodeURIComponent(returnTo)}`}>View customer bookings</Button>}<Button variant="outline" onClick={closeDetails}>Close details</Button></>}><WorkspaceFields columns={data.columns} row={selected} /><details className="operations-record-reference"><summary>Full record reference</summary><p className="operations-reference">{selected.id}</p></details></Modal>}
    {confirmAll && <Modal title="Mark the entire inbox as read?" busy={Boolean(saving)} onClose={() => setConfirmAll(false)} footer={<><Button disabled={Boolean(saving)} onClick={() => void markRead('all')}>{saving ? 'Marking as read…' : 'Mark entire inbox read'}</Button><Button variant="outline" disabled={Boolean(saving)} onClick={() => setConfirmAll(false)}>Cancel</Button></>}><p>This includes notifications outside the current category, read filter and page.</p>{saveError && <Alert variant="danger">{saveError}</Alert>}</Modal>}
  </div>;
}
