"use client";
import WorkspaceSkeleton from "@/components/staff/WorkspaceSkeleton";

import Link from "next/link";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Alert, Button, Card, Skeleton } from "@/components/ui";
import { PageHeading } from "@/components/staff/StaffUI";
import StaffIcon from "@/components/staff/StaffIcon";
import type { AdminOverviewSnapshot, OverviewMetric } from "@/lib/admin/overview";

const groups = [
  { title: "People", description: "Keep your team and driver records current.", icon: "customers", links: [
    { label: "Staff", note: "Profiles and employment", href: "/admin/staff" },
    { label: "Drivers", note: "Licences and readiness", href: "/admin/drivers" },
  ] },
  { title: "Fleet & Catalog", description: "Prepare the vehicles and trips you offer.", icon: "fleet", links: [
    { label: "Vehicles", note: "Fleet records and driver pairings", href: "/admin/vehicles" },
    { label: "Vehicle Categories", note: "Category setup and activation", href: "/admin/vehicle-types" },
    { label: "Tour Packages", note: "Itineraries and published trips", href: "/admin/packages" },
    { label: "Pricing", note: "Rates and effective periods", href: "/admin/pricing" },
  ] },
  { title: "Booking Rules", description: "Set the rules for new booking requests.", icon: "calendar", links: [
    { label: "Payment Policy", note: "Payment deadlines and cutoffs", href: "/admin/payment-policy" },
    { label: "Booking Notice Policy", note: "Minimum advance booking notice", href: "/admin/booking-policy" },
  ] },
];
const loadingMetrics: OverviewMetric[] = [
  { label: "Active Staff", value: null, note: "Active employment and accounts", href: "/admin/staff", icon: "customers" },
  { label: "Available Vehicles", value: null, note: "Recorded readiness status", href: "/admin/vehicles", icon: "fleet" },
  { label: "Active Drivers", value: null, note: "Active staff, excluding inactive drivers", href: "/admin/drivers", icon: "customers" },
  { label: "Published Packages", value: null, note: "Active in the tour catalog", href: "/admin/packages", icon: "bookings" },
];
export default function AdminOverview({ snapshot }: { snapshot: AdminOverviewSnapshot | null }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const loading = snapshot === null;
  const metrics = snapshot?.metrics ?? loadingMetrics;
  const attention = snapshot?.attention ?? [];
  const unavailable = snapshot?.unavailable ?? [];
  return <div className="admin-overview" aria-busy={loading || pending}>
    <PageHeading title="Administration Overview" description="Keep your people, fleet and booking rules ready for the next trip." />
    <div className="admin-overview-metrics" aria-label="Current administration totals">
      {metrics.map(metric => <Card key={metric.label} padding="sm" className="admin-overview-metric">
        <Link href={metric.href} className="admin-overview-metric-link"><span className="admin-overview-metric-heading"><span>{metric.label}</span><StaffIcon name={metric.icon} /></span><strong>{loading ? <Skeleton className="h-9 w-16" /> : metric.value === null ? "Unavailable" : metric.value.toLocaleString("en-PH")}</strong><span className="admin-overview-metric-note">{metric.note}</span></Link>
      </Card>)}
    </div>
    <section aria-labelledby="admin-attention-heading" className="admin-overview-attention">
      <div className="admin-overview-section-heading"><div><h2 id="admin-attention-heading">Needs Attention</h2><p>Review these records before they affect your next booking.</p></div>{snapshot && <span className="admin-overview-check-time">Checked <time dateTime={snapshot.checkedAt}>{new Intl.DateTimeFormat("en-PH", { timeZone: "Asia/Manila", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(snapshot.checkedAt))}</time> (PH)</span>}</div>
      {loading ? <WorkspaceSkeleton variant="lines" label="Checking licences, driver pairings and pricing" /> : <>
        {unavailable.length > 0 && <Alert variant="warning" title="Some Checks Are Unavailable"><p>Could not load: {unavailable.join(", ")}. Counts and attention items may be incomplete.</p><Button className="mt-3" size="sm" variant="outline" disabled={pending} onClick={() => startTransition(() => router.refresh())}>{pending ? "Retrying..." : "Retry Overview"}</Button></Alert>}
        {attention.length > 0 ? <ul className="admin-overview-attention-list">{attention.map(item => <li key={item.title}><Link href={item.href} className={`admin-overview-attention-item admin-overview-attention-${item.tone}`}><span className="admin-overview-attention-count">{item.count.toLocaleString("en-PH")}</span><span className="admin-overview-attention-copy"><strong>{item.title}</strong><span>{item.description}</span><span className="admin-overview-attention-action">{item.action} <StaffIcon name="arrow" /></span></span></Link></li>)}</ul> : unavailable.length === 0 && <Card padding="sm" className="admin-overview-clear"><StaffIcon name="fleet" /><div><h3>No Items Need Attention</h3><p>No expired or soon-expiring active driver licences, unpaired active vehicle records, or active categories missing current pricing were found.</p></div></Card>}
      </>}
    </section>
    <section aria-labelledby="admin-management-heading">
      <div className="admin-overview-section-heading"><div><h2 id="admin-management-heading">Manage Your Workspace</h2><p>Go directly to the records and settings you need.</p></div></div>
      <div className="admin-overview-groups">{groups.map(group => <Card key={group.title} padding="sm" className="admin-overview-group"><div className="admin-overview-group-heading"><StaffIcon name={group.icon} /><h3>{group.title}</h3></div><p>{group.description}</p><ul>{group.links.map(link => <li key={link.href}><Link href={link.href}><span><strong>{link.label}</strong><span>{link.note}</span></span><StaffIcon name="arrow" /></Link></li>)}</ul></Card>)}</div>
    </section>
  </div>;
}
