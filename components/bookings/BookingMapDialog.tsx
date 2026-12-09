"use client";

import { useEffect, useId, useRef } from "react";
import Button from "@/components/ui/button";
import type { MapPin, MapRoute } from "@/lib/bookings/route-map";
import BookingMapCanvas from "./BookingMapCanvas";

export default function BookingMapDialog({ pins, route, onClose }: {
  pins: MapPin[]; route: MapRoute | null; onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const element = dialog.current;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    element?.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      element?.close();
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus();
    };
  }, []);
  return <dialog ref={dialog} aria-labelledby={titleId}
    onCancel={event => { event.preventDefault(); onClose(); }}
    className="fixed inset-0 m-auto max-h-[92dvh] w-[calc(100%_-_2rem)] max-w-6xl overflow-y-auto overscroll-contain rounded-2xl border border-border bg-background p-4 text-foreground shadow-xl backdrop:bg-foreground/50 sm:p-6">
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <h2 id={titleId} className="text-xl font-semibold">Your route around Cebu</h2>
      <Button type="button" variant="outline" size="lg" onClick={onClose}>Close map</Button>
    </div>
    <BookingMapCanvas pins={pins} route={route} large />
    <p className="mt-4 text-base leading-relaxed">This map is for checking your route. Change locations using the booking form.</p>
  </dialog>;
}
