import type { AdminField } from "./config";

export function manilaDateTime(value: Date): string {
  return new Date(value.getTime() + 8 * 60 * 60 * 1000).toISOString().slice(0, 16);
}

export function parseManilaDateTime(value: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) throw new Error("Enter a valid date and time in Asia/Manila.");
  const date = new Date(value + ":00+08:00");
  if (!Number.isFinite(date.getTime()) || manilaDateTime(date) !== value) throw new Error("Enter a valid date and time in Asia/Manila.");
  return date;
}

export function buildAdminFields(fields: readonly AdminField[], values: Record<string, string>): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const field of fields) {
    const raw = (values[field.name] ?? "").trim();
    if (!raw && field.clearable) { result[field.name] = null; continue; }
    if (!raw && field.optional) continue;
    if (!raw) throw new Error("Enter " + field.label.toLowerCase() + ".");
    if (field.kind === "number") {
      const value = Number(raw);
      if (!Number.isFinite(value)) throw new Error("Enter a valid " + field.label.toLowerCase() + ".");
      result[field.name] = value;
    } else if (field.kind === "datetime-local") result[field.name] = parseManilaDateTime(raw).toISOString();
    else result[field.name] = raw;
  }
  return result;
}
