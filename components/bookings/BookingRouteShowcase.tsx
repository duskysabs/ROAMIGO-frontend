"use client";

import { useState } from "react";
import Button from "@/components/ui/button";
import { createEmptyTripDraft, createTripStop, type CustomTripDraft, type TripLocation } from "@/lib/bookings/types";
import { draftMapPins } from "@/lib/bookings/route-map";
import TripRouteStep from "./TripRouteStep";
import BookingMapPreview from "./BookingMapPreview";

const locations: TripLocation[] = [
  { placeId: "demo-pickup", locationName: "Example Cebu hotel", formattedAddress: "Example Cebu hotel, a longer street address shown in full, Cebu City, Cebu, Philippines (illustrative)", latitude: 10.3157, longitude: 123.8854, serviceArea: "CEBU_PH" },
  { placeId: "demo-stop", locationName: "Example Cebu attraction", formattedAddress: "Example Cebu attraction, Cebu City, Cebu, Philippines (illustrative)", latitude: 10.32, longitude: 123.89, serviceArea: "CEBU_PH" },
  { placeId: "demo-dropoff", locationName: "Example final destination", formattedAddress: "Example final destination, Cebu City, Cebu, Philippines (illustrative)", latitude: 10.33, longitude: 123.9, serviceArea: "CEBU_PH" },
];
function initialDraft(): CustomTripDraft {
  const selected = (id: string, location: TripLocation) => ({ ...createTripStop(id), location, searchText: location.formattedAddress });
  return { ...createEmptyTripDraft(), pickup: selected("demo-pickup", locations[0]),
    additionalStops: [selected("demo-stop", locations[1])], dropoff: selected("demo-dropoff", locations[2]) };
}
const search = async () => locations;

export default function BookingRouteShowcase() {
  const [draft, setDraft] = useState(initialDraft);
  const [showError, setShowError] = useState(false);
  return <div className="space-y-5">
    <p className="text-base leading-relaxed text-muted-foreground">Illustrative locations only. Search uses local examples and does not call the location or routing service. Map tiles still load from the configured provider.</p>
    <div className="flex flex-wrap gap-3">
      <Button type="button" variant="outline" onClick={() => { setDraft(initialDraft()); setShowError(false); }}>Reset example</Button>
      <Button type="button" variant="quiet" aria-pressed={showError} onClick={() => setShowError(value => !value)}>Toggle stop-details error</Button>
    </div>
    <TripRouteStep draft={draft} errors={showError && draft.additionalStops[0] ? { [`${draft.additionalStops[0].id}-activity`]: "Use 255 characters or fewer for the activity." } : {}}
      onChange={setDraft} search={search}
      map={<BookingMapPreview pins={draftMapPins(draft)} route={null} phase="empty" />} />
  </div>;
}
