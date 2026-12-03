"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import OperationsShell from "@/components/operations/OperationsShell";
import Alert from "@/components/ui/alert";
import type { SessionUser } from "@/lib/auth/types";
import { AccountingProvider } from "./AccountingProvider";

export default function AccountingShell({ user, children }: { user: SessionUser; children: ReactNode }) {
  const pathname = usePathname();
  const live = ["/accounting", "/accounting/payments", "/accounting/assignments", "/accounting/deadlines"].includes(pathname);
  return <AccountingProvider><OperationsShell user={user} section="accounting">
    {!live && <div className="mb-6"><Alert title="Preview data">This section uses sample records. Use Payments, Assignments and Payment Deadlines for live operations.</Alert></div>}
    {children}
  </OperationsShell></AccountingProvider>;
}
