"use client";

import { useState } from "react";
import Button from "@/components/ui/button";
import BookingAdvanceNotice from "./BookingAdvanceNotice";

export default function BookingAdvanceNoticeShowcase() {
  const [state, setState] = useState<"ready" | "loading" | "error">("ready");
  const policy = {
    minimumAdvanceDays: 3, timezone: "Asia/Manila" as const, serverDate: "2026-12-08",
    earliestDepartureDate: "2026-12-11", version: 1, updatedAt: "2026-12-08T00:00:00Z",
  };
  return <div className="max-w-3xl">
    <div className="mb-4 flex flex-wrap gap-2" aria-label="Booking notice examples">
      {(["ready", "loading", "error"] as const).map(value => <Button key={value} size="sm" variant={state === value ? "primary" : "outline"} aria-pressed={state === value} onClick={() => setState(value)}>{value === "ready" ? "Booking dates" : value === "loading" ? "Loading" : "Unavailable"}</Button>)}
    </div>
    <BookingAdvanceNotice policy={state === "ready" ? policy : null} loading={state === "loading"} error={state === "error" ? "Unavailable" : ""} onRetry={() => setState("ready")} />
  </div>;
}
