"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { tripRequest } from "@/lib/bookings/integration";
import { createRoutePreview, initialPreview } from "@/lib/bookings/route-preview";
import { routeKey } from "@/lib/bookings/route-map";

export function useRoutePreview(ids: string[], active: boolean) {
  const [preview] = useState(() => createRoutePreview((placeIds, signal) => tripRequest("/api/routes/preview", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ placeIds }), signal,
  })));
  const key = routeKey(ids);
  const snapshot = useSyncExternalStore(preview.subscribe, preview.getSnapshot, preview.getSnapshot);
  useEffect(() => { preview.select(JSON.parse(key) as string[], active); return () => preview.dispose(); }, [key, active, preview]);
  return { ...(snapshot.key === key ? snapshot : initialPreview(ids)), ensure: preview.ensure, retry: preview.retry };
}
