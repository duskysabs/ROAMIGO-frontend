import { ROUTE_ICON_PATHS } from "@/lib/bookings/route-icons";

export default function RouteLocationIcon({ kind, className = "h-5 w-5" }: { kind: keyof typeof ROUTE_ICON_PATHS; className?: string }) {
  return <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className}><path d={ROUTE_ICON_PATHS[kind]} /></svg>;
}
