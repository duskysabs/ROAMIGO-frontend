export type WorkspaceResource = 'calendar' | 'customers' | 'reports' | 'fleet' | 'notifications';
export type WorkspaceRow = { id: string; cells: string[]; href?: string; unread?: boolean };
export type WorkspacePage = { columns: string[]; rows: WorkspaceRow[]; page: number; total: number | null; nextCursor?: string | null };
export const workspaceTitles: Record<WorkspaceResource, string> = {
  calendar: 'Booking Calendar', customers: 'Customer Records', reports: 'Booking Reports', fleet: 'Fleet Availability', notifications: 'Notifications',
};

export function manilaMonth() {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila', year: 'numeric', month: '2-digit' }).formatToParts(new Date());
  return `${parts.find(part => part.type === 'year')!.value}-${parts.find(part => part.type === 'month')!.value}`;
}

export function parseWorkspacePage(value: unknown): WorkspacePage | null {
  if (!value || typeof value !== 'object') return null;
  const page = value as WorkspacePage;
  if (!Array.isArray(page.columns) || !page.columns.every(item => typeof item === 'string') ||
      !Array.isArray(page.rows) || !Number.isInteger(page.page) || page.page < 1 ||
      !(page.total === null || (Number.isInteger(page.total) && page.total >= 0)) ||
      !(page.nextCursor === undefined || page.nextCursor === null || typeof page.nextCursor === 'string')) return null;
  if (!page.rows.every(row => row && typeof row.id === 'string' && Array.isArray(row.cells) && row.cells.length === page.columns.length && row.cells.every(cell => typeof cell === 'string') && (row.href === undefined || (typeof row.href === 'string' && row.href.startsWith('/') && !row.href.startsWith('//') && !/[\\\x00-\x20]/.test(row.href))) && (row.unread === undefined || typeof row.unread === 'boolean'))) return null;
  return page;
}
