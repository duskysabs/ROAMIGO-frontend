import type { HTMLAttributes } from "react";
import { classNames } from "@/lib/ui/class-names";

export type SkeletonProps = HTMLAttributes<HTMLSpanElement>;
export default function Skeleton({ className, ...props }: SkeletonProps) {
  return <span {...props} aria-hidden="true" className={classNames("block animate-pulse motion-reduce:animate-none rounded-lg bg-foreground/10", className)} />;
}
