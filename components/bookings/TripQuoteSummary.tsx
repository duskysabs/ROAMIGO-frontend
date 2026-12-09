"use client";

import { useState } from "react";
import Alert from "@/components/ui/alert";
import Button from "@/components/ui/button";
import { formatCurrency } from "@/lib/bookings/display";
import type { TripQuote } from "@/lib/bookings/integration";
import TripPricingBreakdown from "./TripPricingBreakdown";

export default function TripQuoteSummary({ quote, busy, updating, error, uncertain, onQuote, onSubmit, review = false, operatorMode = false }: {
  operatorMode?: boolean; review?: boolean; quote: TripQuote | null; busy: boolean; updating: boolean;
  error: string | null; uncertain: boolean; onQuote: () => void; onSubmit: () => void;
}) {
  const [confirmedQuote, setConfirmedQuote] = useState("");
  return <section className="mt-6 space-y-4 rounded-xl border border-border p-5" aria-label="Your quotation" aria-busy={updating}>
    <h3 className="font-semibold">Your quotation</h3>
    <div role="status" aria-live="polite" className="min-h-36">
      {quote ? <>
        <p className="text-3xl font-bold tabular-nums">{formatCurrency(Number(quote.finalQuotedPrice))}</p>
        <dl className="mt-4 grid grid-cols-2 gap-4 text-sm">
          <div><dt className="text-muted-foreground">Distance</dt><dd className="mt-1 font-medium">{quote.totalDistanceKm} km</dd></div>
          <div><dt className="text-muted-foreground">Estimated drive</dt><dd className="mt-1 font-medium">{quote.estimatedDurationMinutes} minutes</dd></div>
        </dl>
        {quote.pricingBreakdown && <TripPricingBreakdown breakdown={quote.pricingBreakdown} />}
        <p className="mt-3 text-xs text-muted-foreground">Valid until {new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeStyle: "short", hour12: true, timeZone: "Asia/Manila" }).format(new Date(quote.expiresAt))} (Philippine time, UTC+8).</p>
      </> : <p className="text-sm text-muted-foreground">{updating ? "Updating quotation..." : error ? "Quotation unavailable." : "Complete your schedule, vehicle and route to see your quotation. It updates automatically as you make changes."}</p>}
    </div>
    {error && !uncertain && <><Alert variant="warning">{error}</Alert><Button type="button" variant="outline" disabled={busy} onClick={onQuote}>Retry quotation</Button></>}
    {uncertain ? <>
      <Alert variant="warning">We could not confirm the submission result. Retry to recover the same booking before starting another request.</Alert>
      <Button type="button" disabled={busy} onClick={onSubmit}>{busy ? "Checking request..." : "Retry same submission"}</Button>
      {!operatorMode && <Button href="/my-bookings" target="_blank" rel="noopener noreferrer" variant="outline">Check my bookings</Button>}
    </> : review && <>
      <label className="flex items-start gap-3 text-sm"><input type="checkbox" className="mt-1 h-4 w-4 shrink-0 accent-primary" disabled={!quote || busy} checked={Boolean(quote && confirmedQuote === quote.quoteId)} onChange={event => setConfirmedQuote(event.target.checked && quote ? quote.quoteId : "")} /><span>I have reviewed the schedule, route, passengers and quoted total. {operatorMode ? "Payment and assignment will be handled separately." : "Create my booking and continue to payment, subject to availability and any required review."}</span></label>
      <Button type="button" className="w-full sm:w-auto" disabled={busy || !quote || confirmedQuote !== quote.quoteId} onClick={onSubmit}>{busy ? "Creating booking..." : operatorMode ? "Submit booking request" : "Proceed to payment"}</Button>
      <p className="text-xs leading-5 text-muted-foreground">Your booking is created first. Payment is available after any required review. Payment confirmation and vehicle assignment are separate steps.</p>
    </>}
  </section>;
}
