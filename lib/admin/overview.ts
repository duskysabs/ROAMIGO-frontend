import { isRecord } from "./config";
import { parseAdminVehicleTypes } from "./vehicle-types";

export type OverviewMetric = { label: string; value: number | null; note: string; href: string; icon: string };
export type OverviewAttention = { title: string; description: string; count: number; href: string; action: string; tone: "warning" | "danger" };
export type AdminOverviewSnapshot = { metrics: OverviewMetric[]; attention: OverviewAttention[]; unavailable: string[]; checkedAt: string };
export type OverviewSources = { staff: unknown; vehicles: unknown; drivers: unknown; packages: unknown; categories: unknown; pricing: unknown };

function rows(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value) || !value.every(isRecord)) throw new Error("Invalid overview records");
  if (value.some(row => typeof row.id !== "string" || !row.id) || new Set(value.map(row => row.id)).size !== value.length) throw new Error("Invalid overview record IDs");
  return value;
}
function status(value: unknown, choices: string[]): string {
  if (typeof value !== "string" || !choices.includes(value)) throw new Error("Invalid overview status");
  return value;
}
function date(value: unknown): string {
  if (typeof value !== "string" || !Number.isFinite(Date.parse(value))) throw new Error("Invalid overview date");
  return value;
}
export function buildAdminOverview(sources: OverviewSources, now = new Date()): AdminOverviewSnapshot {
  const unavailable: string[] = [];
  function read<T>(label: string, parse: () => T): T | null {
    try { return parse(); } catch { unavailable.push(label); return null; }
  }
  const staff = read("Staff", () => {
    if (!Number.isSafeInteger(sources.staff) || (sources.staff as number) < 0) throw new Error("Invalid staff count");
    return sources.staff as number;
  });
  const vehicles = read("Vehicles", () => rows(sources.vehicles).map(row => {
    const vehicleStatus = status(row.vehicleStatus, ["AVAILABLE", "RESERVED", "ASSIGNED", "IN_TRIP", "UNAVAILABLE", "TURNAROUND", "MAINTENANCE", "INACTIVE"]);
    if (row.assignedDriverId !== null && typeof row.assignedDriverId !== "string") throw new Error("Invalid Driver pairing");
    return { vehicleStatus, paired: row.assignedDriverId !== null };
  }));
  const drivers = read("Drivers", () => rows(sources.drivers).map(row => {
    if (!isRecord(row.staff) || !isRecord(row.staff.user)) throw new Error("Invalid Driver staff record");
    const employment = status(row.staff.employmentStatus, ["ACTIVE", "INACTIVE", "SUSPENDED"]);
    const account = status(row.staff.user.accountStatus, ["ACTIVE", "INACTIVE"]);
    const driverStatus = status(row.driverStatus, ["AVAILABLE", "RESERVED", "ASSIGNED", "IN_TRIP", "UNAVAILABLE", "TURNAROUND", "INACTIVE"]);
    return { active: employment === "ACTIVE" && account === "ACTIVE" && driverStatus !== "INACTIVE", expiry: date(row.licenseExpiry).slice(0, 10) };
  }));
  const packages = read("Tour packages", () => rows(sources.packages).map(row => status(row.packageStatus, ["ACTIVE", "INACTIVE"])));
  const categories = read("Vehicle categories", () => {
    const parsed = parseAdminVehicleTypes(sources.categories);
    if (!parsed) throw new Error("Invalid categories");
    return parsed;
  });
  const pricing = read("Pricing", () => rows(sources.pricing).map(row => {
    if (typeof row.vehicleTypeId !== "string" || typeof row.isActive !== "boolean") throw new Error("Invalid pricing");
    const start = Date.parse(date(row.effectiveFrom));
    const end = row.effectiveUntil === null ? null : Date.parse(date(row.effectiveUntil));
    return { category: row.vehicleTypeId, current: row.isActive && start <= now.getTime() && (end === null || end >= now.getTime()) };
  }));
  const metrics: OverviewMetric[] = [
    { label: "Active Staff", value: staff, note: "Active employment and accounts", href: "/admin/staff", icon: "customers" },
    { label: "Available Vehicles", value: vehicles?.filter(row => row.vehicleStatus === "AVAILABLE").length ?? null, note: "Recorded readiness status", href: "/admin/vehicles", icon: "fleet" },
    { label: "Active Drivers", value: drivers?.filter(row => row.active).length ?? null, note: "Active staff, excluding inactive drivers", href: "/admin/drivers", icon: "customers" },
    { label: "Published Packages", value: packages?.filter(value => value === "ACTIVE").length ?? null, note: "Active in the tour catalog", href: "/admin/packages", icon: "bookings" },
  ];
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now);
  const part = (type: string) => parts.find(value => value.type === type)!.value;
  const today = `${part("year")}-${part("month")}-${part("day")}`;
  const horizon = new Date(Date.parse(today + "T00:00:00Z") + 30 * 86400000).toISOString().slice(0, 10);
  const attention: OverviewAttention[] = [];
  const add = (item: OverviewAttention) => { if (item.count > 0) attention.push(item); };
  if (drivers) {
    add({ title: "Expired Driver Licences", description: "Active driver records with a licence date before today.", count: drivers.filter(row => row.active && row.expiry < today).length, href: "/admin/drivers", action: "Review Drivers", tone: "danger" });
    add({ title: "Licences Expiring Soon", description: "Due today or within the next 30 days, in Philippine time.", count: drivers.filter(row => row.active && row.expiry >= today && row.expiry <= horizon).length, href: "/admin/drivers", action: "Review Licences", tone: "warning" });
  }
  if (vehicles) add({ title: "Vehicles Without a Driver", description: "Vehicle records without a designated driver, excluding inactive vehicles.", count: vehicles.filter(row => row.vehicleStatus !== "INACTIVE" && !row.paired).length, href: "/admin/vehicles", action: "Review Pairings", tone: "warning" });
  if (categories && pricing) add({ title: "Categories Need Pricing", description: "Active categories with no currently effective, active pricing configuration.", count: categories.filter(row => row.isActive && !pricing.some(price => price.category === row.id && price.current)).length, href: "/admin/pricing", action: "Review Pricing", tone: "warning" });
  return { metrics, attention, unavailable, checkedAt: now.toISOString() };
}
