"use client";

import { useState } from "react";
import { Button, Dialog } from "@/components/ui";
import TripTimePicker from "./TripTimePicker";
import TripQuoteSummary from "./TripQuoteSummary";
import BookingStatusBadge from "./BookingStatusBadge";

const quote = {
  quoteId: "showcase-current", currency: "PHP" as const, totalDistanceKm: "100.00", estimatedDurationMinutes: 180, finalQuotedPrice: "4800.00", expiresAt: "2099-12-31T00:00:00Z",
  pricingBreakdown: { modelVersion: "custom-trip-tariff-v1" as const, vehicleTypeId: "showcase-vehicle", basePrice: "2500.00", minimumFare: "2500.00", includedDistanceKm: "40.00", includedMinutes: 240, ratePerKm: "25.00", ratePerHour: "200.00", distanceKm: "100.00", reservedMinutes: 480, excessDistanceKm: "60.00", excessMinutes: 240, distanceCharge: "1500.00", timeCharge: "800.00", minimumFareAdjustment: "0.00", total: "4800.00" },
};

export default function BookingFlowShowcase() {
  const [time, setTime] = useState("08:30");
  const [state, setState] = useState("current");
  const [dialog, setDialog] = useState(false);
  const [editor, setEditor] = useState(false);
  const [saving, setSaving] = useState(false);
  return <div className="space-y-6">
    <p className="text-sm text-muted-foreground">The quotation below uses illustrative component examples. These are not approved operating rates.</p>
    <div className="max-w-sm"><TripTimePicker id="showcase-trip-time" label="Example departure" value={time} onChange={setTime} /></div>
    <div className="flex flex-wrap gap-2" aria-label="Customer booking status examples">{["AWAITING_PAYMENT", "BOOKING_REVIEW", "PAID_AWAITING_ASSIGNMENT", "CONFIRMED", "DISPATCHED", "IN_PROGRESS", "PAID", "COMPLETED", "FAILED", "REJECTED", "CANCELLED", "EXPIRED", "Unknown"].map(status => <BookingStatusBadge key={status} status={status} />)}</div>
    <div className="flex flex-wrap gap-2" role="group" aria-label="Quotation states">{["incomplete", "updating", "current", "error", "uncertain"].map(value => <Button key={value} size="sm" variant={state === value ? "primary" : "outline"} aria-pressed={state === value} onClick={() => setState(value)}>{value}</Button>)}</div>
    <TripQuoteSummary quote={["current", "uncertain"].includes(state) ? quote : null} updating={state === "updating"} error={state === "error" ? "The quotation service is temporarily unavailable. Your preferences are kept." : null} busy={false} uncertain={state === "uncertain"} review onQuote={() => setState("current")} onSubmit={() => setDialog(true)} />
    {dialog && <Dialog title="Example confirmation" onClose={() => setDialog(false)}><p className="mb-5 text-sm text-muted-foreground">This is a component example. No booking or payment will be created.</p><Button onClick={() => setDialog(false)}>Close example</Button></Dialog>}
    <Button variant="outline" onClick={() => setEditor(true)}>Open long-form dialog example</Button>
    {editor && <Dialog title="Example editor with fixed actions" size="wide" busy={saving} onClose={() => setEditor(false)} footer={<><Button form="showcase-editor" type="submit" disabled={saving}>{saving ? "Saving example…" : "Save example"}</Button><Button variant="outline" disabled={saving} onClick={() => setEditor(false)}>Cancel</Button></>}>
      <form id="showcase-editor" className="grid gap-6" onSubmit={event => { event.preventDefault(); setSaving(true); setTimeout(() => { setSaving(false); setEditor(false); }, 800); }}>
        <p>This example saves no data. Scroll the fields while the title and action buttons stay visible.</p>
        {Array.from({ length: 12 }, (_, index) => <label key={index} className="grid gap-2 text-sm">Example field {index + 1}<input className="rounded-lg border border-border p-3" /></label>)}
      </form>
    </Dialog>}
  </div>;
}
