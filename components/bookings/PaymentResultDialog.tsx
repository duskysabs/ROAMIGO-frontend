"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Alert, Button } from "@/components/ui";
import Dialog from "@/components/ui/dialog";
import BookingStatusBadge from "./BookingStatusBadge";

export default function PaymentResultDialog({ bookingId, paymentStates, bookingStatus, unavailable = false }: { bookingId: string; paymentStates: string[]; bookingStatus: string; unavailable?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(unavailable ? "Unable to check payment. Please retry or view your booking." : "");
  const [checked, setChecked] = useState(!unavailable);
  const [states, setStates] = useState(paymentStates);
  const [status, setStatus] = useState(bookingStatus);
  const inFlight = useRef(false);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  const refunded = states.includes("REFUNDED");
  const paid = !refunded && states.some(value => ["PAID", "CONFIRMED"].includes(value));
  const failed = !paid && !refunded && states.at(-1) === "FAILED";
  function close() { router.replace(`/my-bookings/${bookingId}`, { scroll: false }); }
  async function refresh() {
    if (inFlight.current) return;
    inFlight.current = true; setBusy(true); setError("");
    controller.current = new AbortController();
    try {
      const response = await fetch(`/api/bookings/${bookingId}`, { cache: "no-store", signal: AbortSignal.any([controller.current.signal, AbortSignal.timeout(15000)]) });
      const body: unknown = await response.json();
      if (!response.ok || !body || typeof body !== "object" || !("id" in body) || body.id !== bookingId || !("bookingStatus" in body) || typeof body.bookingStatus !== "string" || !("paymentStates" in body) || !Array.isArray(body.paymentStates) || !body.paymentStates.every(value => typeof value === "string")) throw new Error("Unable to check payment. Please retry or view your booking.");
      setStates(body.paymentStates); setStatus(body.bookingStatus); setChecked(true); router.refresh();
    } catch (error) {
      if (!controller.current?.signal.aborted) setError(error instanceof Error ? error.message : "Unable to check payment. Please retry.");
    } finally { inFlight.current = false; setBusy(false); }
  }
  return <Dialog title={busy ? "Checking payment" : error || !checked ? "Unable to check payment" : paid ? "Payment confirmed" : refunded ? "Payment refunded" : failed ? "Payment was not completed" : "Payment confirmation pending"} onClose={close}>
    <div className="space-y-5">
      <Alert variant={paid && !error ? "success" : failed && !error ? "danger" : "warning"}>{busy ? "Checking the latest payment state recorded by the server." : error || !checked ? "The current payment state is unavailable. Please check again before taking another payment action." : paid ? "The server has verified payment for this booking. You can now follow its assignment status below." : refunded ? "The server records a refund for this booking. Contact Planet J if you need help." : failed ? "The server records an unsuccessful payment. Review your booking before trying again." : "Your payment has not been confirmed yet. Confirmation may take a moment. Check again before starting another payment."}</Alert>
      <p className="text-sm text-muted-foreground">This is a test checkout. No real payment is collected.</p>
      <div className="flex flex-wrap items-center gap-3 text-sm"><span>Booking status</span><BookingStatusBadge status={status} /></div>
      {error && <Alert variant="warning">{error}</Alert>}
      <div className="flex flex-wrap gap-3"><Button onClick={close}>View booking</Button>{!paid && !refunded && <Button variant="outline" disabled={busy} onClick={() => void refresh()}>{busy ? "Checking payment..." : "Check payment status"}</Button>}</div>
    </div>
  </Dialog>;
}
