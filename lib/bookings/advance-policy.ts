export type BookingAdvancePolicy = {
  minimumAdvanceDays: number;
  timezone: "Asia/Manila";
  serverDate: string;
  earliestDepartureDate: string;
  version: number;
  updatedAt: string;
};

function validDate(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
}

export function parseAdvancePolicy(value: unknown): BookingAdvancePolicy | null {
  if (!value || typeof value !== "object") return null;
  const policy = value as Record<string, unknown>;
  if (typeof policy.minimumAdvanceDays !== "number" || !Number.isInteger(policy.minimumAdvanceDays) ||
      policy.minimumAdvanceDays < 1 || policy.minimumAdvanceDays > 3650 || policy.timezone !== "Asia/Manila" ||
      !validDate(policy.serverDate) || !validDate(policy.earliestDepartureDate) ||
      typeof policy.version !== "number" || !Number.isSafeInteger(policy.version) || policy.version < 1 ||
      typeof policy.updatedAt !== "string" || !Number.isFinite(Date.parse(policy.updatedAt))) return null;
  const earliest = new Date(policy.serverDate + "T00:00:00Z");
  earliest.setUTCDate(earliest.getUTCDate() + policy.minimumAdvanceDays);
  if (earliest.toISOString().slice(0, 10) !== policy.earliestDepartureDate) return null;
  return {
    minimumAdvanceDays: policy.minimumAdvanceDays,
    timezone: "Asia/Manila",
    serverDate: policy.serverDate,
    earliestDepartureDate: policy.earliestDepartureDate,
    version: policy.version,
    updatedAt: policy.updatedAt,
  };
}

export function advanceNotice(policy: BookingAdvancePolicy): string {
  return `Book at least ${policy.minimumAdvanceDays} calendar days in advance. Earliest departure: ${policy.earliestDepartureDate} (Asia/Manila). All trip times use Manila time.`;
}

export function formatAdvanceDeparture(value: string): string {
  return new Intl.DateTimeFormat("en-PH", {
    weekday: "short", month: "short", day: "numeric", year: "numeric", timeZone: "Asia/Manila",
  }).format(new Date(`${value}T00:00:00+08:00`));
}

export function manilaDateTime(value: string): Date {
  return new Date(value + "+08:00");
}
