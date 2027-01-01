const shapes: Record<string, { body: string; windows: string }> = {
  SEDAN: {
    body: "M7 27H5v-7l12-3 8-8h15l9 9 10 3v6h-7M22 27h20",
    windows: "m21 17 6-6h11l6 6H21Zm12-6v6",
  },
  SUV: {
    body: "M7 27H5V15l7-7h32l9 10 6 3v6h-7M22 27h20",
    windows: "M12 17v-6h13v6H12Zm17-6h13l5 6H29v-6Z",
  },
  VAN: {
    body: "M7 27H5V10a4 4 0 0 1 4-4h35l10 12 5 3v6h-7M22 27h20",
    windows: "M11 11h12v7H11v-7Zm17 0h13l6 7H28v-7Zm0 11h5",
  },
  MINIBUS: {
    body: "M7 27H4V8a3 3 0 0 1 3-3h44a5 5 0 0 1 5 5l3 10v7h-7M22 27h20",
    windows: "M10 10h8v8h-8v-8Zm12 0h8v8h-8v-8Zm12 0h8v8h-8v-8Zm12 0h6l2 8h-8v-8Z",
  },
  BUS: {
    body: "M7 27H3V7a3 3 0 0 1 3-3h51a4 4 0 0 1 4 4v19h-9M22 27h20",
    windows: "M8 9h8v9H8V9Zm12 0h8v9h-8V9Zm12 0h8v9h-8V9Zm13 0h10v17H45V9Z",
  },
};

export function vehicleCategoryLabel(name: string): string {
  const labels: Record<string, string> = { SEDAN: "Sedan", SUV: "SUV", VAN: "Van", MINIBUS: "Minibus", BUS: "Bus" };
  const key = name.toUpperCase();
  return Object.hasOwn(labels, key) ? labels[key] : name;
}

export default function VehicleCategoryIcon({ name }: { name: string }) {
  const key = name.toUpperCase();
  const shape = Object.hasOwn(shapes, key) ? shapes[key] : shapes.VAN;
  return <svg aria-hidden="true" focusable="false" viewBox="0 0 64 40" className="h-10 w-16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d={shape.body} />
    <path d={shape.windows} />
    <circle cx="16" cy="28" r="5" />
    <circle cx="47" cy="28" r="5" />
  </svg>;
}
