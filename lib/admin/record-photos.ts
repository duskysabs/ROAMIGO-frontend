export type PhotoResource = "staff" | "vehicles" | "drivers";
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export function photoUrl(resource: PhotoResource, id: string): string { return `/api/admin/photos/${resource}/${encodeURIComponent(id)}`; }
export function initials(name: string): string { return name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map(part => Array.from(part)[0]).join("").toUpperCase() || "?"; }
