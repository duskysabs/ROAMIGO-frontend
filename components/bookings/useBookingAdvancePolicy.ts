"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { parseAdvancePolicy, type BookingAdvancePolicy } from "@/lib/bookings/advance-policy";

export function useBookingAdvancePolicy(enabled: boolean) {
  const [policy, setPolicy] = useState<BookingAdvancePolicy | null>(null);
  const [loading, setLoading] = useState(enabled);
  const [error, setError] = useState("");
  const generation = useRef(0);
  const load = useCallback(() => {
    if (!enabled) return Promise.resolve(null);
    const request = ++generation.current;
    return fetch("/api/booking-options/advance-policy", { cache: "no-store", signal: AbortSignal.timeout(15000) }).then(async response => {
      const parsed = parseAdvancePolicy(await response.json());
      if (!response.ok || !parsed) throw new Error("Booking notice settings could not be loaded. Retry to continue.");
      if (request === generation.current) { setPolicy(parsed); setError(""); }
      return parsed;
    }).catch(() => {
      if (request === generation.current) {
        setPolicy(null); setError("Booking notice settings are unavailable. Your trip details are kept. Retry to continue.");
      }
      return null;
    }).finally(() => { if (request === generation.current) setLoading(false); });
  }, [enabled]);
  const invalidate = useCallback(() => { generation.current++; }, []);
  const refresh = useCallback(() => {
    if (!enabled) return Promise.resolve(null);
    setLoading(true); setError("");
    return load();
  }, [enabled, load]);
  useEffect(() => { void load(); return invalidate; }, [load, invalidate]);

  function acceptError(body: unknown): boolean {
    if (!enabled || !body || typeof body !== "object") return false;
    const result = body as Record<string, unknown>;
    if (result.code === "BOOKING_ADVANCE_NOTICE_REQUIRED") {
      const parsed = parseAdvancePolicy(result.policy);
      if (parsed) { generation.current++; setPolicy(parsed); setError(""); setLoading(false); return true; }
    }
    if (result.code === "BOOKING_ADVANCE_POLICY_UNAVAILABLE") {
      generation.current++; setPolicy(null); setLoading(false);
      setError("Booking notice settings are unavailable. Retry to continue.");
      return true;
    }
    return false;
  }
  return { policy, loading, error, refresh, acceptError, blocked: enabled && (loading || !policy || Boolean(error)) };
}
