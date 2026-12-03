import { safeInternalPathname } from "./roles";

export function safeRedirectPath(
  value: string | string[] | undefined,
  fallback = "/my-bookings",
): string {
  const candidate = Array.isArray(value) ? value[0] : value;

  const path = safeInternalPathname(candidate);
  return candidate && path && !path.startsWith("/auth/") && !path.startsWith("/api/")
    ? candidate
    : fallback;
}
