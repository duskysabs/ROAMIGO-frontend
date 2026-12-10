import { PageHeading } from "@/components/staff/StaffUI";
import { requireAdmin } from "@/lib/auth/require-admin";
import { adminResources, type AdminResource } from "@/lib/admin/config";
import Link from "next/link";
import StaffIcon from "@/components/staff/StaffIcon";

const groups: { title: string; description: string; resources: { key: AdminResource; icon: string }[] }[] = [
  { title: "People & fleet", description: "Keep your team and vehicles ready for the next trip.", resources: [{ key: "staff", icon: "customers" }, { key: "drivers", icon: "customers" }, { key: "vehicles", icon: "fleet" }, { key: "vehicle-types", icon: "fleet" }] },
  { title: "Services & pricing", description: "Manage what customers can book and how trips are priced.", resources: [{ key: "packages", icon: "bookings" }, { key: "pricing", icon: "payments" }] },
  { title: "Booking policies", description: "Set clear notice periods and payment deadlines for new bookings.", resources: [{ key: "booking-policy", icon: "calendar" }, { key: "payment-policy", icon: "payments" }] },
];
export default async function AdminPage() {
  await requireAdmin();
  return <><PageHeading title="Manage your operations" description="Maintain the people, fleet, packages and pricing used by your booking workflows." />
    <div className="admin-overview">{groups.map(group => <section className="admin-overview-section" key={group.title} aria-label={group.title}>
      <div className="admin-section-heading"><h2>{group.title}</h2><p>{group.description}</p></div>
      <div className="admin-overview-grid">{group.resources.map(({ key, icon }) => <Link className="admin-overview-link" key={key} href={"/admin/" + key}>
        <span className="admin-resource-icon"><StaffIcon name={icon} /></span><div><h3>{adminResources[key].title}</h3><p>{adminResources[key].description}</p><span className="admin-card-cta">Manage {adminResources[key].title.toLowerCase()}<StaffIcon name="arrow" /></span></div>
      </Link>)}</div>
    </section>)}</div>
  </>;
}
