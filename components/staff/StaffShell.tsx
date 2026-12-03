"use client";

import type { ReactNode } from "react";
import OperationsShell from "@/components/operations/OperationsShell";
import type { SessionUser } from "@/lib/auth/types";
import { StaffProvider, useStaff } from "./StaffProvider";

function Shell({ children, user }: { children: ReactNode; user: SessionUser }) {
  const { setQuery, message, announce } = useStaff();
  return <OperationsShell user={user} section="booking" onNavigate={() => setQuery("")}
    feedback={<div className="staff-toast" role="status" aria-live="polite">{message ? <><span>{message}</span><button aria-label="Dismiss message" onClick={() => announce("")}>×</button></> : null}</div>}>
    {children}
  </OperationsShell>;
}

export default function StaffShell({ children, user }: { children: ReactNode; user: SessionUser }) {
  return <StaffProvider><Shell user={user}>{children}</Shell></StaffProvider>;
}
