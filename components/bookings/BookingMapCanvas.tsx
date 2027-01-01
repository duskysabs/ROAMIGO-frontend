"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { Map as LeafletMap } from "leaflet";
import Button from "@/components/ui/button";
import Alert from "@/components/ui/alert";
import { mapTileConfig } from "@/lib/bookings/map-config";
import { createRouteMarkerContent } from "@/lib/bookings/route-icons";
import { groupNearbyPins } from "@/lib/bookings/map-framing";
import { geometryLines, isCebuCoordinate, type MapPin, type MapRoute } from "@/lib/bookings/route-map";
import styles from "./booking-map.module.css";

export default function BookingMapCanvas({ pins, route, large = false, compactControls = false }: { pins: MapPin[]; route: MapRoute | null; large?: boolean; compactControls?: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const mapInstance = useRef<LeafletMap | null>(null);
  const fitLocations = useRef<(() => void) | null>(null);
  const interaction = useRef(true);
  const [interactive, setInteractive] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState<"loading" | "ready" | "tiles" | "failed">("loading");
  const pinKey = JSON.stringify(pins);
  const content = useMemo(() => JSON.stringify({ pins: JSON.parse(pinKey), route }), [pinKey, route]);
  useEffect(() => {
    if (!host.current) return;
    const element = host.current;
    let disposed = false;
    let map: LeafletMap | undefined;
    let observer: ResizeObserver | undefined;
    void import("leaflet").then(L => {
      if (disposed) return;
      const data = JSON.parse(content) as { pins: MapPin[]; route: MapRoute | null };
      data.pins = data.pins.filter(isCebuCoordinate);
      const config = mapTileConfig();
      const attribution = document.createElement("a");
      attribution.href = config.attributionUrl;
      attribution.textContent = config.attributionText;
      attribution.target = "_blank";
      attribution.rel = "noopener noreferrer";
      map = L.map(element, {
        center: [10.3157, 123.8854], zoom: 10, minZoom: 7, maxZoom: 19,
        maxBounds: [[9.1, 122.95], [11.85, 124.95]], maxBoundsViscosity: 1,
        dragging: interaction.current, touchZoom: interaction.current, scrollWheelZoom: false,
        doubleClickZoom: interaction.current, boxZoom: false, keyboard: true, zoomSnap: 0.25, zoomDelta: 0.5,
        zoomAnimation: false, fadeAnimation: false, markerZoomAnimation: false,
      });
      mapInstance.current = map;
      map.zoomControl.setPosition("topright");
      const layer = L.tileLayer(config.url, { attribution: `&copy; ${attribution.outerHTML}`, maxZoom: 19, updateWhenIdle: true, keepBuffer: 1 });
      layer.on("tileerror", () => { if (!disposed) setStatus("tiles"); });
      layer.addTo(map);
      const bounds = L.latLngBounds([]);
      if (data.route) {
        const color = getComputedStyle(element).getPropertyValue("--primary").trim();
        const lines = geometryLines(data.route.geometry);
        L.polyline(lines, { color, weight: 5, opacity: 0.85, interactive: false }).addTo(map);
        lines.forEach(line => line.forEach(point => bounds.extend(point)));
      }
      const markers = data.pins.map(pin => {
        const badge = createRouteMarkerContent(document, pin.kind, pin.symbol, { pin: styles.pin, destination: styles.destination, symbol: styles.symbol });
        const marker = L.marker([pin.latitude, pin.longitude], {
          icon: L.divIcon({ className: styles.marker, html: badge, iconSize: [32, 40], iconAnchor: [16, 39], popupAnchor: [0, -32] }),
          title: `${pin.label}: ${pin.formattedAddress}`, alt: pin.label, keyboard: true,
        });
        const label = document.createElement("div");
        const heading = document.createElement("strong"); heading.textContent = pin.label;
        const address = document.createElement("p"); address.textContent = pin.formattedAddress;
        label.append(heading, address);
        marker.bindPopup(label);
        bounds.extend([pin.latitude, pin.longitude]);
        return marker;
      });
      const markerLayer = L.layerGroup().addTo(map);
      function refreshMarkers() {
        if (!map || disposed) return;
        markerLayer.clearLayers();
        const groups = groupNearbyPins(data.pins.map(pin => map!.latLngToContainerPoint([pin.latitude, pin.longitude])));
        groups.forEach(group => {
          if (group.length === 1) { markerLayer.addLayer(markers[group[0]]); return; }
          const groupBounds = L.latLngBounds(group.map(index => L.latLng(data.pins[index].latitude, data.pins[index].longitude)));
          const badge = document.createElement("span"); badge.className = styles.cluster;
          const count = document.createElement("strong"); count.textContent = String(group.length);
          const caption = document.createElement("span"); caption.textContent = "places";
          badge.append(count, caption);
          const details = document.createElement("div");
          const title = document.createElement("strong"); title.textContent = `${group.length} nearby locations`;
          const list = document.createElement("ul");
          group.forEach(index => { const item = document.createElement("li"); item.textContent = `${data.pins[index].label}: ${data.pins[index].formattedAddress}`; list.append(item); });
          details.append(title, list);
          L.marker(groupBounds.getCenter(), {
            icon: L.divIcon({ className: styles.marker, html: badge, iconSize: [44, 44], iconAnchor: [22, 22] }),
            title: `${group.length} nearby locations. Select to zoom in.`, alt: `${group.length} nearby locations`, keyboard: true,
          }).bindPopup(details).on("click", () => {
            map?.fitBounds(groupBounds, { padding: [45, 45], maxZoom: 18, animate: false });
          }).addTo(markerLayer);
        });
      }
      function fit() {
        if (!map) return;
        map.invalidateSize({ pan: false });
        if (bounds.isValid()) map.fitBounds(bounds, { paddingTopLeft: [28, 48], paddingBottomRight: [28, 24], maxZoom: data.pins.length === 1 && !data.route ? 14 : 15, animate: false });
        refreshMarkers();
      }
      fitLocations.current = fit;
      fit();
      map.on("zoomend moveend", refreshMarkers);
      // Resizing must refresh tiles without undoing the customer's pan or zoom.
      observer = new ResizeObserver(() => { map?.invalidateSize({ pan: false }); refreshMarkers(); });
      observer.observe(element);
      setStatus("ready");
    }).catch(() => { if (!disposed) setStatus("failed"); });
    return () => { disposed = true; observer?.disconnect(); map?.remove(); if (mapInstance.current === map) { mapInstance.current = null; fitLocations.current = null; } };
  }, [content, attempt]);

  useEffect(() => {
    interaction.current = interactive;
    const map = mapInstance.current;
    if (!map) return;
    if (interactive) { map.dragging.enable(); map.touchZoom.enable(); map.doubleClickZoom.enable(); }
    else { map.dragging.disable(); map.touchZoom.disable(); map.doubleClickZoom.disable(); }
  }, [interactive]);

  return <div className="space-y-2">
    <div ref={host} role="region" aria-label="Trip route map. Use arrow keys to pan and plus or minus to zoom." className={`relative isolate z-0 w-full overflow-hidden rounded-xl border border-border bg-surface-warm ${large ? "h-[55dvh] min-h-64 sm:h-[65dvh]" : "h-64 sm:h-72"} ${styles.map} ${interactive ? styles.exploring : ""}`} />
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className={`${compactControls ? "text-sm" : "text-base"} leading-relaxed text-muted-foreground`}>{interactive ? "Drag to move. Use + or − to zoom." : "Map locked. Scroll the page normally."}</p>
      <div className="flex flex-wrap gap-1">
        {!!pins.length && <Button type="button" size={compactControls ? "md" : "lg"} variant="quiet" onClick={() => fitLocations.current?.()}>{route ? compactControls ? "Fit route" : "Show entire route" : "Show all locations"}</Button>}
        <Button type="button" size={compactControls ? "md" : "lg"} variant="quiet" aria-pressed={!interactive} onClick={() => setInteractive(value => !value)}>{interactive ? "Lock map" : "Unlock map"}</Button>
      </div>
    </div>
    {status === "loading" && <p role="status" className="text-base text-muted-foreground">Loading map...</p>}
    {(status === "tiles" || status === "failed") && <Alert variant="warning" title="Map display unavailable">
      <p className="text-base leading-relaxed">Your locations and booking form are still available. You can continue once your route is validated.</p>
      <Button type="button" size="lg" variant="outline" className="mt-2" onClick={() => { setStatus("loading"); setAttempt(value => value + 1); }}>Retry map</Button>
    </Alert>}
  </div>;
}
