import type { MapPin } from "./route-map";

export const ROUTE_ICON_PATHS = {
  pickup: "M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z M15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
  dropoff: "M5 21V4 M5 4c4-3 7 3 13 0v10c-6 3-9-3-13 0",
} as const;

export function createRouteMarkerContent(document: Document, kind: MapPin["kind"], number: string, classes: { pin: string; destination: string; symbol: string }): HTMLElement {
  const badge = document.createElement("span");
  badge.className = `${classes.pin}${kind === "dropoff" ? ` ${classes.destination}` : ""}`;
  badge.setAttribute("aria-hidden", "true");
  const content = document.createElement("span");
  content.className = classes.symbol;
  if (kind === "stop") {
    content.textContent = number;
  } else {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    for (const [key, value] of Object.entries({ viewBox: "0 0 24 24", width: "18", height: "18", fill: "none", stroke: "currentColor", "stroke-width": "1.8", "stroke-linecap": "round", "stroke-linejoin": "round", focusable: "false" })) svg.setAttribute(key, value);
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", ROUTE_ICON_PATHS[kind]);
    svg.append(path); content.append(svg);
  }
  badge.append(content);
  return badge;
}
