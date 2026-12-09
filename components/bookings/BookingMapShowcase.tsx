"use client";

import { useState } from "react";
import Button from "@/components/ui/button";
import BookingMapPreview from "./BookingMapPreview";
import { routeMapPins, type MapPin, type MapRoute } from "@/lib/bookings/route-map";
import type { PreviewState } from "@/lib/bookings/route-preview";

const exampleRoute: MapRoute = {
  stops: [
    { placeId: "showcase-pickup", formattedAddress: "Cebu pickup (illustrative example)", locationName: "Example pickup", latitude: 10.3157, longitude: 123.8854, serviceArea: "CEBU_PH" },
    { placeId: "showcase-stop", formattedAddress: "Cebu intermediate stop (illustrative example)", locationName: "Example stop", latitude: 10.3203, longitude: 123.8910, serviceArea: "CEBU_PH" },
    { placeId: "showcase-dropoff", formattedAddress: "Cebu destination (illustrative example)", locationName: "Example drop-off", latitude: 10.3270, longitude: 123.9000, serviceArea: "CEBU_PH" },
  ],
  totalDistanceKm: "3.20", estimatedDurationMinutes: 15,
  geometry: { type: "MultiLineString", coordinates: [
    [[123.8854, 10.3157], [123.8870, 10.3159], [123.8890, 10.3180], [123.8910, 10.3203]],
    [[123.8910, 10.3203], [123.8930, 10.3230], [123.8980, 10.3250], [123.9000, 10.3270]],
  ] },
};

export default function BookingMapShowcase() {
  const [phase, setPhase] = useState<PreviewState["phase"]>("empty");
  const pins: MapPin[] = phase === "empty" ? [] : phase === "incomplete" ? routeMapPins(exampleRoute).slice(0, 1) : routeMapPins(exampleRoute);
  return <div className="max-w-2xl space-y-4">
    <p className="text-sm text-muted-foreground">Synthetic map examples only. This sample line and its metrics are illustrative, not a calculated driving route. The booking form uses backend-returned geometry.</p>
    <div className="flex flex-wrap gap-2" aria-label="Map preview states">
      {(["empty", "incomplete", "loading", "ready", "error"] as const).map(state => <Button type="button" key={state} variant={phase === state ? "primary" : "outline"} size="sm" aria-pressed={phase === state} onClick={() => setPhase(state)}>{state === "empty" ? "No locations" : state === "incomplete" ? "Pickup only" : state === "ready" ? "Example route" : state === "loading" ? "Loading" : "Failure"}</Button>)}
    </div>
    <BookingMapPreview pins={pins} route={phase === "ready" ? exampleRoute : null} phase={phase} message="The example route could not be loaded. Retry keeps the selected locations." onRetry={() => setPhase("ready")} />
  </div>;
}
