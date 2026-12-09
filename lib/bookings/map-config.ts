export function mapTileConfig() {
  const custom = process.env.NEXT_PUBLIC_MAP_TILE_URL;
  const url = custom || "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
  const text = custom ? process.env.NEXT_PUBLIC_MAP_ATTRIBUTION_TEXT : "OpenStreetMap contributors";
  const attributionUrl = custom ? process.env.NEXT_PUBLIC_MAP_ATTRIBUTION_URL : "https://www.openstreetmap.org/copyright";
  const parsed = new URL(url.replace(/\{[a-z]+\}/g, "0"));
  const attribution = attributionUrl ? new URL(attributionUrl) : null;
  if (parsed.protocol !== "https:" || parsed.username || parsed.password || !text?.trim() ||
      !attribution || attribution.protocol !== "https:" || attribution.username || attribution.password ||
      !["{z}", "{x}", "{y}"].every(token => url.includes(token))) throw new Error("Map tile configuration is unavailable");
  return { url, attributionText: text, attributionUrl: attribution.href };
}
