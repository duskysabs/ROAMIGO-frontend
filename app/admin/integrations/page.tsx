import { requireAdmin } from '@/lib/auth/require-admin';
import IntegrationsWorkspace from '@/components/admin/IntegrationsWorkspace';
export default async function IntegrationsPage() {
  await requireAdmin();
  return <IntegrationsWorkspace />;
}
