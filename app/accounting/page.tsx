import { requireStaff } from '@/lib/auth/require-staff';
import { getDashboard } from '@/lib/dashboards/server';
import LiveDashboard from '@/components/dashboards/LiveDashboard';
export default async function AccountingDashboard() {
  await requireStaff('accounting');
  return <LiveDashboard section='accounting' snapshot={await getDashboard('accounting')} />;
}
