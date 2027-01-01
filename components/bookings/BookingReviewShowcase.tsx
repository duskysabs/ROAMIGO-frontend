"use client";

import { useState } from "react";
import Button from "@/components/ui/button";
import { createEmptyTripDraft, createTripStop, type CustomTripDraft, type TripLocation } from "@/lib/bookings/types";
import { routeMapPins, type MapRoute } from "@/lib/bookings/route-map";
import type { TripQuote } from "@/lib/bookings/integration";
import TripReviewStep from "./TripReviewStep";
import BookingMapPreview from "./BookingMapPreview";
import TripQuoteSummary from "./TripQuoteSummary";

const locations: TripLocation[] = [
  { placeId: "review-hotel", locationName: "Example Cebu hotel", formattedAddress: "Example Cebu hotel, a long street address, Cebu City, Cebu, Philippines (illustrative)", latitude: 10.3157, longitude: 123.8854, serviceArea: "CEBU_PH" },
  { placeId: "review-stop", locationName: "Example attraction", formattedAddress: "Example attraction, Cebu City, Cebu, Philippines (illustrative)", latitude: 10.3203, longitude: 123.8910, serviceArea: "CEBU_PH" },
  { placeId: "review-return", locationName: "Example final destination", formattedAddress: "Example final destination, Cebu City, Cebu, Philippines (illustrative)", latitude: 10.3270, longitude: 123.9000, serviceArea: "CEBU_PH" },
];
const selected = (location: TripLocation) => ({ ...createTripStop(location.placeId), searchText: location.formattedAddress, location });
const draft: CustomTripDraft = {
  ...createEmptyTripDraft(), startDatetime: "2099-12-14T09:00", endDatetime: "2099-12-14T17:00", passengerCount: 4, vehicleTypeId: "example-sedan",
  pickup: selected(locations[0]), additionalStops: [{ ...selected(locations[1]), activity: "Visit the attraction" }], dropoff: selected(locations[2]),
  notes: "Example special request.\nMultiline notes remain readable.",
};
const route: MapRoute = {
  stops: locations, totalDistanceKm: "3.20", estimatedDurationMinutes: 15,
  geometry: { type: "LineString", coordinates: [[123.8854, 10.3157], [123.8910, 10.3203], [123.9000, 10.3270]] },
};
const quote: TripQuote = {
  quoteId: "example-review", currency: "PHP", totalDistanceKm: route.totalDistanceKm, estimatedDurationMinutes: route.estimatedDurationMinutes,
  finalQuotedPrice: "2100.00", expiresAt: "2099-12-14T12:00:00Z", route,
  pricingBreakdown: { modelVersion: "custom-trip-tariff-v1", vehicleTypeId: "example-sedan", basePrice: "1500.00", minimumFare: "1500.00", includedDistanceKm: "40.00", includedMinutes: 240, ratePerKm: "15.00", ratePerHour: "150.00", distanceKm: "3.20", reservedMinutes: 480, excessDistanceKm: "0.00", excessMinutes: 240, distanceCharge: "0.00", timeCharge: "600.00", minimumFareAdjustment: "0.00", total: "2100.00" },
};

export default function BookingReviewShowcase() {
  const [state, setState] = useState("current");
  const [notice, setNotice] = useState("");
  return <div className="space-y-5">
    <p className="text-base leading-6 text-muted-foreground">Illustrative review only. Locations, route line and rates are synthetic. These controls do not create a quotation, booking or payment. Map tiles use the configured provider.</p>
    <div className="flex flex-wrap gap-2" role="group" aria-label="Review quotation states">
      {["current", "loading", "error", "uncertain"].map(value => <Button key={value} variant={state === value ? "primary" : "outline"} aria-pressed={state === value} onClick={() => { setState(value); setNotice(""); }}>{value === "current" ? "Ready" : value === "loading" ? "Updating" : value === "error" ? "Unavailable" : "Recovery"}</Button>)}
    </div>
    {notice && <p role="status" className="text-sm text-muted-foreground">{notice}</p>}
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
      <TripReviewStep draft={draft} vehicleTypes={[{ id: "example-sedan", name: "SEDAN", maximumPassengerCapacity: 4 }]} useManilaTime disabled={state === "uncertain"} onEdit={step => setNotice(`The booking form opens the ${step === "details" ? "trip details" : "route"} step without clearing your draft.`)} />
      <aside aria-label="Example route and quotation" className="min-w-0 space-y-5">
        <BookingMapPreview pins={routeMapPins(route)} route={route} phase="ready" quoted review />
        <TripQuoteSummary review quote={["current", "uncertain"].includes(state) ? quote : null} busy={false} updating={state === "loading"} error={state === "error" ? "The quotation is temporarily unavailable. Your trip details are kept." : null} uncertain={state === "uncertain"} onQuote={() => setState("current")} onSubmit={() => setNotice("Example only. No booking or payment was created.")} />
      </aside>
    </div>
  </div>;
}
