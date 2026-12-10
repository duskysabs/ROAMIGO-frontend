"use client";

import { type FormEvent, startTransition, useEffect, useRef, useState } from "react";
import type { OperatorBookingContext } from "@/lib/staff/face-to-face";
import { useRouter } from "next/navigation";
import Button from "@/components/ui/button";
import Alert from "@/components/ui/alert";
import { buildTripRequest, isSubmittedTrip, tripPlaceIds, tripRequest, TripRequestError } from "@/lib/bookings/integration";
import { draftMapPins, isCebuLocation, routeMapPins, routeMatches } from "@/lib/bookings/route-map";
import BookingMapPreview from "./BookingMapPreview";
import { useRoutePreview } from "./useRoutePreview";
import { saveLoginDraft, takeLoginDraft } from "@/lib/bookings/draft-storage";
import { createEmptyTripDraft, type CustomTripDraft, type TripErrors, type TripStep, type VehicleTypeOption } from "@/lib/bookings/types";
import { validateTripDetails, validateTripRoute } from "@/lib/bookings/validation";
import TripDetailsStep from "./TripDetailsStep";
import TripRouteStep from "./TripRouteStep";
import TripReviewStep from "./TripReviewStep";
import TripQuoteSummary from "./TripQuoteSummary";
import BookingAdvanceNotice from "./BookingAdvanceNotice";
import { useBookingAdvancePolicy } from "./useBookingAdvancePolicy";
import { useLiveQuote } from "./useLiveQuote";
import BookingProgress from "./BookingProgress";

const steps = [
  { id: "details", label: "Trip Details", description: "Choose your schedule and group size." },
  { id: "route", label: "Route and Stops", description: "Search for a hotel, airport, attraction or address in Cebu. Choose each location from the suggestions." },
  { id: "review", label: "Review Your Trip", description: "Review your route and current quotation before continuing to payment." },
] as const;

