import { Button, Card } from '@/components/ui';
import { Badge } from './StaffUI';
import { humanizeOperationsValue } from '@/lib/operations/presentation';
import { notificationActionLabel } from '@/lib/staff/workspace-navigation';
import type { WorkspacePage, WorkspaceRow } from '@/lib/staff/workspace';

export function WorkspaceFields({ columns, row }: { columns: string[]; row: WorkspaceRow }) {
  return <dl className="operations-summary-fields">{columns.map((column, index) => <div key={column}><dt>{column}</dt><dd>{/status/i.test(column) ? <Badge status={row.cells[index]} /> : humanizeOperationsValue(row.cells[index])}</dd></div>)}</dl>;
}

export function WorkspaceCards({ resource, data, onOpen }: { resource: 'fleet' | 'customers'; data: WorkspacePage; onOpen: (id: string) => void }) {
  const title = resource === 'fleet' ? 'Vehicle' : 'Customer';
  const status = resource === 'fleet' ? 'Recorded Status' : 'Account Status';
  return <div className="operations-directory">{data.rows.map(row => {
    const name = row.cells[data.columns.indexOf(title)] || 'Recorded profile';
    const columns = data.columns.filter(column => column !== title && column !== status);
    const summary = { ...row, cells: columns.map(column => row.cells[data.columns.indexOf(column)]) };
    return <Card className="operations-directory-card" key={row.id}><div className="operations-card-heading"><h3>{name}</h3><Badge status={row.cells[data.columns.indexOf(status)] || 'Unknown'} /></div><WorkspaceFields columns={columns} row={summary} /><div className="operations-action-buttons"><Button id={`details-${row.id}`} variant="outline" onClick={() => onOpen(row.id)} aria-label={`View ${resource === 'fleet' ? 'vehicle' : 'customer'} details for ${name}`}>{resource === 'fleet' ? 'View vehicle' : 'View customer'}</Button></div></Card>;
  })}</div>;
}

export function NotificationInbox({ data, saving, onRead }: { data: WorkspacePage; saving: string | null; onRead: (id: string) => void }) {
  return <ol id="notifications-list" tabIndex={-1} className="operations-inbox">{data.rows.map(row => {
    const field = (column: string) => row.cells[data.columns.indexOf(column)] || '';
    return <li key={row.id} id={`notification-${row.id}`} tabIndex={-1} className={row.unread ? 'is-unread' : undefined}>
      <div className="operations-card-heading"><div><p className="operations-inbox-category">{humanizeOperationsValue(field('Category'))}</p><h3>{field('Notification')}</h3></div><Badge status={row.unread ? 'Unread' : 'Read'} /></div>
      <p className="operations-notification-message">{field('Message')}</p><p className="operations-help">Received {field('Received (Manila)')} · Philippine time</p>
      <div className="operations-action-buttons">{row.href && <Button href={row.href} variant="outline">{notificationActionLabel(row.href)}</Button>}{row.unread && <Button variant="quiet" disabled={Boolean(saving)} onClick={() => onRead(row.id)} aria-label={`Mark ${field('Notification')} as read`}>{saving === row.id ? 'Marking as read…' : 'Mark as read'}</Button>}</div>
    </li>;
  })}</ol>;
}
