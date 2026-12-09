import Button from "@/components/ui/button";
import type { ReactNode } from "react";
import LocationField, { type LocationSearch } from "./LocationField";
import RouteLocationIcon from "./RouteLocationIcon";
import TripField, { tripInputClass } from "./TripField";
import { createTripStop, type CustomTripDraft, type TripErrors, type TripStopDraft } from "@/lib/bookings/types";

export default function TripRouteStep({ draft, errors, onChange, map, search }: {
  draft: CustomTripDraft;
  errors: TripErrors;
  onChange: (draft: CustomTripDraft) => void;
  map?: ReactNode;
  search?: LocationSearch;
}) {
  function updateStop(updated: TripStopDraft) {
    onChange({ ...draft, additionalStops: draft.additionalStops.map((stop) => stop.id === updated.id ? updated : stop) });
  }

  return (
    <div className="space-y-7">
      <div className={map ? "grid items-start gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]" : ""}>
      <div className="relative min-w-0 space-y-5">
        <span aria-hidden="true" className="absolute bottom-6 left-4 top-6 w-px bg-border" />

        <div className="relative grid grid-cols-[2rem_minmax(0,1fr)] gap-4">
          <span aria-hidden="true" className="mt-7 flex h-8 w-8 items-center justify-center bg-background text-primary">
            <RouteLocationIcon kind="pickup" className="h-6 w-6" />
          </span>
          <LocationField stop={draft.pickup} label="Where should we pick you up?" placeholder="Search a hotel, airport or address"
            error={errors.pickup} search={search} onChange={(pickup) => onChange({ ...draft, pickup })} />
        </div>

        {draft.additionalStops.map((stop, index) => (
          <div key={stop.id} className="relative grid grid-cols-[2rem_minmax(0,1fr)] gap-4">
            <span aria-hidden="true" className="mt-7 flex h-8 w-8 items-center justify-center rounded-full border border-primary bg-background text-xs font-bold text-primary ring-4 ring-background">{index + 1}</span>
            <fieldset className="rounded-xl border border-border bg-surface-warm/30 p-4 sm:p-5">
              <legend className="sr-only">Stop {index + 1}</legend>
              <div className="flex items-start justify-between gap-4">
                <p className="py-3 text-base font-semibold text-primary">Stop {index + 1}</p>
                <Button type="button" variant="quiet" size="lg"
                  aria-label={`Remove stop ${index + 1}`}
                  onClick={() => onChange({ ...draft, additionalStops: draft.additionalStops.filter((item) => item.id !== stop.id) })}>
                  Remove
                </Button>
              </div>
              <div className="mt-3 space-y-4">
                <LocationField stop={stop} label="Where would you like to stop?" placeholder="Search an attraction or address"
                  error={errors[stop.id]} search={search} onChange={updateStop} />
                <details className="border-t border-border pt-2" open={errors[`${stop.id}-activity`] || errors[`${stop.id}-minutes`] ? true : undefined}>
                  <summary className="min-h-12 cursor-pointer rounded-lg py-3 text-base font-semibold text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">{stop.activity.trim() || stop.plannedStopMinutes !== null ? "Stop details (optional)" : "Add stop details (optional)"}</summary>
                  <div className="mt-2 grid gap-4">
                  <TripField id={`${stop.id}-activity`} label="Activity (optional)" error={errors[`${stop.id}-activity`]} readable>
                    <input id={`${stop.id}-activity`} maxLength={255} value={stop.activity} className={`${tripInputClass} text-base!`}
                      placeholder="For example, lunch or sightseeing"
                      aria-invalid={Boolean(errors[`${stop.id}-activity`])}
                      aria-describedby={errors[`${stop.id}-activity`] ? `${stop.id}-activity-error` : undefined}
                      onChange={(event) => updateStop({ ...stop, activity: event.target.value })} />
                  </TripField>
                  <TripField id={`${stop.id}-minutes`} label="Time at this stop, in minutes (optional)" error={errors[`${stop.id}-minutes`]} readable>
                    <input id={`${stop.id}-minutes`} type="number" min={0} max={1440} step={1} inputMode="numeric"
                      value={stop.plannedStopMinutes ?? ""} className={`${tripInputClass} text-base!`}
                      placeholder="Minutes"
                      aria-invalid={Boolean(errors[`${stop.id}-minutes`])}
                      aria-describedby={errors[`${stop.id}-minutes`] ? `${stop.id}-minutes-error` : undefined}
                      onChange={(event) => updateStop({ ...stop, plannedStopMinutes: event.target.value === "" ? null : Number(event.target.value) })} />
                  </TripField>
                  </div>
                  <p className="mt-3 text-base leading-relaxed text-muted-foreground">These details are saved as notes. They do not change the estimated driving time.</p>
                </details>
              </div>
            </fieldset>
          </div>
        ))}

        <div className="relative grid grid-cols-[2rem_minmax(0,1fr)] gap-4">
          <span aria-hidden="true" className="mt-5 h-8 w-8 bg-background ring-4 ring-background" />
          <Button type="button" variant="outline" size="lg" className="w-fit"
            disabled={draft.additionalStops.length >= 8}
            onClick={() => onChange({ ...draft, additionalStops: [...draft.additionalStops, createTripStop(crypto.randomUUID())] })}>
            + Add a stop
          </Button>
        </div>

        <div className="relative grid grid-cols-[2rem_minmax(0,1fr)] gap-4">
          <span aria-hidden="true" className="mt-7 flex h-8 w-8 items-center justify-center bg-background text-foreground">
            <RouteLocationIcon kind="dropoff" className="h-6 w-6" />
          </span>
          <LocationField stop={draft.dropoff} label="Where is your final destination?" placeholder="Search a hotel, airport or address"
            error={errors.dropoff} search={search} onChange={(dropoff) => onChange({ ...draft, dropoff })} />
        </div>
      </div>
      {map && <aside className="min-w-0">{map}</aside>}
      </div>

      <p className="text-base leading-relaxed text-muted-foreground">You can add up to 8 stops between pickup and your final destination.</p>

      <TripField id="notes" label="Trip notes (optional)" error={errors.notes} readable>
        <textarea id="notes" rows={3} maxLength={2000} value={draft.notes} className={`${tripInputClass} text-base!`}
          placeholder="Add instructions, activities, or special requests"
          aria-invalid={Boolean(errors.notes)} aria-describedby={errors.notes ? "notes-error" : "notes-count"}
          onChange={(event) => onChange({ ...draft, notes: event.target.value })} />
        <p id="notes-count" className="mt-2 text-base text-muted-foreground">{draft.notes.length}/2,000 characters</p>
      </TripField>
    </div>
  );
}
