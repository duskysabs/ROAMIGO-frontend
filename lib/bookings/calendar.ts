export function calendarPlacement(anchor: { left: number; top: number; bottom: number }, popupHeight: number, viewport: { width: number; height: number; left?: number; top?: number }) {
  const margin = 12;
  const gap = 8;
  const originLeft = viewport.left ?? 0;
  const originTop = viewport.top ?? 0;
  const width = Math.min(320, Math.max(0, viewport.width - margin * 2));
  const maxHeight = Math.max(0, viewport.height - margin * 2);
  const height = Math.min(popupHeight, maxHeight);
  const bottomEdge = originTop + viewport.height - margin;
  const spaceBelow = bottomEdge - anchor.bottom - gap;
  const spaceAbove = anchor.top - originTop - margin - gap;
  const above = height > spaceBelow && spaceAbove > spaceBelow;
  return {
    width,
    maxHeight,
    left: Math.max(originLeft + margin, Math.min(anchor.left, originLeft + viewport.width - width - margin)),
    top: Math.max(originTop + margin, Math.min(above ? anchor.top - height - gap : anchor.bottom + gap, bottomEdge - height)),
  };
}

export function returnScheduleError(start: string, end: string): string | undefined {
  const departureDate = start.split("T")[0];
  const returnDate = end.split("T")[0];
  if (departureDate && returnDate && returnDate < departureDate) return "Choose a return date on or after your departure.";
  if (departureDate && returnDate === departureDate && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(start) && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(end) && end <= start) return "Choose a return time after your departure.";
  return undefined;
}
