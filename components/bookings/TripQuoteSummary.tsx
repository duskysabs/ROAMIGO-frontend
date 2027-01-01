"use client";

import { useState } from "react";
import Alert from "@/components/ui/alert";
import Button from "@/components/ui/button";
import Card from "@/components/ui/card";
import { formatCurrency, formatDuration } from "@/lib/bookings/display";
import type { TripQuote } from "@/lib/bookings/integration";
import TripPricingBreakdown from "./TripPricingBreakdown";

export default function TripQuoteSummary({ quote, busy, updating, error, uncertain, onQuote, onSubmit, review = false, operatorMode = false }: {
  operatorMode?: boolean; review?: boolean; quote: TripQuote | null; busy: boolean; updating: boolean;
  error: string | null; uncertain: boolean; onQuote: () => void; onSubmit: () => void;
}) {
  const [confirmedQuote, setConfirmedQuote] = useState("");
  return <Card padding="sm" role="region" className={`${review ? "" : "mt-6 "}min-w-0 space-y-4 sm:p-5`} aria-label="Your quotation" aria-busy={updating}>
    <h3 className="text-lg font-semibold">Your Quotation</h3>
    <div role="status" aria-live="polite" className={review ? "min-h-48" : "min-h-36"}>
      {quote ? <>
        <p className="break-words text-3xl font-bold tabular-nums text-primary">{formatCurrency(Number(quote.finalQuotedPrice))}</p>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">Valid until {new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", hour12: true, timeZone: "Asia/Manila" }).format(new Date(quote.expiresAt))} (Philippine time).</p>
        <dl className="mt-4 grid grid-cols-2 gap-4 border-t border-border pt-4 text-sm">
          <div><dt className="text-muted-foreground">Distance</dt><dd className="mt-1 font-medium">{quote.totalDistanceKm} km</dd></div>
          <div className="min-w-0"><dt className="text-muted-foreground">Estimated drive</dt><dd className="mt-1 break-words font-medium">{formatDuration(quote.estimatedDurationMinutes, "long")}</dd></div>
        </dl>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">Driving time excludes time at stops.</p>
      </> : <p className="text-sm text-muted-foreground">{updating ? "Updating quotation..." : error ? "Quotation unavailable." : "Complete your schedule, vehicle and route to see your quotation. It updates automatically as you make changes."}</p>}
    </div>
    {quote?.pricingBreakdown && <details className="border-t border-border text-sm"><summary className="min-h-11 cursor-pointer rounded-lg py-3 font-semibold focus-visible:outline-2 focus-visible:outline-primary">View price breakdown</summary><TripPricingBreakdown breakdown={quote.pricingBreakdown} /></details>}
    {error && !uncertain && <><Alert variant="warning">{error}</Alert><Button type="button" variant="outline" disabled={busy} onClick={onQuote}>Retry quotation</Button></>}
    {uncertain ? <>
      <Alert variant="warning">We could not confirm the submission result. Retry to recover the same booking before starting another request.</Alert>
      <Button type="button" disabled={busy} onClick={onSubmit}>{busy ? "Checking request..." : "Retry same submission"}</Button>
      {!operatorMode && <Button href="/my-bookings" target="_blank" rel="noopener noreferrer" variant="outline">Check my bookings</Button>}
    </> : review && <>
      <label className="flex min-h-11 items-start gap-3 border-t border-border pt-4 text-base leading-6"><input type="checkbox" className="mt-1 h-5 w-5 shrink-0 accent-primary" disabled={!quote || busy || updating} checked={Boolean(quote && confirmedQuote === quote.quoteId)} onChange={event => setConfirmedQuote(event.target.checked && quote ? quote.quoteId : "")} /><span>I have checked my trip details and quoted total.</span></label>
      <Button type="button" size="lg" className="w-full" disabled={busy || updating || !quote || confirmedQuote !== quote.quoteId} onClick={onSubmit}>{busy ? "Creating booking..." : operatorMode ? "Submit booking request" : "Proceed to payment"}</Button>
      <p className="text-sm leading-6 text-muted-foreground">{operatorMode ? "A quotation does not reserve a vehicle or driver. Payment and final assignment are handled after submission." : "A quotation does not reserve a vehicle or driver. Your booking is created before payment, subject to availability and any required review. Final assignment is confirmed separately."}</p>
    </>}
  </Card>;
}
