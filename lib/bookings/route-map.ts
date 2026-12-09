import type { CustomTripDraft, TripLocation } from "./types";

export type RouteMetrics = { totalDistanceKm: string; estimatedDurationMinutes: number };
export type Position = [number, number] | [number, number, number];
export type RoadGeometry = { type: "LineString"; coordinates: Position[] } | { type: "MultiLineString"; coordinates: Position[][] };
export type MapRoute = RouteMetrics & { geometry: RoadGeometry; stops: TripLocation[] };
export type MapPin = TripLocation & { label: string; symbol: string; kind: "pickup" | "stop" | "dropoff" };

const record = (value: unknown): value is Record<string, unknown> => Boolean(value) && typeof value === "object" && !Array.isArray(value);
const finite = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);

export function validCoordinates(latitude: unknown, longitude: unknown): boolean {
  return finite(latitude) && finite(longitude) && Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180;
}

export function isCebuCoordinate(location: { latitude: number; longitude: number }): boolean {
  return validCoordinates(location.latitude, location.longitude) &&
    location.latitude >= 9.35 && location.latitude <= 11.6 && location.longitude >= 123.25 && location.longitude <= 124.65;
}

export function isCebuLocation(location: { latitude: number; longitude: number; serviceArea?: unknown }): boolean {
  return location.serviceArea === "CEBU_PH" && isCebuCoordinate(location);
}

export function parseRoadGeometry(value: unknown): RoadGeometry | null {
  if (!record(value) || !Array.isArray(value.coordinates)) return null;
  const point = (item: unknown): item is Position => Array.isArray(item) && (item.length === 2 || item.length === 3) && item.every(finite) && validCoordinates(item[1], item[0]);
  const line = (item: unknown): item is Position[] => Array.isArray(item) && item.length >= 2 && item.length <= 100000 && item.every(point);
  if (value.type === "LineString" && line(value.coordinates)) return { type: "LineString", coordinates: value.coordinates };
  if (value.type === "MultiLineString" && value.coordinates.length > 0 && value.coordinates.length <= 100 && value.coordinates.every(line) && value.coordinates.reduce((count, item) => count + item.length, 0) <= 200000) return { type: "MultiLineString", coordinates: value.coordinates };
  return null;
}

export function validRouteMetrics(value: unknown): value is RouteMetrics & Record<string, unknown> {
  return record(value) && typeof value.totalDistanceKm === "string" && value.totalDistanceKm.trim() !== "" &&
    Number.isFinite(Number(value.totalDistanceKm)) && Number(value.totalDistanceKm) >= 0 &&
    typeof value.estimatedDurationMinutes === "number" && Number.isSafeInteger(value.estimatedDurationMinutes) && value.estimatedDurationMinutes >= 0;
}

export function parseMapRoute(value: unknown): MapRoute | null {
  if (!record(value) || !validRouteMetrics(value) || !Array.isArray(value.stops) || value.stops.length < 2 || value.stops.length > 10) return null;
  const geometry = parseRoadGeometry(value.geometry);
  if (!geometry) return null;
  const stops: TripLocation[] = [];
  for (const stop of value.stops) {
    if (!record(stop) || typeof stop.placeId !== "string" || !stop.placeId.trim() || stop.placeId.length > 500 ||
        typeof stop.formattedAddress !== "string" || !stop.formattedAddress.trim() || !finite(stop.latitude) || !finite(stop.longitude) ||
        !isCebuLocation({ latitude: stop.latitude, longitude: stop.longitude, serviceArea: stop.serviceArea })) return null;
    stops.push({ placeId: stop.placeId, formattedAddress: stop.formattedAddress, serviceArea: "CEBU_PH",
      locationName: typeof stop.locationName === "string" ? stop.locationName : stop.formattedAddress,
      latitude: stop.latitude as number, longitude: stop.longitude as number });
  }
  return { geometry, stops, totalDistanceKm: value.totalDistanceKm, estimatedDurationMinutes: value.estimatedDurationMinutes };
}

export function routeKey(ids: readonly string[]): string { return JSON.stringify(ids); }
export function routeMatches(route: MapRoute, ids: readonly string[]): boolean { return routeKey(route.stops.map(stop => stop.placeId)) === routeKey(ids); }

export function parseQuotedMapRoute(value: unknown, ids: readonly string[]): MapRoute | null {
  if (!record(value) || !validRouteMetrics(value)) return null;
  const route = parseMapRoute(value.route);
  return route && routeMatches(route, ids) && route.totalDistanceKm === value.totalDistanceKm && route.estimatedDurationMinutes === value.estimatedDurationMinutes ? route : null;
}

export function draftMapPins(draft: CustomTripDraft): MapPin[] {
  return [draft.pickup, ...draft.additionalStops, draft.dropoff].flatMap((stop, index, all) => {
    if (!stop.location?.placeId || !isCebuLocation(stop.location)) return [];
    const kind: MapPin["kind"] = index === 0 ? "pickup" : index === all.length - 1 ? "dropoff" : "stop";
    return [{ ...stop.location, kind, label: kind === "pickup" ? "Pickup" : kind === "dropoff" ? "Drop-off" : `Stop ${index}`, symbol: kind === "pickup" ? "P" : kind === "dropoff" ? "D" : String(index) }];
  });
}

export function geometryLines(geometry: RoadGeometry): [number, number][][] {
  const lines = geometry.type === "LineString" ? [geometry.coordinates] : geometry.coordinates;
  return lines.map(line => line.map(point => [point[1], point[0]]));
}

export function routeMapPins(route: MapRoute): MapPin[] {
  return route.stops.map((stop, index, all) => {
    const kind: MapPin["kind"] = index === 0 ? "pickup" : index === all.length - 1 ? "dropoff" : "stop";
    return { ...stop, kind, label: kind === "pickup" ? "Pickup" : kind === "dropoff" ? "Drop-off" : `Stop ${index}`, symbol: kind === "pickup" ? "P" : kind === "dropoff" ? "D" : String(index) };
  });
}
