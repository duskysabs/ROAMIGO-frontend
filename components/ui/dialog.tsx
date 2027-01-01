"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import Button from "./button";
import styles from "./dialog.module.css";

export default function Dialog({ title, children, onClose, busy = false, footer, size = "default", placement = "center" }: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  busy?: boolean;
  footer?: ReactNode;
  size?: "default" | "wide";
  placement?: "center" | "side";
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
  const framed = Boolean(footer) || placement === "side";
  const header = <div className={framed ? styles.header : "mb-5 flex items-start justify-between gap-4"}>
    <h2 ref={heading} id={titleId} tabIndex={-1} className="text-xl font-bold outline-none">{title}</h2>
    <Button type="button" variant="quiet" size="sm" disabled={busy} onClick={onClose} aria-label="Close dialog">Close</Button>
  </div>;
  return <dialog ref={dialog} aria-labelledby={titleId} aria-modal="true" aria-busy={busy} data-layout={framed ? "framed" : undefined} data-size={size} data-placement={placement}
    onCancel={event => { event.preventDefault(); event.stopPropagation(); if (!busy) onClose(); }}
    className={`fixed inset-0 m-auto max-h-[90dvh] w-[calc(100%_-_1rem)] ${size === "wide" ? "max-w-5xl" : "max-w-md"} overflow-y-auto rounded-2xl border border-border bg-background text-foreground shadow-xl backdrop:bg-foreground/40 ${framed ? styles.framed : "p-4 sm:p-6"} ${placement === "side" ? styles.side : ""}`}>
    {framed ? <div className={styles.frame}>{header}<div className={styles.body}>{children}</div>{footer && <div className={styles.footer}>{footer}</div>}</div> : <>{header}{children}</>}
  </dialog>;
}
