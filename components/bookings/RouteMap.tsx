"use client";

import { isCebuCoordinate, type MapPin } from "@/lib/bookings/route-map";
import BookingMapCanvas from "./BookingMapCanvas";

export type MapStop = { latitude: number; longitude: number; locationName: string; formattedAddress?: string };

export default function RouteMap({ stops }: { stops: MapStop[] }) {
  const pins: MapPin[] = stops.filter(isCebuCoordinate).map((stop, index, validStops) => ({
    ...stop,
    placeId: `saved-stop-${index}`,
    formattedAddress: stop.formattedAddress ?? stop.locationName,
    label: `Stop ${index + 1}`,
    symbol: String(index + 1),
    kind: index === 0 ? "pickup" : index === validStops.length - 1 ? "dropoff" : "stop",
  }));
  return <div className="mt-5 space-y-3">
    {pins.length ? <BookingMapCanvas pins={pins} route={null} /> : <p role="status" className="text-sm text-muted-foreground">Map coordinates are unavailable. Your ordered locations are listed below.</p>}
    <p className="text-xs leading-5 text-muted-foreground">Markers show your planned stop locations in order. This is not live vehicle tracking or a road directions preview.</p>
  </div>;
}
