import { isRecord } from "./config";

export type FleetResource = "vehicles" | "drivers";
export const driverStatuses = ["AVAILABLE", "RESERVED", "ASSIGNED", "IN_TRIP", "UNAVAILABLE", "TURNAROUND", "INACTIVE"] as const;
export const vehicleStatuses = [...driverStatuses, "MAINTENANCE"] as const;
type User = { firstName: string; lastName: string; phoneNumber: string | null; accountStatus: string };
type DriverSummary = { id: string; staffId: string; licenseNumber: string; licenseExpiry: string; driverStatus: string; staff: { employmentStatus: string; user: User } };
type VehicleSummary = { id: string; vehicleTypeId: string; plateNumber: string; vehicleModel: string; yearModel: number; color: string; passengerCapacity: number; fuelType: string; fuelEfficiency: string | number; vehicleStatus: string; vehicleType: { vehicleType: string; isActive: boolean } };
export type VehicleRecord = Record<string, unknown> & VehicleSummary & { assignedDriverId: string | null; assignedDriver: DriverSummary | null };
export type DriverRecord = Record<string, unknown> & DriverSummary & { vehicle: VehicleSummary | null };
export type FleetRecord = VehicleRecord | DriverRecord;
export type FleetPage = { rows: FleetRecord[]; page: number; pages: number; total: number };
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const validId = (value: unknown): value is string => typeof value === "string" && uuid.test(value);
function vehicleSummary(value: unknown): value is VehicleSummary & Record<string, unknown> {
  if (!isRecord(value) || !validId(value.id) || !validId(value.vehicleTypeId) || !isRecord(value.vehicleType)) return false;
  return ["plateNumber", "vehicleModel", "color", "fuelType"].every(key => typeof value[key] === "string") && typeof value.vehicleStatus === "string" && (vehicleStatuses as readonly string[]).includes(value.vehicleStatus)
    && Number.isSafeInteger(value.yearModel) && Number.isSafeInteger(value.passengerCapacity) && Number(value.passengerCapacity) > 0
    && ["string", "number"].includes(typeof value.fuelEfficiency) && Number.isFinite(Number(value.fuelEfficiency))
    && typeof value.vehicleType.vehicleType === "string" && typeof value.vehicleType.isActive === "boolean";
}
function driverSummary(value: unknown): value is DriverSummary & Record<string, unknown> {
  if (!isRecord(value) || !validId(value.id) || !validId(value.staffId) || !isRecord(value.staff) || !isRecord(value.staff.user)) return false;
  const user = value.staff.user;
  return typeof value.licenseNumber === "string" && typeof value.licenseExpiry === "string" && Number.isFinite(Date.parse(value.licenseExpiry))
    && typeof value.driverStatus === "string" && (driverStatuses as readonly string[]).includes(value.driverStatus)
    && typeof value.staff.employmentStatus === "string" && ["ACTIVE", "INACTIVE", "SUSPENDED"].includes(value.staff.employmentStatus)
    && typeof user.firstName === "string" && typeof user.lastName === "string" && (user.phoneNumber === null || typeof user.phoneNumber === "string")
    && typeof user.accountStatus === "string" && ["ACTIVE", "INACTIVE"].includes(user.accountStatus);
}
export function parseFleetRecord(resource: FleetResource, value: unknown): FleetRecord | null {
  if (!isRecord(value)) return null;
  if (resource === "vehicles") {
    if (!vehicleSummary(value) || !(value.assignedDriverId === null || validId(value.assignedDriverId))) return null;
    if (value.assignedDriverId === null ? value.assignedDriver !== null : !driverSummary(value.assignedDriver) || value.assignedDriver.id !== value.assignedDriverId) return null;
  } else if (!driverSummary(value) || !(value.vehicle === null || vehicleSummary(value.vehicle))) return null;
  return value as FleetRecord;
}
export function parseFleetPage(resource: FleetResource, value: unknown): FleetPage | null {
  if (!isRecord(value) || !Array.isArray(value.data) || !isRecord(value.meta)) return null;
  const { page, limit, total, totalPages } = value.meta;
  if (!Number.isSafeInteger(page) || Number(page) < 1 || limit !== 20 || !Number.isSafeInteger(total) || Number(total) < 0 || totalPages !== Math.ceil(Number(total) / 20) || value.data.length !== Math.min(20, Math.max(Number(total) - (Number(page) - 1) * 20, 0))) return null;
  const rows = value.data.map(row => parseFleetRecord(resource, row));
  if (rows.some(row => !row) || new Set(rows.map(row => row!.id)).size !== rows.length) return null;
  return { rows: rows as FleetRecord[], page: Number(page), pages: Math.max(1, Number(totalPages)), total: Number(total) };
}
export function fleetLabel(value: string): string {
  return ["SUV", "PHP", "LPG", "CNG"].includes(value) ? value : value.toLowerCase().replaceAll("_", " ").replace(/\b[a-z]/g, letter => letter.toUpperCase());
}
export function driverName(driver: DriverSummary): string { return `${driver.staff.user.firstName} ${driver.staff.user.lastName}`.trim() || "Unnamed Driver"; }
export function fleetDate(value: string): string { return new Intl.DateTimeFormat("en-PH", { timeZone: "Asia/Manila", dateStyle: "medium" }).format(new Date(value)); }
