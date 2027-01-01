const enumValue = /^[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)*$/;

export function humanizeOperationsValue(value: string): string {
  if (!enumValue.test(value)) return value;
  return value
    .toLowerCase()
    .split("_")
    .map(part => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function presentOperationsField(field: string, value: string): string {
  if (field === "Channel") {
    const [source, detail] = value.split(":", 2);
    const sourceLabel = source.toLowerCase() === "paymongo" ? "PayMongo" : humanizeOperationsValue(source.toUpperCase());
    return detail ? `${sourceLabel} · ${humanizeOperationsValue(detail.toUpperCase())}` : sourceLabel;
  }
  if (["Status", "Deadline status", "Trip stage", "Method", "Refund method", "Booking type", "Sales channel", "Vehicle category"].includes(field)) {
    return humanizeOperationsValue(value);
  }
  return value;
}
