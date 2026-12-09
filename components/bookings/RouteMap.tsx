"use client";

import { useEffect, useRef, useState } from "react";
import type { Map as LeafletMap } from "leaflet";
import Button from "@/components/ui/button";
import "leaflet/dist/leaflet.css";

export type MapStop = { latitude: number; longitude: number; locationName: string };

export default function RouteMap({ stops }: { stops: MapStop[] }) {
  const container = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<"loading" | "ready" | "unavailable">("loading");
  const [revision, setRevision] = useState(0);
  const coordinates = JSON.stringify(stops.filter(stop => Number.isFinite(stop.latitude) && Math.abs(stop.latitude) <= 90 && Number.isFinite(stop.longitude) && Math.abs(stop.longitude) <= 180));
  useEffect(() => {
    let active = true;
    let instance: LeafletMap | undefined;
    async function mount() {
      try {
        const points: MapStop[] = JSON.parse(coordinates);
        if (!points.length) { setState("unavailable"); return; }
        const L = await import("leaflet");
        if (!active || !container.current) return;
        const map = L.map(container.current, { scrollWheelZoom: false });
        instance = map;
        const bounds = L.latLngBounds(points.map(stop => [stop.latitude, stop.longitude] as [number, number]));
        map.fitBounds(bounds, { padding: [35, 35], maxZoom: 14 });
        const tiles = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors', referrerPolicy: "origin",
        }).addTo(map);
        tiles.on("tileerror", () => { if (active) setState("unavailable"); });
        points.forEach((stop, index) => {
          const label = document.createElement("span"); label.textContent = `${index + 1}. ${stop.locationName}`;
          L.marker([stop.latitude, stop.longitude], {
            title: `${index + 1}. ${stop.locationName}`, keyboard: true,
            icon: L.divIcon({ className: "booking-map-marker", html: `<span>${index + 1}</span>`, iconSize: [30, 30], iconAnchor: [15, 15] }),
          }).addTo(map).bindPopup(label);
        });
        if (active) setState("ready");
      } catch { if (active) setState("unavailable"); }
    }
    void mount();
    return () => { active = false; instance?.remove(); };
  }, [coordinates, revision]);
  return <div className="mt-5 space-y-3">
    <div ref={container} role="region" aria-label="Map of ordered trip stops" className="relative z-0 h-72 w-full rounded-xl border border-border bg-surface-warm" />
    {state === "loading" && <p role="status" className="text-sm text-muted-foreground">Loading map...</p>}
    {state === "unavailable" && <div role="status" className="space-y-2 text-sm"><p>The map is unavailable. Your ordered locations are listed below.</p><Button type="button" variant="outline" size="sm" onClick={() => { setState("loading"); setRevision(value => value + 1); }}>Retry map</Button></div>}
    <p className="text-xs leading-5 text-muted-foreground">Numbered markers show your planned stops in order. This is not live vehicle tracking or a road directions preview.</p>
  </div>;
}
