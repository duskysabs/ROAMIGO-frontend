import Button from "@/components/ui/button";
import type { CustomTripDraft, TripStep, VehicleTypeOption } from "@/lib/bookings/types";
import { manilaDateTime } from "@/lib/bookings/advance-policy";
import RouteLocationIcon from "./RouteLocationIcon";
import type { ReactNode } from "react";

function formatDate(value: string, useManilaTime: boolean) {
  return new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeStyle: "short", hour12: true, ...(useManilaTime ? { timeZone: "Asia/Manila" } : {}) }).format(useManilaTime ? manilaDateTime(value) : new Date(value));
}

export default function TripReviewStep({ draft, vehicleTypes, onEdit, disabled = false, useManilaTime = false, fixedRoute = false, map }: {
  draft: CustomTripDraft;
  vehicleTypes: readonly VehicleTypeOption[];
  onEdit: (step: Exclude<TripStep, "review">) => void;
  disabled?: boolean;
  useManilaTime?: boolean;
  fixedRoute?: boolean;
  map?: ReactNode;
}) {
  const stops = [draft.pickup, ...draft.additionalStops, draft.dropoff];
  const category = vehicleTypes.find((type) => type.id === draft.vehicleTypeId);
  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-border p-5">
        <div className="flex items-center justify-between gap-4">
          <h3 className="font-semibold">Trip Details</h3>
          <Button type="button" disabled={disabled} variant="outline" size="lg" onClick={() => onEdit("details")}>Edit details</Button>
        </div>
        <dl className="mt-5 grid gap-5 text-base sm:grid-cols-2">
          {[
            [useManilaTime ? "Departure (Philippine time, UTC+8)" : "Departure", formatDate(draft.startDatetime, useManilaTime)],
            [useManilaTime ? "Return (Philippine time, UTC+8)" : "Return", formatDate(draft.endDatetime, useManilaTime)],
            ["Passengers", String(draft.passengerCount)],
            ["Vehicle category", category?.name ?? "Selection pending"],
          ].map(([label, value]) => (
            <div key={label}><dt className="text-muted-foreground">{label}</dt><dd className="mt-1 font-medium">{value}</dd></div>
          ))}
        </dl>
      </section>
      <section className="rounded-xl border border-border p-5">
        <div className="flex items-center justify-between gap-4">
          <h3 className="font-semibold">{fixedRoute ? "Fixed package itinerary" : "Your Route"}</h3>
          <Button type="button" disabled={disabled} variant="outline" size="lg" onClick={() => onEdit("route")}>Edit route</Button>
        </div>
        {map}
        {fixedRoute && <p className="mt-4 text-base text-muted-foreground">Your requested pickup / drop-off point is listed in the notes below for Staff to confirm. This itinerary and quotation exclude any unconfirmed transfer.</p>}
        <ol className="mt-5 space-y-5">
          {stops.map((stop, index) => (
            <li key={stop.id} className="flex gap-3">
              <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center text-base font-semibold text-primary">{index === 0 ? <RouteLocationIcon kind="pickup" className="h-6 w-6" /> : index === stops.length - 1 ? <RouteLocationIcon kind="dropoff" className="h-6 w-6 text-foreground" /> : index}</span>
              <div className="min-w-0 text-base leading-relaxed">
                <p className="font-semibold text-primary">{fixedRoute ? `Package stop ${index + 1}` : index === 0 ? "Pickup" : index === stops.length - 1 ? "Drop-off" : `Stop ${index}`}</p>
                <p className="mt-1 break-words font-medium">{stop.location?.formattedAddress ?? stop.searchText.trim()}</p>
                {stop.activity.trim() && <p className="mt-1 break-words text-muted-foreground">{stop.activity}</p>}
                {stop.plannedStopMinutes !== null && <p className="mt-1 text-muted-foreground">{stop.plannedStopMinutes} minutes</p>}
                {!stop.location && <p className="mt-1 text-base text-muted-foreground">Location verification pending</p>}
              </div>
            </li>
          ))}
        </ol>
        {draft.notes.trim() && <div className="mt-5 border-t border-border pt-4 text-base"><p className="font-semibold">Notes</p><p className="mt-2 whitespace-pre-wrap break-words text-muted-foreground">{draft.notes}</p></div>}
      </section>
      <aside role="status" className="rounded-xl border border-primary/20 bg-surface-warm p-5 text-base">
        <p className="font-semibold">Before You Submit</p>
        <p className="mt-2 leading-relaxed text-muted-foreground">A quote does not reserve a vehicle or driver. Payment and final assignment are handled separately after submission.</p>
      </aside>
    </div>
  );
}
