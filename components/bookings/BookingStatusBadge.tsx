import { humanizeBookingValue } from "@/lib/bookings/display";

const info = "bg-info-surface text-info ring-info-border";
const success = "bg-success-surface text-success ring-success-border";
const warning = "bg-warning-surface text-warning ring-warning-border";
const danger = "bg-danger-surface text-danger ring-danger-border";
const neutral = "bg-surface-warm text-muted-foreground ring-border";
const statusStyles: Record<string, string> = {
  CONFIRMED: info, DISPATCHED: info, IN_PROGRESS: info, ASSIGNED: info,
  PAID: success, COMPLETED: success, REFUNDED: success,
  PAID_AWAITING_ASSIGNMENT: info, AWAITING_PAYMENT: warning, BOOKING_REVIEW: warning, PENDING: warning, PROCESSING: warning,
  CANCELLED: neutral, EXPIRED: neutral, REJECTED: danger, FAILED: danger, BLOCKED: danger,
};

export default function BookingStatusBadge({ status }: { status: string }) {
  const styles =
    statusStyles[status.trim().toUpperCase().replaceAll(" ", "_")] ?? neutral;

  return (
    <span
      className={`inline-flex w-fit items-center rounded-full px-3 py-1 text-xs font-bold ring-1 ring-inset ${styles}`}
    >
      {humanizeBookingValue(status)}
    </span>
  );
}
