"use client";

import { type FormEvent, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { OperatorBookingContext } from "@/lib/staff/face-to-face";
import { type BookingDraft, type BookingErrors, type BookingWizardStep, type SubmittedBooking, type TourPackage, type VehicleType, createEmptyBookingDraft } from "@/lib/tour-packages/types";
import { validateBookingDetails } from "@/lib/tour-packages/validation";
import { manilaDateTime } from "@/lib/bookings/advance-policy";
import { createEmptyTripDraft, type CustomTripDraft } from "@/lib/bookings/types";
import { isSubmittedTrip, tripRequest, TripRequestError } from "@/lib/bookings/integration";
import { Alert, Button, FormField, Textarea } from "@/components/ui";
import LocationField from "@/components/bookings/LocationField";
import TripDetailsStep from "@/components/bookings/TripDetailsStep";
import TripReviewStep from "@/components/bookings/TripReviewStep";
import TripQuoteSummary from "@/components/bookings/TripQuoteSummary";
import BookingProgress from "@/components/bookings/BookingProgress";
import RouteMap from "@/components/bookings/RouteMap";
import BookingAdvanceNotice from "@/components/bookings/BookingAdvanceNotice";
import { useBookingAdvancePolicy } from "@/components/bookings/useBookingAdvancePolicy";
import { useLiveQuote } from "@/components/bookings/useLiveQuote";

function endDateTime(start: string, duration: number) {
  const date = new Date(start + "Z");
  return Number.isFinite(date.getTime()) ? new Date(date.getTime() + duration * 60_000).toISOString().slice(0, 16) : "";
}

function buildBookingRequest(tourPackage: TourPackage, draft: BookingDraft, useManilaTime: boolean) {
  const value = draft.travelDate + "T" + draft.preferredStartTime;
  const start = useManilaTime ? manilaDateTime(value) : new Date(value);
  return {
    bookingType: "TOUR_PACKAGE", tourPackageId: tourPackage.id, vehicleTypeId: draft.vehicleTypeId,
    startDatetime: start.toISOString(), endDatetime: new Date(start.getTime() + tourPackage.estimatedDurationMinutes * 60_000).toISOString(),
    passengerCount: draft.passengerCount,
    notes: [`Requested pickup / drop-off location: ${draft.pickupLocation.trim()}`, draft.specialRequests.trim() ? `Special requests: ${draft.specialRequests.trim()}` : ""].filter(Boolean).join("\n"),
  };
}

export default function BookingWizard({ tourPackage, vehicleTypes, operator }: { tourPackage: TourPackage; vehicleTypes: VehicleType[]; operator?: OperatorBookingContext }) {
  const router = useRouter();
  const notice = useBookingAdvancePolicy(!operator);
  const [uncertain, setUncertain] = useState(false);
  const [step, setStep] = useState<BookingWizardStep>("customize");
  const [draft, setDraft] = useState<BookingDraft>(createEmptyBookingDraft);
  const [errors, setErrors] = useState<BookingErrors>({});
  const [booking, setBooking] = useState<SubmittedBooking | null>(null);
  const [requestError, setRequestError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [needsLogin, setNeedsLogin] = useState(false);
  const [quoteClock] = useState(() => Date.now());
  const heading = useRef<HTMLHeadingElement>(null);
  const errorSummary = useRef<HTMLDivElement>(null);
  const bookingCommand = useRef<{ quoteId: string; idempotencyKey: string } | null>(null);
  const bookingRequestInFlight = useRef(false);
  const ready = !notice.blocked && !Object.keys(validateBookingDetails(draft, vehicleTypes, quoteClock, notice.policy ?? undefined)).length;
  const live = useLiveQuote({
    request: ready ? JSON.stringify({ ...buildBookingRequest(tourPackage, draft, !operator), ...(operator ?? {}) }) : null,
    endpoint: operator ? "/api/staff/face-to-face/quote" : "/api/bookings/quote",
    frozen: isSubmitting || uncertain || Boolean(booking), onError: error => {
      if (error instanceof TripRequestError) {
        if (error.status === 401) setNeedsLogin(true);
        if (notice.acceptError(error.body)) { bookingCommand.current = null; setStep("customize"); }
      }
    },
  });
  const quote = live.quote;
  const startDatetime = `${draft.travelDate}T${draft.preferredStartTime}`;
  const routeStops = tourPackage.stops.map((stop, index) => ({
    id: `package-${index}`, searchText: stop.formattedAddress, activity: stop.activity ?? "", plannedStopMinutes: stop.plannedStopMinutes,
    location: { placeId: `package-${index}`, locationName: stop.locationName, formattedAddress: stop.formattedAddress, latitude: Number(stop.latitude), longitude: Number(stop.longitude) },
  }));
  const tripDraft: CustomTripDraft = {
    ...createEmptyTripDraft(), startDatetime, endDatetime: endDateTime(startDatetime, tourPackage.estimatedDurationMinutes),
    passengerCount: draft.passengerCount, vehicleTypeId: draft.vehicleTypeId,
    pickup: routeStops[0] ?? createEmptyTripDraft().pickup,
    additionalStops: routeStops.slice(1, -1), dropoff: routeStops.at(-1) ?? createEmptyTripDraft().dropoff,
    notes: [`Requested pickup / drop-off: ${draft.pickupLocation}`, draft.specialRequests.trim()].filter(Boolean).join("\n"),
  };
  useEffect(() => { heading.current?.focus(); }, [step]);
  useEffect(() => { if (Object.keys(errors).length) errorSummary.current?.focus(); }, [errors]);

  function reportError(error: unknown) {
    if (error instanceof TripRequestError) {
      if (notice.acceptError(error.body)) { bookingCommand.current = null; setUncertain(false); setStep("customize"); }
      if (error.status === 401) setNeedsLogin(true);
    }
    setRequestError(error instanceof Error ? error.message : "The booking service is unavailable. Please retry.");
  }
  function edit(next: BookingWizardStep) {
    if (bookingRequestInFlight.current || uncertain) return;
    setStep(next); setErrors({}); setRequestError(null);
  }
  function continueBooking(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (bookingRequestInFlight.current || uncertain || notice.blocked || step === "review") return;
    const detailErrors = validateBookingDetails(draft, vehicleTypes, Date.now(), notice.policy ?? undefined);
    if (step === "customize") delete detailErrors.pickupLocation;
    setErrors(detailErrors);
    if (Object.keys(detailErrors).length) return;
    edit(step === "customize" ? "route" : "review");
  }
  async function submitBookingRequest() {
    if (!quote || bookingRequestInFlight.current || booking) return;
    if (!uncertain && Date.parse(quote.expiresAt) <= Date.now()) { live.refresh(); return; }
    bookingRequestInFlight.current = true; setIsSubmitting(true); setRequestError(null); setNeedsLogin(false);
    let sent = false;
    try {
      if (bookingCommand.current?.quoteId !== quote.quoteId) bookingCommand.current = { quoteId: quote.quoteId, idempotencyKey: crypto.randomUUID() };
      sent = true;
      const body = await tripRequest(operator ? "/api/staff/face-to-face/submit" : "/api/bookings", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(bookingCommand.current),
      });
      if (!isSubmittedTrip(body)) throw new Error("The submission result could not be read. Retry the same request.");
      setBooking(body); setUncertain(false); setStep("submitted");
      if (!operator) router.push(`/my-bookings/${body.id}?checkout=ready`);
    } catch (error) {
      if (sent && (!(error instanceof TripRequestError) || error.status >= 500 || error.status === 401)) setUncertain(true);
      else if (error instanceof TripRequestError && error.status === 400) { bookingCommand.current = null; live.refresh(); }
      reportError(error);
    } finally { bookingRequestInFlight.current = false; setIsSubmitting(false); }
  }

  if (booking) return <div className="mx-auto max-w-3xl space-y-4"><Alert variant="success" title="Booking request received">Your request has been recorded. Payment and final assignment are handled separately.</Alert><Button href={operator ? "/accounting/payments" : `/my-bookings/${booking.id}?checkout=ready`}>{operator ? "Open payment review" : "Continue to booking"}</Button></div>;
  const index = step === "customize" ? 0 : step === "route" ? 1 : 2;
  return <div className={`mx-auto ${step === "customize" ? "max-w-3xl" : "max-w-5xl"}`}>
    <BookingProgress currentIndex={index} />
    <form noValidate onSubmit={continueBooking} className="rounded-2xl border border-border bg-background p-5 sm:p-8">
      <h2 ref={heading} tabIndex={-1} className="text-2xl font-bold outline-none">{step === "customize" ? "Trip Details" : step === "route" ? "Route and Stops" : "Review Your Trip"}</h2>
      <p className="mb-5 mt-2 text-sm leading-6 text-muted-foreground">{tourPackage.name}. {step === "customize" ? "Choose your schedule and group size." : step === "route" ? "Review the fixed itinerary and request your meeting point." : "Review your details and current quotation before continuing to payment."}</p>
      {!operator && <BookingAdvanceNotice policy={notice.policy} loading={notice.loading} error={notice.error} onRetry={() => { void notice.refresh(); }} />}
      {Object.keys(errors).length > 0 && <div ref={errorSummary} tabIndex={-1} role="alert" className="mb-6 rounded-xl border border-danger-border bg-danger-surface p-4 text-sm text-danger">Please correct the marked fields before continuing.</div>}
      <fieldset disabled={isSubmitting || uncertain || notice.blocked} className="min-w-0">
        <legend className="sr-only">Package booking details</legend>
        {step === "customize" && <TripDetailsStep draft={tripDraft} vehicleTypes={vehicleTypes}
          errors={{ ...errors, startDatetime: errors.travelDate ?? errors.preferredStartTime }} minimumDepartureDate={notice.policy?.earliestDepartureDate} durationMinutes={tourPackage.estimatedDurationMinutes}
          onChange={next => { const [travelDate = "", preferredStartTime = ""] = next.startDatetime.split("T"); setDraft({ ...draft, travelDate, preferredStartTime, passengerCount: next.passengerCount, vehicleTypeId: next.vehicleTypeId }); }} />}
        {step === "route" && <div className="space-y-6">
          <LocationField stop={{ id: "package-pickup", searchText: draft.pickupLocation, location: draft.pickupPlace, activity: "", plannedStopMinutes: null }}
            label="Requested pickup / drop-off location" placeholder="Search hotel, place or address" error={errors.pickupLocation}
            onChange={stop => setDraft({ ...draft, pickupLocation: stop.searchText, pickupPlace: stop.location })} />
          <p className="text-sm leading-6 text-muted-foreground">For a return to the same place. Staff will confirm your meeting point. The quotation uses the fixed package itinerary and excludes any unconfirmed transfer.</p>
          <section className="rounded-xl border border-border p-5"><h3 className="font-semibold">Fixed package itinerary</h3>
            <RouteMap stops={routeStops.flatMap(stop => stop.location ? [stop.location] : [])} />
            <ol className="mt-5 space-y-4">{tourPackage.stops.map((stop, position) => <li key={stop.sequenceNumber} className="flex gap-3 text-sm"><span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-warm font-semibold text-primary">{position + 1}</span><div><p className="font-semibold">{stop.locationName}</p><p className="mt-1 text-muted-foreground">{stop.formattedAddress}</p></div></li>)}</ol>
          </section>
          <FormField htmlFor="specialRequests" label="Special requests" optional error={errors.specialRequests}><Textarea id="specialRequests" maxLength={2000} value={draft.specialRequests} onChange={event => setDraft({ ...draft, specialRequests: event.target.value })} /></FormField>
        </div>}
        {step === "review" && <TripReviewStep draft={tripDraft} vehicleTypes={vehicleTypes} fixedRoute map={<RouteMap stops={routeStops.flatMap(stop => stop.location ? [stop.location] : [])} />} useManilaTime={!operator} disabled={isSubmitting || uncertain} onEdit={next => edit(next === "details" ? "customize" : "route")} />}
      </fieldset>
      <TripQuoteSummary operatorMode={Boolean(operator)} review={step === "review"} quote={quote} busy={isSubmitting || (notice.blocked && !uncertain)} updating={live.updating} error={live.error} uncertain={uncertain} onQuote={live.refresh} onSubmit={submitBookingRequest} />
      {requestError && <Alert variant="danger" className="mt-5">{requestError}</Alert>}
      {needsLogin && <Button href="/auth/login" target="_blank" rel="noopener noreferrer" variant="outline" className="mt-3">Log in in another tab</Button>}
      <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
        {index > 0 && <Button type="button" variant="outline" disabled={isSubmitting || uncertain} onClick={() => edit(step === "review" ? "route" : "customize")}>Back</Button>}
        {step !== "review" && <Button type="submit" className="sm:ml-auto" disabled={isSubmitting || notice.blocked || vehicleTypes.length === 0}>{step === "customize" ? "Continue" : "Review trip"}</Button>}
      </div>
    </form>
  </div>;
}
