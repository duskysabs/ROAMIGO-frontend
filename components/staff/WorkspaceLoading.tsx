"use client";

import { usePathname } from "next/navigation";
import { workspaceLoadingVariant } from "@/lib/operations/loading";
import WorkspaceSkeleton from "./WorkspaceSkeleton";

export default function WorkspaceLoading() {
  const pathname = usePathname();
  return <WorkspaceSkeleton variant={workspaceLoadingVariant(pathname)} heading fieldCount={pathname === "/admin/booking-policy" ? 1 : 4} label="Loading current workspace data" />;
}
