import 'server-only';
import { notFound, redirect } from 'next/navigation';
import { backendRequest, BackendRequestError } from '@/lib/api/backend';
import { getAccessToken } from '@/lib/auth/session';
import { parseBookingSummary, parseAccountingSummary } from './records';
export async function getDashboard(section: 'booking' | 'accounting') {
  const token = await getAccessToken();
  if (!token) redirect('/auth/login?next=' + (section === 'booking' ? '/staff' : '/accounting'));
  try {
    const data = await backendRequest<unknown>('staff/dashboard/' + section, { headers: { Authorization: 'Bearer ' + token } });
    return section === 'booking' ? { kind: 'booking' as const, data: parseBookingSummary(data) } : { kind: 'accounting' as const, data: parseAccountingSummary(data) };
  } catch (error) {
    if (error instanceof BackendRequestError && error.status === 401) redirect('/auth/login');
    if (error instanceof BackendRequestError && error.status === 403) notFound();
    return null;
  }
}
