import type { ReactNode } from "react";
import "./workspace.css";

export default function BookingsLayout({ children }: { children: ReactNode }) {
  return <div className="booking-workspace">{children}</div>;
}
