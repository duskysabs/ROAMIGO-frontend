import Alert from "@/components/ui/alert";
import type { VehicleTypeOption } from "@/lib/bookings/types";
import VehicleCategoryIcon, { vehicleCategoryLabel } from "./VehicleCategoryIcon";

type Props = {
  id: string;
  vehicleTypes: readonly VehicleTypeOption[];
  value: string;
  passengerCount: number | null;
  error?: string;
  onChange: (id: string) => void;
};

export default function VehicleCategorySelector({ id, vehicleTypes, value, passengerCount, error, onChange }: Props) {
  const passengers = passengerCount ?? 1;
  const selected = vehicleTypes.find(type => type.id === value);
  const noFit = vehicleTypes.length > 0 && vehicleTypes.every(type => type.maximumPassengerCapacity < passengers);
  const selectionError = error || (value && !selected ? "Choose a vehicle category again." : undefined);
  const capacityWarning = noFit ? "None of these vehicles can seat your group. Contact us to discuss your trip."
    : selected && selected.maximumPassengerCapacity < passengers ? "Your group needs more seats. Choose another vehicle category." : undefined;
  const describedBy = [id + "-hint", selectionError ? id + "-error" : "", capacityWarning ? id + "-capacity" : ""].filter(Boolean).join(" ");

  return <fieldset aria-describedby={describedBy} className="min-w-0">
    <legend className="text-base font-semibold text-foreground">Choose Your Vehicle</legend>
    <p id={id + "-hint"} className="mt-1 text-base leading-6 text-muted-foreground">Choose a category for your group. Availability is checked with your quote.</p>
    {!vehicleTypes.length ? <Alert variant="warning" className="mt-3">No vehicle categories are currently offered. Please try again later.</Alert> : <div className="mt-3 grid gap-3 sm:grid-cols-2">
      {vehicleTypes.map((type, index) => {
        const checked = value === type.id;
        const tooSmall = type.maximumPassengerCapacity < passengers;
        const optionId = id + "-" + index;
        return <label key={type.id} htmlFor={optionId} className={`flex min-h-28 min-w-0 items-center gap-3 rounded-xl border p-4 transition focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary ${tooSmall ? "cursor-not-allowed border-border bg-surface-warm/50" : checked ? "cursor-pointer border-primary bg-surface-warm ring-2 ring-primary/15" : "cursor-pointer border-border bg-background hover:border-primary/50"}`}>
          <span className={`flex h-14 w-16 shrink-0 items-center justify-center ${tooSmall ? "text-muted-foreground" : "text-primary"}`}><VehicleCategoryIcon name={type.name} /></span>
          <span className="min-w-0 flex-1">
            <span id={optionId + "-label"} className="block text-lg font-semibold text-foreground">{vehicleCategoryLabel(type.name)}</span>
            <span id={optionId + "-capacity"} className="mt-1 block text-base text-muted-foreground">Up to {type.maximumPassengerCapacity} {type.maximumPassengerCapacity === 1 ? "passenger" : "passengers"}</span>
            {tooSmall && <span className="mt-1 block text-sm font-semibold text-warning">Too small for your group</span>}
          </span>
          <input id={optionId} name={id} type="radio" value={type.id} checked={checked} disabled={tooSmall}
            aria-labelledby={optionId + "-label"} aria-describedby={optionId + "-capacity " + describedBy}
            onChange={event => { if (event.currentTarget.checked && !tooSmall) onChange(type.id); }}
            className="h-5 w-5 shrink-0 accent-primary disabled:cursor-not-allowed" />
        </label>;
      })}
    </div>}
    {capacityWarning && <Alert id={id + "-capacity"} variant="warning" className="mt-3">{capacityWarning}</Alert>}
    {selectionError && <p id={id + "-error"} role="alert" className="mt-2 text-base text-danger">{selectionError}</p>}
  </fieldset>;
}
