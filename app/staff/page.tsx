import { requireStaff } from '@/lib/auth/require-staff';
import { getDashboard } from '@/lib/dashboards/server';
import LiveDashboard from '@/components/dashboards/LiveDashboard';
export default async function StaffDashboard() {
  await requireStaff('booking');
  return <LiveDashboard section='booking' snapshot={await getDashboard('booking')} />;
}
