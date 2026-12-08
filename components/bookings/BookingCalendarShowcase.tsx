"use client";

import { useState } from "react";
import TripDatePicker from "./TripDatePicker";
import TripDateTimeRow from "./TripDateTimeRow";
import { returnScheduleError } from "@/lib/bookings/calendar";

export default function BookingCalendarShowcase() {
  const [departure, setDeparture] = useState("2026-12-11T09:00");
  const [arrival, setArrival] = useState("2026-12-12T17:00");
  const [birth, setBirth] = useState("");
  return <div className="space-y-6">
    <p className="text-sm text-muted-foreground">Example booking dates start December 11, 2026. Move departure after return to see the inline warning. Use arrow keys within a calendar, Enter to select, and Escape to close.</p>
    <div className="grid gap-4 sm:grid-cols-2">
      <TripDateTimeRow id="example-departure" label="Departure" value={departure} minDate="2026-12-11" onChange={setDeparture} />
      <TripDateTimeRow id="example-return" label="Return" value={arrival} minDate={departure.split("T")[0] || "2026-12-11"} error={returnScheduleError(departure, arrival)} onChange={setArrival} />
    </div>
    <div className="max-w-xs">
      <p className="mb-2 text-sm font-semibold">Birth date (existing month and year controls)</p>
      <TripDatePicker id="example-birth" label="Birth date" value={birth} min="1900-01-01" max="2026-12-08" initialMonth="2000-01-01" showYearSelect showLabel={false} onChange={setBirth} />
    </div>
  </div>;
}
