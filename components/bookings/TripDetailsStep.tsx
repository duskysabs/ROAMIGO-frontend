import TripDateTimeRow from "./TripDateTimeRow";
import PassengerCounter from "./PassengerCounter";
import VehicleCategorySelector from "./VehicleCategorySelector";
import Card from "@/components/ui/card";
import type { CustomTripDraft, TripErrors, VehicleTypeOption } from "@/lib/bookings/types";
import { earliestBookingDateValue } from "@/lib/bookings/schedule";
import { returnScheduleError } from "@/lib/bookings/calendar";

export default function TripDetailsStep({ draft, errors, vehicleTypes, onChange, minimumDepartureDate, durationMinutes }: {
  draft: CustomTripDraft;
  errors: TripErrors;
  vehicleTypes: readonly VehicleTypeOption[];
  onChange: (draft: CustomTripDraft) => void;
  minimumDepartureDate?: string;
  durationMinutes?: number;
}) {
  const minimumBookingDate = minimumDepartureDate ?? earliestBookingDateValue();

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <TripDateTimeRow
          id="startDatetime"
          label="Departure"
          value={draft.startDatetime}
          minDate={minimumBookingDate}
          error={errors.startDatetime}
          onChange={(startDatetime) => onChange({ ...draft, startDatetime })}
        />
        {durationMinutes === undefined ? <TripDateTimeRow
          id="endDatetime"
          label="Return"
          value={draft.endDatetime}
          minDate={draft.startDatetime.split("T")[0] > minimumBookingDate ? draft.startDatetime.split("T")[0] : minimumBookingDate}
          error={returnScheduleError(draft.startDatetime, draft.endDatetime) ?? errors.endDatetime}
          onChange={(endDatetime) => onChange({ ...draft, endDatetime })}
        /> : <Card padding="sm">
          <p className="text-sm font-semibold text-foreground">Return</p>
          <p className="mt-3 text-sm text-muted-foreground">The package lasts approximately {durationMinutes} minutes. Your estimated return is calculated from departure.</p>
          {draft.endDatetime && <p className="mt-3 font-semibold">{new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }).format(new Date(`${draft.endDatetime}Z`))}</p>}
        </Card>}
      </div>
      <div className="grid items-start gap-6">
        <PassengerCounter value={draft.passengerCount ?? 1} error={errors.passengerCount}
          onChange={(passengerCount) => onChange({ ...draft, passengerCount })} />
        <VehicleCategorySelector id="trip-vehicle" vehicleTypes={vehicleTypes} value={draft.vehicleTypeId}
          passengerCount={draft.passengerCount} error={errors.vehicleTypeId}
          onChange={vehicleTypeId => onChange({ ...draft, vehicleTypeId })} />
      </div>
      <p className="text-sm text-muted-foreground">Bookings remain subject to availability and confirmation.{!minimumDepartureDate && " Times use your device's local time zone."}</p>
    </div>
  );
}
