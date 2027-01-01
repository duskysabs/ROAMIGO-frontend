import { Skeleton } from "@/components/ui";

export default function MyBookingsLoading() {
  return (
    <main className="flex-1 bg-gradient-to-br from-surface-warm via-background to-background px-4 py-10 sm:px-8 sm:py-12">
      <div className="mx-auto max-w-5xl" role="status" aria-busy="true" aria-label="Loading bookings">
        <span className="sr-only">Loading bookings...</span>
        <Skeleton className="h-4 w-32" />
        <Skeleton className="mt-4 h-10 w-64 max-w-full" />
        <Skeleton className="mt-3 h-5 max-w-xl" />
        <div className="mt-10 space-y-4">
          {[1, 2].map((item) => (
            <div
              key={item}
              aria-hidden="true" className="space-y-5 rounded-2xl border border-border bg-background p-6"
            ><Skeleton className="h-5 w-40" /><Skeleton className="h-3 w-3/4" /><Skeleton className="h-3 w-1/2" /><Skeleton className="h-10 w-28" /></div>
          ))}
        </div>
      </div>
    </main>
  );
}