export default function CustomTripForm({ vehicleTypes = [], operator }: { vehicleTypes?: readonly VehicleTypeOption[]; operator?: OperatorBookingContext }) {
  const router = useRouter();
  const notice = useBookingAdvancePolicy(!operator);
  const [step, setStep] = useState<TripStep>("details");
  const [draft, setDraft] = useState<CustomTripDraft>(createEmptyTripDraft);
  const [errors, setErrors] = useState<TripErrors>({});
  const [busy, setBusy] = useState(false);
  const [requestError, setRequestError] = useState<string | null>(null);
  const [needsLogin, setNeedsLogin] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const [submitted, setSubmitted] = useState<{ id: string; bookingStatus: string } | null>(null);
  const [quoteClock] = useState(() => Date.now());
  const inFlight = useRef(false);
  const command = useRef<{ quoteId: string; idempotencyKey: string } | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const errorSummary = useRef<HTMLDivElement>(null);
  const currentIndex = steps.findIndex((item) => item.id === step);
  const currentStep = steps[currentIndex];
  const quoteReady = !notice.blocked && !Object.keys(validateTripDetails(draft, vehicleTypes, quoteClock, notice.policy ?? undefined)).length && !Object.keys(validateTripRoute(draft)).length;
  const live = useLiveQuote({
    request: quoteReady ? JSON.stringify({ ...buildTripRequest(draft, !operator), ...(operator ?? {}) }) : null,
    endpoint: operator ? "/api/staff/face-to-face/quote" : "/api/bookings/quote",
    frozen: busy || uncertain || Boolean(submitted), onError: error => {
      if (error instanceof TripRequestError) {
        if (error.status === 401) setNeedsLogin(true);
        if (notice.acceptError(error.body)) { command.current = null; setStep("details"); }
      }
    },
  });
  const quote = live.quote;
  const pins = draftMapPins(draft);
  const ids = [draft.pickup, ...draft.additionalStops, draft.dropoff].map(stop => stop.location && isCebuLocation(stop.location) ? stop.location.placeId : "");
  const liveRoute = useRoutePreview(ids, step !== "details");
  const route = quote?.route && routeMatches(quote.route, ids) ? quote.route : liveRoute.route;

  useEffect(() => {
    if (operator) return;
    const saved = takeLoginDraft();
    if (saved) startTransition(() => setDraft(saved));
  }, [operator]);

  useEffect(() => { heading.current?.focus(); }, [step]);
  useEffect(() => {
    if (Object.keys(errors).length) errorSummary.current?.focus();
  }, [errors]);

  function changeStep(next: TripStep) {
    if (inFlight.current || uncertain) return;
    setErrors({}); setRequestError(null); setNeedsLogin(false);
    setStep(next);
  }

  function beginRequest() {
    if (inFlight.current) return false;
    inFlight.current = true; setBusy(true); setRequestError(null); setNeedsLogin(false);
    return true;
  }

  function finishRequest() { inFlight.current = false; setBusy(false); }

  function updateDraft(next: CustomTripDraft) {
    if (inFlight.current || uncertain) return;
    setDraft(next);
    command.current = null;
    if (JSON.stringify(tripPlaceIds(next)) !== JSON.stringify(tripPlaceIds(draft))) setRequestError(null);
  }

  function reportError(error: unknown) {
    if (error instanceof TripRequestError && notice.acceptError(error.body)) {
      command.current = null; setUncertain(false); setStep("details");
    }
    if (error instanceof TripRequestError && error.status === 401) {
      setNeedsLogin(true);
      setRequestError("Log in to continue with your booking.");
    } else {
      setRequestError(error instanceof TypeError || (error instanceof DOMException && error.name === "TimeoutError")
        ? "Unable to reach the booking service. Please try again."
        : error instanceof Error ? error.message : "Unable to reach the booking service. Please try again.");
    }
  }

  async function handleContinue(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current || step === "review" || notice.blocked) return;
    const detailErrors = validateTripDetails(draft, vehicleTypes, Date.now(), notice.policy ?? undefined);
    if (step === "details" || Object.keys(detailErrors).length) {
      setErrors(detailErrors);
      if (Object.keys(detailErrors).length) { setStep("details"); return; }
      if (step === "details") { changeStep("route"); return; }
    }
    const routeErrors = validateTripRoute(draft);
    setErrors(routeErrors);
    if (Object.keys(routeErrors).length || !beginRequest()) return;
    try {
      const validated = quote?.route && routeMatches(quote.route, ids) ? quote.route : await liveRoute.ensure();
      if (!validated || !routeMatches(validated, ids)) return;
      setErrors({}); setStep("review");
    } catch (error) { reportError(error); }
    finally { finishRequest(); }
  }

  async function submitBooking() {
    if (!quote || submitted) return;
    if (!uncertain && Date.parse(quote.expiresAt) <= Date.now()) {
      live.refresh(); return;
    }
    if (!beginRequest()) return;
    let sent = false;
    try {
      if (command.current?.quoteId !== quote.quoteId) command.current = { quoteId: quote.quoteId, idempotencyKey: crypto.randomUUID() };
      sent = true;
      const body = await tripRequest(operator ? "/api/staff/face-to-face/submit" : "/api/bookings", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(command.current),
      });
      if (!isSubmittedTrip(body)) throw new Error("We could not read the submission result.");
      setSubmitted(body); setUncertain(false);
      if (!operator) router.push(`/my-bookings/${body.id}?checkout=ready`);
    } catch (error) {
      // A lost or malformed response can follow a committed booking. Keep its quote and key for recovery.
      if (sent && (!(error instanceof TripRequestError) || error.status >= 500 || error.status === 401)) setUncertain(true);
      else if (error instanceof TripRequestError && error.status === 400) {
        setUncertain(false); live.refresh(); command.current = null;
      }
      reportError(error);
    } finally { finishRequest(); }
  }

  function logIn() {
    if (uncertain) {
      setRequestError("Open Log in in another tab, then retry here to recover this submission.");
      return;
    }
    if (operator) {
      setRequestError("Log in in another tab, then return here to continue with the same request.");
      return;
    }
    if (!saveLoginDraft(draft)) {
      setRequestError("Your browser could not save this draft. Open Log in in another tab, then return here to retry.");
      return;
    }
    router.push("/auth/login?next=%2Fplan-a-trip");
  }

  if (submitted) return <div className="mx-auto max-w-3xl space-y-4">
    <Alert variant="success" title="Booking Request Received">Status: {submitted.bookingStatus.replaceAll("_", " ")}. Payment and assignment are separate.</Alert>
    {operator ? <><label>Booking reference for Accounting<input readOnly value={submitted.id} /></label><Button href="/accounting/payments">Open payment review</Button></> : <Button href={`/my-bookings/${submitted.id}`}>View booking</Button>}
  </div>;

  const quotation = <TripQuoteSummary operatorMode={Boolean(operator)} review={step === "review"} quote={quote} busy={busy || (notice.blocked && !uncertain)} updating={live.updating} error={live.error} uncertain={uncertain} onQuote={live.refresh} onSubmit={submitBooking} />;

  return (
    <div className={`mx-auto ${step === "details" ? "max-w-3xl" : "max-w-5xl"}`}>
      <BookingProgress currentIndex={currentIndex} />
      <form noValidate onSubmit={handleContinue} className="rounded-2xl border border-border bg-background p-5 sm:p-8">
          <h2 ref={heading} tabIndex={-1} className="text-2xl font-bold outline-none">{currentStep.label}</h2>
          <p className="mt-2 mb-5 text-sm leading-6 text-muted-foreground">{currentStep.description}</p>
          {!operator && (step === "details" || notice.blocked) && <BookingAdvanceNotice policy={notice.policy} loading={notice.loading} error={notice.error} onRetry={() => { void notice.refresh(); }} />}
          {Object.keys(errors).length > 0 && (
            <div ref={errorSummary} tabIndex={-1} role="alert" className="mb-6 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800 focus:outline-2 focus:outline-red-800">
              Please correct the marked fields before continuing.
            </div>
          )}
          {step !== "review" && <fieldset disabled={busy || uncertain || notice.blocked} className="min-w-0">
            <legend className="sr-only">{currentStep.label}</legend>
            {step === "details" && <TripDetailsStep draft={draft} errors={errors} vehicleTypes={vehicleTypes} onChange={updateDraft} minimumDepartureDate={notice.policy?.earliestDepartureDate} />}
            {step === "route" && <TripRouteStep draft={draft} errors={errors} onChange={updateDraft} map={<BookingMapPreview pins={liveRoute.route ? routeMapPins(liveRoute.route) : pins} route={liveRoute.route} phase={liveRoute.phase} message={liveRoute.message} onRetry={() => { void liveRoute.retry(); }} />} />}
          </fieldset>}
          {step === "review" ? <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
            <fieldset disabled={busy || uncertain || notice.blocked} className="min-w-0">
              <legend className="sr-only">Trip details and route</legend>
              <TripReviewStep draft={draft} vehicleTypes={vehicleTypes} onEdit={changeStep} disabled={busy || uncertain} useManilaTime={!operator} />
            </fieldset>
            <aside aria-label="Route and quotation" className="min-w-0 space-y-5">
              <BookingMapPreview pins={route ? routeMapPins(route) : pins} route={route} phase={route ? "ready" : liveRoute.phase} message={liveRoute.message} quoted={Boolean(quote?.route)} review />
              {quotation}
            </aside>
          </div> : quotation}
          {requestError && <Alert variant="danger" className="mt-5">{requestError}</Alert>}
          {needsLogin && <div className="mt-3 flex flex-wrap gap-3">
            <Button type="button" onClick={logIn}>Log in and continue</Button>
            <Button href="/auth/login" target="_blank" rel="noopener noreferrer" variant="outline">Log in in another tab</Button>
          </div>}
          <div className={`mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:items-center ${currentIndex > 0 ? "sm:justify-between" : "sm:justify-end"}`}>
            {currentIndex > 0 && <Button type="button" disabled={busy || uncertain} variant="outline" className="min-h-12 w-full px-6 py-3 text-sm sm:w-auto" onClick={() => changeStep(steps[currentIndex - 1].id)}>Back</Button>}
            {step !== "review" && <Button type="submit" disabled={busy || notice.blocked || vehicleTypes.length === 0} className="min-h-12 w-full px-7 py-3 text-sm sm:w-52">{busy ? "Checking route..." : step === "details" ? "Continue" : "Review trip"}</Button>}
          </div>
      </form>
    </div>
  );
}
