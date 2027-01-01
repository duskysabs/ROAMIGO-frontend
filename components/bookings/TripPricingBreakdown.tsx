import { formatCurrency, formatDuration } from "@/lib/bookings/display";
import type { TripPricingBreakdown as PricingBreakdown } from "@/lib/bookings/integration";

export default function TripPricingBreakdown({ breakdown }: { breakdown: PricingBreakdown }) {
  return <div className="mt-4 border-t border-border pt-4 text-sm">
    <h4 className="font-semibold">How your price is calculated</h4>
    <p className="mt-2 text-muted-foreground">Base price includes {breakdown.includedDistanceKm} km and {formatDuration(breakdown.includedMinutes)}. Your requested schedule reserves {formatDuration(breakdown.reservedMinutes)}, including driving and waiting.</p>
    <dl className="mt-3 space-y-3">
      <div className="flex justify-between gap-4"><dt>Base price</dt><dd className="shrink-0 tabular-nums">{formatCurrency(Number(breakdown.basePrice))}</dd></div>
      <div className="flex justify-between gap-4"><dt>Extra {breakdown.excessDistanceKm} km × {formatCurrency(Number(breakdown.ratePerKm))}/km</dt><dd className="shrink-0 tabular-nums">{formatCurrency(Number(breakdown.distanceCharge))}</dd></div>
      <div className="flex justify-between gap-4"><dt>Extra {breakdown.excessMinutes} minutes at {formatCurrency(Number(breakdown.ratePerHour))}/hour</dt><dd className="shrink-0 tabular-nums">{formatCurrency(Number(breakdown.timeCharge))}</dd></div>
      {Number(breakdown.minimumFareAdjustment) > 0 && <div className="flex justify-between gap-4"><dt>Adjustment to minimum fare</dt><dd className="shrink-0 tabular-nums">{formatCurrency(Number(breakdown.minimumFareAdjustment))}</dd></div>}
      <div className="flex justify-between gap-4 border-t border-border pt-3 font-semibold"><dt>Trip service total</dt><dd className="shrink-0 tabular-nums">{formatCurrency(Number(breakdown.total))}</dd></div>
    </dl>
    <p className="mt-3 text-xs leading-5 text-muted-foreground">Extra time is prorated by the minute. Tolls, parking and other separately agreed charges are excluded from this trip service quotation.</p>
  </div>;
}
