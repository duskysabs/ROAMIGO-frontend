import Alert from "@/components/ui/alert";
import Button from "@/components/ui/button";
import { formatAdvanceDeparture, type BookingAdvancePolicy } from "@/lib/bookings/advance-policy";

export default function BookingAdvanceNotice({ policy, loading, error, onRetry }: {
  policy: BookingAdvancePolicy | null; loading: boolean; error: string; onRetry: () => void;
}) {
  if (loading) return <Alert className="mb-6" title="Checking booking dates">Finding the earliest date you can travel...</Alert>;
  if (error) return <Alert variant="warning" className="mb-6" title="Booking dates are temporarily unavailable">
    <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
      <p>Your trip details are still here. Please try again in a moment.</p>
      <Button type="button" variant="outline" size="sm" className="shrink-0" onClick={onRetry}>Try again</Button>
    </div>
  </Alert>;
  return policy ? <Alert className="mb-6">
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-5">
      <div>
        <p className="font-semibold text-foreground">Please book at least {policy.minimumAdvanceDays} {policy.minimumAdvanceDays === 1 ? "day" : "days"} ahead</p>
        <p className="mt-1 text-xs leading-5 text-muted-foreground">All trip times are in Philippine time (UTC+8).</p>
      </div>
      <div className="border-t border-primary/15 pt-3 sm:shrink-0 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-5">
        <p className="text-xs text-muted-foreground">Earliest departure</p>
        <p className="mt-1 font-semibold text-primary"><time dateTime={policy.earliestDepartureDate}>{formatAdvanceDeparture(policy.earliestDepartureDate)}</time></p>
      </div>
    </div>
  </Alert> : null;
}
