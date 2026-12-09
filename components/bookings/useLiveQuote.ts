"use client";

import { useEffect, useRef, useState } from "react";
import { isTripQuote, tripRequest, type TripQuote } from "@/lib/bookings/integration";
import { parseQuotedMapRoute } from "@/lib/bookings/route-map";

export function useLiveQuote({ request, endpoint, frozen, onError }: {
  request: string | null;
  endpoint: string;
  frozen: boolean;
  onError: (error: unknown) => void;
}) {
  const [result, setResult] = useState<{ request: string; quote: TripQuote } | null>(null);
  const [failure, setFailure] = useState<{ request: string; error: string } | null>(null);
  const [retry, setRetry] = useState(0);
  const [expiredId, setExpiredId] = useState("");
  const callback = useRef(onError);
  useEffect(() => { callback.current = onError; });
  useEffect(() => {
    if (!request || frozen) return;
    const controller = new AbortController();
    let active = true;
    const timer = setTimeout(async () => {
      setFailure(null);
      try {
        const body = await tripRequest(endpoint, {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: request, signal: controller.signal,
        });
        if (!isTripQuote(body) || Date.parse(body.expiresAt) <= Date.now()) throw new Error("A current quotation could not be prepared. Please retry.");
        const input = JSON.parse(request) as { bookingType?: string; routePlaceIds?: string[] };
        const route = input.bookingType === "CUSTOM_TRIP" ? parseQuotedMapRoute(body, input.routePlaceIds ?? []) : null;
        if (input.bookingType === "CUSTOM_TRIP" && !route) throw new Error("The quoted route could not be verified. Please retry the quotation.");
        if (active) setResult({ request, quote: route ? { ...body, route } : body });
      } catch (error) {
        if (!active) return;
        setFailure({ request, error: error instanceof Error ? error.message : "Quotation unavailable. Please retry." });
        callback.current(error);
      }
    }, 600);
    return () => { active = false; clearTimeout(timer); controller.abort(); };
  }, [request, endpoint, frozen, retry, expiredId]);

  const matching = result && (frozen || result.request === request) ? result.quote : null;
  useEffect(() => {
    if (!matching || frozen) return;
    const timer = setTimeout(() => setExpiredId(matching.quoteId), Math.max(0, Date.parse(matching.expiresAt) - Date.now()));
    return () => clearTimeout(timer);
  }, [matching, frozen]);
  const quote = matching && (frozen || matching.quoteId !== expiredId) ? matching : null;
  const error = failure && failure.request === request ? failure.error : null;
  return { quote, error, updating: Boolean(request && !quote && !error), refresh: () => {
    setResult(null); setFailure(null); setRetry(value => value + 1);
  } };
}
