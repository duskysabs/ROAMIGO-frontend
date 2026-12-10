import type { WorkspaceResource } from './workspace';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const categories = ['BOOKING', 'PAYMENT', 'ASSIGNMENT', 'CANCELLATION', 'REFUND', 'TRIP', 'SYSTEM'];

export function workspaceFilters(params: URLSearchParams, resource: WorkspaceResource, currentMonth: string) {
  const rawPage = Number(params.get('page'));
  const rawMonth = params.get('month') ?? '';
  const cursors = (params.get('cursors') ?? '').split(',').filter(Boolean);
  const history = cursors.length <= 100 && cursors.every(value => uuid.test(value)) ? cursors : [];
  return {
    search: (params.get('search') ?? '').slice(0, 100),
    page: resource === 'notifications' ? history.length + 1 : Number.isSafeInteger(rawPage) && rawPage >= 1 && rawPage <= 100000 ? rawPage : 1,
    month: /^(20\d{2}|2100)-(0[1-9]|1[0-2])$/.test(rawMonth) ? rawMonth : currentMonth,
    category: categories.includes(params.get('category') ?? '') ? params.get('category')! : '',
    readStatus: ['read', 'unread'].includes(params.get('status') ?? '') ? params.get('status')! : '',
    cursors: history,
    detail: uuid.test(params.get('detail') ?? '') ? params.get('detail')! : '',
  };
}

export function notificationActionLabel(href: string) {
  const path = href.split('?')[0];
  if (/^\/staff\/bookings\//.test(path)) return 'Open booking';
  if (path === '/staff/bookings') return 'View bookings';
  if (path === '/accounting/payments') return 'View payments';
  if (path === '/accounting/assignments') return 'View allocation';
  if (path === '/accounting/refunds') return 'View refunds';
  return 'View related record';
}
