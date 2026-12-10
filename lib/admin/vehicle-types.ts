export const vehicleTypeNames = ["SEDAN", "SUV", "VAN", "MINIBUS", "BUS"] as const;
export type AdminVehicleType = { id: string; name: string; isActive: boolean };

export function parseAdminVehicleTypes(value: unknown): AdminVehicleType[] | null {
  if (!Array.isArray(value)) return null;
  const result: AdminVehicleType[] = [];
  const ids = new Set<string>(), names = new Set<string>();
  for (const item of value) {
    if (!item || typeof item !== "object" || Array.isArray(item)) return null;
    const row = item as Record<string, unknown>;
    const name = row.vehicleType ?? row.name;
    if (typeof row.id !== "string" || !row.id || typeof name !== "string" ||
        !vehicleTypeNames.some(category => category === name) || typeof row.isActive !== "boolean" ||
        ids.has(row.id) || names.has(name)) return null;
    ids.add(row.id); names.add(name);
    result.push({ id: row.id, name, isActive: row.isActive });
  }
  return result;
}
