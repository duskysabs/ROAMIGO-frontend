import type { ApplicationRole } from "@/lib/auth/roles";

export type OperationsSection = "administration" | "booking" | "accounting";
export type OperationsLink = { href: string; label: string; icon: string };
export type OperationsGroup = { id: OperationsSection; label: string; links: OperationsLink[] };

const administrationGroup: OperationsGroup = {
  id: "administration", label: "Administration", links: [
    { href: "/admin", label: "Overview", icon: "dashboard" },
    { href: "/admin/payment-policy", label: "Payment Policy", icon: "payments" },
    { href: "/admin/booking-policy", label: "Booking Notice Policy", icon: "calendar" },
    { href: "/admin/staff", label: "Staff", icon: "customers" },
    { href: "/admin/vehicles", label: "Vehicles", icon: "fleet" },
    { href: "/admin/vehicle-types", label: "Vehicle Categories", icon: "fleet" },
    { href: "/admin/drivers", label: "Drivers", icon: "customers" },
    { href: "/admin/packages", label: "Tour Packages", icon: "bookings" },
    { href: "/admin/pricing", label: "Pricing", icon: "reports" },
    { href: "/admin/integrations", label: "Integrations", icon: "reports" },
  ],
};

const groups: OperationsGroup[] = [
  { id: "booking", label: "Booking", links: [
    { href: "/staff", label: "Overview", icon: "dashboard" },
    { href: "/staff/bookings", label: "Bookings", icon: "bookings" },
    { href: "/staff/fleet", label: "Fleet Availability", icon: "fleet" },
    { href: "/staff/customers", label: "Customer Records", icon: "customers" },
    { href: "/staff/reports", label: "Reports", icon: "reports" },
  ] },
  { id: "accounting", label: "Accounting", links: [
    { href: "/accounting", label: "Overview", icon: "dashboard" },
    { href: "/accounting/payments", label: "Payments", icon: "payments" },
    { href: "/accounting/assignments", label: "Allocation & recovery", icon: "fleet" },
    { href: "/accounting/refunds", label: "Refunds", icon: "payments" },
  ] },
];

export function operationsNavigation(role: ApplicationRole | null): OperationsGroup[] {
  return role === "ADMIN" ? [administrationGroup, ...groups] : role === "STAFF" ? groups : [];
}

export function isOperationsLinkActive(pathname: string, href: string): boolean {
  if (href === "/admin" || href === "/staff" || href === "/accounting") return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

export const operationsInboxHref = "/staff/notifications";
