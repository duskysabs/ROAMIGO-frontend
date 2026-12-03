import type { ApplicationRole } from "@/lib/auth/roles";

export type OperationsSection = "booking" | "accounting";
export type OperationsLink = { href: string; label: string; icon: string };
export type OperationsGroup = { id: OperationsSection; label: string; links: OperationsLink[] };

const groups: OperationsGroup[] = [
  { id: "booking", label: "Booking", links: [
    { href: "/staff", label: "Overview", icon: "dashboard" },
    { href: "/staff/bookings", label: "Bookings", icon: "bookings" },
    { href: "/staff/calendar", label: "Calendar", icon: "calendar" },
    { href: "/staff/fleet", label: "Fleet Availability", icon: "fleet" },
    { href: "/staff/turnarounds", label: "Post-trip checks", icon: "fleet" },
    { href: "/staff/customers", label: "Customer Records", icon: "customers" },
    { href: "/staff/reports", label: "Booking Reports", icon: "reports" },
    { href: "/staff/notifications", label: "Notifications", icon: "notifications" },
  ] },
  { id: "accounting", label: "Accounting", links: [
    { href: "/accounting", label: "Overview", icon: "dashboard" },
    { href: "/accounting/payments", label: "Payments", icon: "payments" },
    { href: "/accounting/deadlines", label: "Payment Deadlines", icon: "calendar" },
    { href: "/accounting/assignments", label: "Assignments", icon: "fleet" },
    { href: "/accounting/receivables", label: "Accounts Receivable", icon: "payments" },
    { href: "/accounting/refunds", label: "Refunds", icon: "payments" },
    { href: "/accounting/customers", label: "Customer Accounts", icon: "customers" },
    { href: "/accounting/reports", label: "Accounting Reports", icon: "reports" },
    { href: "/accounting/notifications", label: "Notifications", icon: "notifications" },
  ] },
];

export function operationsNavigation(role: ApplicationRole | null): OperationsGroup[] {
  return role === "STAFF" || role === "ADMIN" ? groups : [];
}

export function isOperationsLinkActive(pathname: string, href: string): boolean {
  if (href === "/staff" || href === "/accounting") return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}
