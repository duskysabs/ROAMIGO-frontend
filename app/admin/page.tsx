import { Suspense } from "react";
import AdminOverview from "@/components/admin/AdminOverview";
import { requireAdmin } from "@/lib/auth/require-admin";
import { getAdminOverview } from "@/lib/admin/overview-server";

async function LiveOverview() {
  return <AdminOverview snapshot={await getAdminOverview()} />;
}
export default async function AdminPage() {
  await requireAdmin();
  return <Suspense fallback={<AdminOverview snapshot={null} />}><LiveOverview /></Suspense>;
}
