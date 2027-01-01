import { Card, Skeleton } from "@/components/ui";

export type WorkspaceSkeletonVariant = "dashboard" | "table" | "cards" | "form" | "detail" | "policy" | "calendar" | "report" | "lines";
type Props = { variant?: WorkspaceSkeletonVariant; heading?: boolean; label?: string; fieldCount?: number; rows?: number };
function Fields({ count = 4 }: { count?: number }) {
  return <div className="grid gap-6 sm:grid-cols-2">{Array.from({ length: count }, (_, index) => <div key={index} className="space-y-3"><Skeleton className="h-3 w-32 max-w-full" /><Skeleton className="h-12 w-full" /></div>)}</div>;
}
function Lines() {
  return <div className="space-y-4"><Skeleton className="h-5 w-3/4" /><Skeleton className="h-3 w-full" /><Skeleton className="h-3 w-5/6" /></div>;
}
function Metrics() {
  return <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">{[0, 1, 2, 3].map(index => <Card key={index} padding="sm" className="space-y-5"><Skeleton className="h-3 w-28 max-w-full" /><Skeleton className="h-9 w-16" /><Skeleton className="h-3 w-3/4" /></Card>)}</div>;
}
function Table({ rows }: { rows: number }) {
  return <Card padding="sm"><Skeleton className="mb-6 h-5 w-40 max-w-full" />{Array.from({ length: rows }, (_, index) => <div className="grid grid-cols-2 gap-5 border-t border-border py-5 md:grid-cols-4" key={index}><Skeleton className="h-3 w-4/5" /><Skeleton className="h-3 w-full" /><Skeleton className="hidden h-3 w-4/5 md:block" /><Skeleton className="hidden h-3 w-20 max-w-full md:block" /></div>)}</Card>;
}
export default function WorkspaceSkeleton({ variant = "table", heading = false, label = "Loading workspace data", fieldCount = 4, rows = 5 }: Props) {
  return <div className="workspace-loading" role="status" aria-busy="true" aria-label={label}>
    <span className="sr-only">{label}...</span>
    <div aria-hidden="true" className="space-y-6">
      {heading && <div className="space-y-3"><Skeleton className="h-7 w-72 max-w-full" /><Skeleton className="h-3 w-96 max-w-full" /></div>}
      {variant === "lines" ? <Lines /> : variant === "policy" ? <div className="workspace-skeleton-policy"><Card className="space-y-7"><Skeleton className="h-5 w-48 max-w-full" /><Skeleton className="h-3 w-3/4" /><Fields count={fieldCount} /><Skeleton className="h-11 w-36" /></Card><div className="space-y-6"><Card><Lines /></Card><Card><Lines /></Card></div></div> : variant === "form" ? <Card className="space-y-7"><Skeleton className="h-5 w-48 max-w-full" /><Fields count={fieldCount} /><Skeleton className="h-11 w-36" /></Card> : variant === "cards" ? <div className="space-y-4">{Array.from({ length: 3 }, (_, index) => <Card key={index} className="space-y-5"><div className="flex justify-between gap-8"><Skeleton className="h-5 w-40 max-w-full" /><Skeleton className="h-10 w-36 max-w-full" /></div><Fields count={4} /></Card>)}</div> : variant === "detail" ? <div className="space-y-5"><Card><Lines /></Card><Card className="space-y-6"><Skeleton className="h-5 w-40 max-w-full" /><Fields count={6} /></Card><Card><Lines /></Card></div> : variant === "calendar" ? <Card className="space-y-6"><Skeleton className="h-6 w-48 max-w-full" /><div className="grid grid-cols-7 gap-2">{Array.from({ length: 35 }, (_, index) => <Skeleton key={index} className="h-16 sm:h-24" />)}</div></Card> : <>
        {(variant === "dashboard" || variant === "report") && <Metrics />}
        {heading && <div className="flex gap-4"><Skeleton className="h-11 w-64 max-w-full" /><Skeleton className="h-11 w-24" /></div>}
        <Table rows={rows} />
      </>}
    </div>
  </div>;
}
