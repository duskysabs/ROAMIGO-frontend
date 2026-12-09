const labels = ["Trip details", "Route and stops", "Review your trip"];

export default function BookingProgress({ currentIndex }: { currentIndex: number }) {
  return <ol aria-label="Booking steps" className="mb-7 flex items-start">
    {labels.map((label, index) => <li key={label} aria-current={index === currentIndex ? "step" : undefined} className="flex min-w-0 flex-1 items-start last:flex-none">
      <div className="flex min-w-0 flex-col items-center gap-2 text-center sm:flex-row sm:text-left">
        <span aria-hidden="true" className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${index <= currentIndex ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background text-muted-foreground"}`}>{index < currentIndex ? "✓" : index + 1}</span>
        <span className={`hidden text-sm font-semibold sm:block ${index === currentIndex ? "text-primary" : "text-muted-foreground"}`}>{label}</span>
      </div>
      {index < labels.length - 1 && <span aria-hidden="true" className={`mt-4 h-px min-w-4 flex-1 sm:mx-4 ${index < currentIndex ? "bg-primary" : "bg-border"}`} />}
    </li>)}
  </ol>;
}
