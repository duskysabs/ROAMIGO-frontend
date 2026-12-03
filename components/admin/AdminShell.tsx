"use client";

import type { ReactNode } from "react";
import OperationsShell from "@/components/operations/OperationsShell";
import type { SessionUser } from "@/lib/auth/types";

export default function AdminShell({ user, children }: { user: SessionUser; children: ReactNode }) {
  return <OperationsShell user={user} section="administration">{children}</OperationsShell>;
}
