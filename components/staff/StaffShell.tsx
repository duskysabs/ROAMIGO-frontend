"use client";

import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import OperationsShell from "@/components/operations/OperationsShell";
import type { SessionUser } from "@/lib/auth/types";
import StaffIcon from "./StaffIcon";
import { StaffProvider, useStaff } from "./StaffProvider";

function Shell({ children, user }: { children: ReactNode; user: SessionUser }) {
  const router = useRouter();
  const { query, setQuery, message, announce } = useStaff();
  return <OperationsShell user={user} section="booking" onNavigate={() => setQuery("")}
    toolbar={<form role="search" onSubmit={event => { event.preventDefault(); router.push("/staff/bookings"); }}>
      <StaffIcon name="search" /><input aria-label="Search bookings" placeholder="Search bookings, customers, routes…" value={query} onChange={event => setQuery(event.target.value)} />
    </form>}
    feedback={<div className="staff-toast" role="status" aria-live="polite">{message ? <><span>{message}</span><button aria-label="Dismiss message" onClick={() => announce("")}>×</button></> : null}</div>}>
    {children}
  </OperationsShell>;
}

export default function StaffShell({ children, user }: { children: ReactNode; user: SessionUser }) {
  return <StaffProvider><Shell user={user}>{children}</Shell></StaffProvider>;
}
