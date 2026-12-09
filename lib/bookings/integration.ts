import type { CustomTripDraft, TripLocation } from "./types";
import { manilaDateTime } from "./advance-policy";
import { parseMapRoute, validRouteMetrics, type MapRoute, type RouteMetrics } from "./route-map";

export type RoutePreview = RouteMetrics;

export type TripQuote = RoutePreview & {
  route?: MapRoute;
  quoteId: string;
  currency: "PHP";
  finalQuotedPrice: string;
  expiresAt: string;
  pricingBreakdown?: TripPricingBreakdown;
};

export type TripPricingBreakdown = {
  modelVersion: "custom-trip-tariff-v1"; vehicleTypeId: string;
  basePrice: string; minimumFare: string; includedDistanceKm: string; includedMinutes: number;
  ratePerKm: string; ratePerHour: string; distanceKm: string; reservedMinutes: number;
  excessDistanceKm: string; excessMinutes: number; distanceCharge: string; timeCharge: string;
  minimumFareAdjustment: string; total: string;
};

export function parseTripPricingBreakdown(value: unknown): TripPricingBreakdown | null {
  if (!record(value) || value.modelVersion !== "custom-trip-tariff-v1" || typeof value.vehicleTypeId !== "string" || !value.vehicleTypeId) return null;
  const decimals = ["basePrice", "minimumFare", "includedDistanceKm", "ratePerKm", "ratePerHour", "distanceKm", "excessDistanceKm", "distanceCharge", "timeCharge", "minimumFareAdjustment", "total"] as const;
  for (const field of decimals) if (typeof value[field] !== "string" || !/^\d+\.\d{2}$/.test(value[field]) || !Number.isSafeInteger(Number(value[field].replace(".", "")))) return null;
  for (const field of ["includedMinutes", "reservedMinutes", "excessMinutes"] as const) if (typeof value[field] !== "number" || !Number.isSafeInteger(value[field]) || value[field] < 0 || value[field] > 1440) return null;
  const breakdown = value as TripPricingBreakdown;
  const cents = (value: string) => Number(value.replace(".", ""));
  const subtotal = cents(breakdown.basePrice) + cents(breakdown.distanceCharge) + cents(breakdown.timeCharge);
  if (!breakdown.reservedMinutes || cents(breakdown.minimumFare) <= 0 || cents(breakdown.total) !== subtotal + cents(breakdown.minimumFareAdjustment) || cents(breakdown.minimumFareAdjustment) !== Math.max(0, cents(breakdown.minimumFare) - subtotal)) return null;
  if (cents(breakdown.excessDistanceKm) !== Math.max(0, cents(breakdown.distanceKm) - cents(breakdown.includedDistanceKm)) || breakdown.excessMinutes !== Math.max(0, breakdown.reservedMinutes - breakdown.includedMinutes)) return null;
  return breakdown;
}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function nonnegativeDecimal(value: unknown): value is string {
  return typeof value === "string" && value.trim() !== "" && Number.isFinite(Number(value)) && Number(value) >= 0;
}

export function parseLocation(value: unknown): TripLocation | null {
  if (!record(value) || typeof value.placeId !== "string" || !value.placeId || value.placeId.length > 500 ||
    typeof value.formattedAddress !== "string" || !value.formattedAddress ||
    typeof value.latitude !== "number" || !Number.isFinite(value.latitude) || Math.abs(value.latitude) > 90 ||
    typeof value.longitude !== "number" || !Number.isFinite(value.longitude) || Math.abs(value.longitude) > 180) return null;
  return {
    placeId: value.placeId,
    locationName: value.formattedAddress,
    formattedAddress: value.formattedAddress,
    latitude: value.latitude,
    longitude: value.longitude,
    ...(value.serviceArea === "CEBU_PH" ? { serviceArea: "CEBU_PH" as const } : {}),
  };
}

export function isRoutePreview(value: unknown): value is RoutePreview {
  return validRouteMetrics(value);
}

export function isTripQuote(value: unknown): value is TripQuote {
  if (!record(value) || !isRoutePreview(value)) return false;
  const quote = value as Record<string, unknown>;
  if (quote.pricingBreakdown !== undefined && quote.pricingBreakdown !== null) {
    const breakdown = parseTripPricingBreakdown(quote.pricingBreakdown);
    if (!breakdown || Number(breakdown.total) !== Number(quote.finalQuotedPrice) || Number(breakdown.distanceKm) !== Number(quote.totalDistanceKm)) return false;
  }
  if (quote.route !== undefined && !parseMapRoute(quote.route)) return false;
  return typeof quote.quoteId === "string" && Boolean(quote.quoteId) &&
    quote.currency === "PHP" && nonnegativeDecimal(quote.finalQuotedPrice) &&
    typeof quote.expiresAt === "string" && Number.isFinite(Date.parse(quote.expiresAt));
}

export function isSubmittedTrip(value: unknown): value is { id: string; bookingStatus: string } {
  return record(value) && typeof value.id === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value.id) &&
    typeof value.bookingStatus === "string";
}

export function bookingNotes(draft: CustomTripDraft): string {
  const stopNotes = draft.additionalStops.flatMap((stop, index) => {
    const details = [stop.activity.trim(), stop.plannedStopMinutes !== null ? `${stop.plannedStopMinutes} minutes requested` : ""].filter(Boolean);
    return details.length ? [`Stop ${index + 1}: ${details.join("; ")}`] : [];
  });
  return [draft.notes.trim(), ...stopNotes].filter(Boolean).join("\n");
}

export function tripPlaceIds(draft: CustomTripDraft): string[] {
  return [draft.pickup, ...draft.additionalStops, draft.dropoff].map((stop) => stop.location?.placeId ?? "");
}

export function buildTripRequest(draft: CustomTripDraft, useManilaTime = false) {
  return {
    bookingType: "CUSTOM_TRIP",
    vehicleTypeId: draft.vehicleTypeId,
    startDatetime: (useManilaTime ? manilaDateTime(draft.startDatetime) : new Date(draft.startDatetime)).toISOString(),
    endDatetime: (useManilaTime ? manilaDateTime(draft.endDatetime) : new Date(draft.endDatetime)).toISOString(),
    passengerCount: draft.passengerCount,
    routePlaceIds: tripPlaceIds(draft),
    routeStopMinutes: [0, ...draft.additionalStops.map(stop => stop.plannedStopMinutes ?? 0), 0],
    notes: bookingNotes(draft),
  };
}

export class TripRequestError extends Error {
  constructor(message: string, readonly status: number, readonly body?: unknown) {
    super(message);
  }
}

export async function tripRequest(path: string, init: RequestInit = {}): Promise<unknown> {
  const timeout = AbortSignal.timeout(30_000);
  const signal = init.signal ? AbortSignal.any([init.signal, timeout]) : timeout;
  const response = await fetch(path, { ...init, signal, cache: "no-store" });
  const body: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message = response.status === 429
      ? "Too many requests. Wait a minute before trying again."
      : record(body) && typeof body.message === "string" ? body.message : "The service is unavailable. Please try again.";
    throw new TripRequestError(message, response.status, body);
  }
  return body;
}
