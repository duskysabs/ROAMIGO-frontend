import { isRecord } from "./config";

export type StaffRecord = Record<string, unknown> & {
  id: string;
  userId: string;
  employmentStatus: "ACTIVE" | "INACTIVE" | "SUSPENDED";
  user: { firstName: string; lastName: string; phoneNumber: string | null; role: "ADMIN" | "STAFF" | "DRIVER" | "CUSTOMER"; accountStatus: "ACTIVE" | "INACTIVE"; birthDate: string | null; homeAddress: string | null };
  driver: { id: string; licenseNumber: string; licenseExpiry: string; driverStatus: string } | null;
};
export type StaffPage = { rows: StaffRecord[]; page: number; pages: number; total: number };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export function parseStaffRecord(value: unknown): StaffRecord | null {
  if (!isRecord(value) || typeof value.id !== "string" || !uuid.test(value.id) || typeof value.userId !== "string" || !uuid.test(value.userId) || typeof value.employmentStatus !== "string" || !["ACTIVE", "INACTIVE", "SUSPENDED"].includes(String(value.employmentStatus)) || !isRecord(value.user)) return null;
  const user = value.user;
  if (typeof user.firstName !== "string" || typeof user.lastName !== "string" || typeof user.role !== "string" || typeof user.accountStatus !== "string" || !["ADMIN", "STAFF", "DRIVER", "CUSTOMER"].includes(String(user.role)) || !["ACTIVE", "INACTIVE"].includes(String(user.accountStatus))) return null;
  for (const field of ["phoneNumber", "birthDate", "homeAddress"]) if (user[field] !== null && typeof user[field] !== "string") return null;
  if (user.birthDate !== null && !Number.isFinite(Date.parse(String(user.birthDate)))) return null;
  if (value.driver !== null && (!isRecord(value.driver) || typeof value.driver.id !== "string" || !uuid.test(value.driver.id) || typeof value.driver.licenseNumber !== "string" || typeof value.driver.licenseExpiry !== "string" || !Number.isFinite(Date.parse(value.driver.licenseExpiry)) || typeof value.driver.driverStatus !== "string" || !["AVAILABLE", "RESERVED", "ASSIGNED", "IN_TRIP", "UNAVAILABLE", "TURNAROUND", "INACTIVE"].includes(String(value.driver.driverStatus)))) return null;
  return value as StaffRecord;
}
export function parseStaffPage(value: unknown): StaffPage | null {
  if (!isRecord(value) || !Array.isArray(value.data) || !isRecord(value.meta)) return null;
  const { page, limit, total, totalPages } = value.meta;
  if (!Number.isSafeInteger(page) || Number(page) < 1 || !Number.isSafeInteger(limit) || Number(limit) < 1 || Number(limit) > 100 || !Number.isSafeInteger(total) || Number(total) < 0 || totalPages !== Math.ceil(Number(total) / Number(limit)) || value.data.length > Number(limit) || value.data.length > Number(total) || value.data.length !== Math.min(Number(limit), Math.max(Number(total) - (Number(page) - 1) * Number(limit), 0))) return null;
  const parsed = value.data.map(parseStaffRecord);
  if (parsed.some(row => !row) || new Set(parsed.map(row => row!.id)).size !== parsed.length) return null;
  return { rows: parsed as StaffRecord[], page: Number(page), pages: Math.max(1, Number(totalPages)), total: Number(total) };
}
export function staffName(row: StaffRecord): string { return `${row.user.firstName} ${row.user.lastName}`.trim() || "Unnamed Staff"; }
export function staffStatus(value: string): string { return value.toLowerCase().replaceAll("_", " ").replace(/\b[a-z]/g, letter => letter.toUpperCase()); }
export function staffRole(value: StaffRecord["user"]["role"]): string { return value === "ADMIN" ? "Administrator" : staffStatus(value); }
