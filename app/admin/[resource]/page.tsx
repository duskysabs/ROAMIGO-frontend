import FleetDirectory from "@/components/admin/FleetDirectory";
import StaffDirectory from "@/components/admin/StaffDirectory";
import PaymentPolicyWorkspace from '@/components/admin/PaymentPolicyWorkspace';
import BookingPolicyWorkspace from '@/components/admin/BookingPolicyWorkspace';
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth/require-admin";
import { isAdminResource } from "@/lib/admin/config";
import AdminWorkspace from "@/components/admin/AdminWorkspace";
import PricingWorkspace from "@/components/admin/PricingWorkspace";
export default async function AdminResourcePage({ params }: { params: Promise<{ resource: string }> }) {
  await requireAdmin();
  const { resource } = await params;
  if (!isAdminResource(resource)) notFound();
  if (resource === "vehicles" || resource === "drivers") return <FleetDirectory key={resource} resource={resource} />;
  if (resource === "staff") return <StaffDirectory />;
  if (resource === "payment-policy") return <PaymentPolicyWorkspace />;
  if (resource === "booking-policy") return <BookingPolicyWorkspace />;
  return resource === "pricing" ? <PricingWorkspace /> : <AdminWorkspace key={resource} resource={resource} />;
}
