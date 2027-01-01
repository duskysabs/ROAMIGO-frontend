import Button from "@/components/ui/button";
import Card from "@/components/ui/card";
import type { CustomTripDraft, TripStep, VehicleTypeOption } from "@/lib/bookings/types";
import { manilaDateTime } from "@/lib/bookings/advance-policy";
import RouteLocationIcon from "./RouteLocationIcon";
import { vehicleCategoryLabel } from "./VehicleCategoryIcon";
import type { ReactNode } from "react";

function formatDate(value: string, useManilaTime: boolean) {
  const date = useManilaTime ? manilaDateTime(value) : new Date(value);
  if (!Number.isFinite(date.getTime())) return { date: "Not set", time: "" };
  const zone = useManilaTime ? { timeZone: "Asia/Manila" } : {};
  return {
    date: new Intl.DateTimeFormat("en-GB", { dateStyle: "long", ...zone }).format(date),
    time: new Intl.DateTimeFormat("en-GB", { timeStyle: "short", hour12: true, ...zone }).format(date),
  };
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
    <div className="min-w-0 space-y-5">
      <Card padding="sm" role="region" aria-label="Trip details" className="sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <h3 className="text-lg font-semibold">Trip Details</h3>
          <Button type="button" disabled={disabled} variant="quiet" className="shrink-0" onClick={() => onEdit("details")}>Edit details</Button>
        </div>
        <p className="mt-1 text-sm leading-6 text-muted-foreground">{useManilaTime ? "All times in Philippine time (UTC+8)." : "Times use your device's local time zone."}</p>
        <dl className="mt-4 divide-y divide-border text-base">
          {[
            { label: "Departure", value: formatDate(draft.startDatetime, useManilaTime) },
            { label: "Return", value: formatDate(draft.endDatetime, useManilaTime) },
          ].map(({ label, value }) => (
            <div key={label} className="grid min-w-0 gap-1 py-3 first:pt-0 last:pb-0 sm:grid-cols-[6rem_minmax(0,1fr)] sm:gap-4"><dt className="text-sm text-muted-foreground sm:pt-0.5">{label}</dt><dd className="min-w-0"><span className="block font-semibold">{value.date}</span><span className="mt-1 block text-muted-foreground">{value.time}</span></dd></div>
          ))}
        </dl>
        <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-border pt-4 text-base">
          <div className="min-w-0"><dt className="text-sm text-muted-foreground">Passengers</dt><dd className="mt-1 font-semibold">{draft.passengerCount ?? "Not set"}</dd></div>
          <div className="min-w-0"><dt className="text-sm text-muted-foreground">Vehicle</dt><dd className="mt-1 break-words font-semibold">{category ? vehicleCategoryLabel(category.name) : "Selection pending"}</dd></div>
        </dl>
      </Card>
      <Card padding="sm" role="region" aria-label={fixedRoute ? "Fixed package itinerary" : "Your route"} className="sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <h3 className="text-lg font-semibold">{fixedRoute ? "Fixed package itinerary" : "Your Route"}</h3>
          <Button type="button" disabled={disabled} variant="quiet" className="shrink-0" onClick={() => onEdit("route")}>{fixedRoute ? "Edit meeting point" : "Edit route"}</Button>
        </div>
        {map}
        {fixedRoute && <p className="mt-4 text-base text-muted-foreground">Your requested pickup / drop-off point is listed in the notes below for Staff to confirm. This itinerary and quotation exclude any unconfirmed transfer.</p>}
        <ol className="mt-4 divide-y divide-border">
          {stops.map((stop, index) => {
            const label = fixedRoute ? `Package stop ${index + 1}` : index === 0 ? "Pickup" : index === stops.length - 1 ? "Drop-off" : `Stop ${index}`;
            const address = stop.location?.formattedAddress ?? stop.searchText.trim();
            const name = stop.location?.locationName.split(",")[0].trim() || address || "Location not selected";
            return <li key={stop.id} className="flex gap-3 py-4 first:pt-0 last:pb-0">
              <span aria-hidden="true" className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center text-base font-semibold text-primary">{index === 0 ? <RouteLocationIcon kind="pickup" className="h-6 w-6" /> : index === stops.length - 1 ? <RouteLocationIcon kind="dropoff" className="h-6 w-6 text-foreground" /> : index}</span>
              <div className="min-w-0 flex-1 text-base leading-relaxed">
                <p className="text-sm font-medium text-muted-foreground">{label}</p>
                <p className="mt-0.5 break-words font-semibold">{name}</p>
                {address && address !== name && <details className="mt-1 text-sm text-muted-foreground"><summary aria-label={`Full address for ${label.toLowerCase()}: ${name}`} className="min-h-11 cursor-pointer rounded-lg py-2.5 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-primary">Full address</summary><p className="break-words pb-2 text-base leading-relaxed">{address}</p></details>}
                {stop.activity.trim() && <p className="mt-1 break-words text-sm text-muted-foreground">Activity: {stop.activity}</p>}
                {fixedRoute && stop.plannedStopMinutes !== null && <p className="mt-1 text-sm text-muted-foreground">Planned stop: {stop.plannedStopMinutes} minutes</p>}
                {!stop.location && <p className="mt-1 text-sm text-muted-foreground">Location verification pending</p>}
              </div>
            </li>;
          })}
        </ol>
        {draft.notes.trim() && <div className="mt-5 border-t border-border pt-4 text-base"><p className="font-semibold">Notes</p><p className="mt-2 whitespace-pre-wrap break-words text-muted-foreground">{draft.notes}</p></div>}
      </Card>
    </div>
  );
}
