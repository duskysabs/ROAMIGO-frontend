"use client";

import { useState } from "react";
import Card from "@/components/ui/card";
import Alert from "@/components/ui/alert";
import Button from "@/components/ui/button";
import { formatDuration } from "@/lib/bookings/display";
import type { MapPin, MapRoute } from "@/lib/bookings/route-map";
import type { PreviewState } from "@/lib/bookings/route-preview";
import BookingMapCanvas from "./BookingMapCanvas";
import RouteLocationIcon from "./RouteLocationIcon";
import BookingMapDialog from "./BookingMapDialog";

export default function BookingMapPreview({ pins, route, phase, message, onRetry, quoted = false, review = false }: {
  pins: MapPin[]; route: MapRoute | null; phase: PreviewState["phase"]; message?: string; onRetry?: () => void; quoted?: boolean; review?: boolean;
}) {
  const [largerMap, setLargerMap] = useState(false);
  return <Card padding="sm" className="min-w-0 space-y-4 bg-surface-warm/30" aria-label="Route map preview">
    <div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0 flex-1"><h3 className="text-lg font-semibold">{quoted ? "Quoted Route" : "Route Preview"}</h3>
      <p role="status" className="mt-1 text-base leading-relaxed text-muted-foreground">{!pins.length ? "Add pickup and drop-off to preview your route around Cebu." : phase === "incomplete" ? "Choose a location for every stop, or remove unused stops, to draw the driving route." : phase === "loading" ? "Calculating your driving route..." : phase === "error" ? "Your selected locations are shown on the map." : quoted ? "Matches the route used for your quotation." : "Your driving route, in stop order."}</p>
    </div>{review && <Button type="button" variant="outline" className="shrink-0" aria-haspopup="dialog" onClick={() => setLargerMap(true)}>Larger map</Button>}</div>
    <BookingMapCanvas pins={pins} route={route} compactControls={review} />
    {!review && <Button type="button" variant="outline" size="lg" aria-haspopup="dialog" onClick={() => setLargerMap(true)}>View larger map</Button>}
    {largerMap && <BookingMapDialog pins={pins} route={route} onClose={() => setLargerMap(false)} />}
    <ul aria-label="Map marker legend" className={`flex flex-wrap gap-x-4 gap-y-2 ${review ? "text-sm" : "text-base"} text-muted-foreground`}>
      <li className="flex items-center gap-1.5"><RouteLocationIcon kind="pickup" className="h-4 w-4 text-primary" />Pickup</li>
      {pins.some(pin => pin.kind === "stop") && <li>Numbered stops</li>}
      <li className="flex items-center gap-1.5"><RouteLocationIcon kind="dropoff" className="h-4 w-4 text-foreground" />Drop-off</li>
    </ul>
    {phase === "error" && <Alert variant="warning" className="px-3 py-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="min-w-0 flex-1 text-base leading-relaxed">{message}</p>
        {onRetry && <Button type="button" size="lg" variant="quiet" className="shrink-0" onClick={onRetry}>Retry route</Button>}
      </div>
    </Alert>}
    {route && !review && <div>
      <dl className="grid gap-4 border-t border-border pt-4 text-base sm:grid-cols-2">
        <div><dt className="text-muted-foreground">Distance</dt><dd className="mt-1 text-xl font-semibold">{route.totalDistanceKm} km</dd></div>
        <div><dt className="text-muted-foreground">Estimated driving time</dt><dd className="mt-1 break-words text-xl font-semibold">{formatDuration(route.estimatedDurationMinutes, "long")}</dd></div>
      </dl>
      <p className="mt-3 text-base leading-relaxed text-muted-foreground">Driving time does not include time spent at stops.</p>
    </div>}
    {!!pins.length && !review && <details className="border-t border-border pt-3 text-base leading-relaxed text-muted-foreground">
      <summary className="min-h-12 cursor-pointer rounded-lg py-3 font-medium text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">View selected locations ({pins.length})</summary>
      <ol className="mt-3 space-y-2" aria-label="Map locations">
        {pins.map((pin, index) => <li key={`${index}-${pin.placeId}`} className="break-words"><span className="font-semibold text-foreground">{pin.label}: </span>{pin.formattedAddress}</li>)}
      </ol>
    </details>}
  </Card>;
}
