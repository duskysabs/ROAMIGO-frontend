"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import Button from "./button";

export default function Dialog({ title, children, onClose, busy = false }: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  busy?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const titleId = useId();
  useEffect(() => {
    const element = dialog.current;
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    element?.showModal();
    heading.current?.focus();
    document.body.style.overflow = "hidden";
    return () => {
      element?.close();
      document.body.style.overflow = previousOverflow;
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus();
    };
  }, []);
  return <dialog ref={dialog} aria-labelledby={titleId} aria-modal="true"
    onCancel={event => { event.preventDefault(); if (!busy) onClose(); }}
    className="fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%_-_1rem)] max-w-md overflow-y-auto rounded-2xl border border-border bg-background p-4 text-foreground shadow-xl backdrop:bg-foreground/40 sm:p-6">
    <div className="mb-5 flex items-start justify-between gap-4">
      <h2 ref={heading} id={titleId} tabIndex={-1} className="text-xl font-bold outline-none">{title}</h2>
      <Button type="button" variant="quiet" size="sm" disabled={busy} onClick={onClose} aria-label="Close dialog">Close</Button>
    </div>
    {children}
  </dialog>;
}
