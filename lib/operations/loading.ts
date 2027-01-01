import type { WorkspaceSkeletonVariant } from "@/components/staff/WorkspaceSkeleton";

export function workspaceLoadingVariant(path: string): WorkspaceSkeletonVariant {
  if (path === "/admin" || path === "/staff" || path === "/accounting") return "dashboard";
  if (["/admin/staff", "/admin/vehicles", "/admin/drivers"].includes(path)) return "table";
  if (path === "/admin/payment-policy" || path === "/admin/booking-policy") return "policy";
  if (path.endsWith("/profile") || path.endsWith("/bookings/new")) return "form";
  if (/^\/staff\/bookings\/[^/]+$/.test(path)) return "detail";
  if (path.endsWith("/calendar")) return "calendar";
  if (path.endsWith("/reports")) return "report";
  if (path.endsWith("/help")) return "lines";
  return path.startsWith("/admin/") ? "cards" : "table";
}
