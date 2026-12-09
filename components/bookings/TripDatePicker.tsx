"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { calendarPlacement } from "@/lib/bookings/calendar";

type TripDatePickerProps = {
  id: string;
  label: string;
  value: string;
  min?: string;
  max?: string;
  initialMonth?: string;
  showLabel?: boolean;
  showYearSelect?: boolean;
  disabled?: boolean;
  describedBy?: string;
  invalid?: boolean;
  shortcut?: "today" | "earliest";
  minimumDateMessage?: string;
  displayFormat?: "compact" | "long";
  onChange: (value: string) => void;
};

const weekDays = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

function parseDate(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return year && month && day ? new Date(year, month - 1, day) : null;
}

function toDateValue(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatDate(value: string, displayFormat: "compact" | "long") {
  const date = parseDate(value);
  return date
    ? new Intl.DateTimeFormat(displayFormat === "long" ? "en-GB" : undefined, { month: displayFormat === "long" ? "long" : "short", day: "numeric", year: "numeric" }).format(date)
    : "Select date";
}

function startOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

export default function TripDatePicker({
  id,
  label,
  value,
  min,
  max,
  initialMonth,
  showLabel = true,
  showYearSelect = false,
  disabled = false,
  describedBy,
  invalid,
  shortcut = "today",
  minimumDateMessage,
  displayFormat = "compact",
  onChange,
}: TripDatePickerProps) {
  const today = useMemo(() => {
    const current = new Date();
    return new Date(current.getFullYear(), current.getMonth(), current.getDate());
  }, []);
  const minimumDate = parseDate(min ?? "") ?? today;
  const maximumDate = parseDate(max ?? "");
  const selectedDate = parseDate(value);
  const [open, setOpen] = useState(false);
  const [headerMenu, setHeaderMenu] = useState<"month" | "year" | null>(null);
  const [visibleMonth, setVisibleMonth] = useState(() =>
    startOfMonth(selectedDate ?? parseDate(initialMonth ?? "") ?? minimumDate),
  );
  const container = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const pendingFocus = useRef<string | null>(null);
  const yearMenu = useRef<HTMLDivElement>(null);
  const selectedYearButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    function closeOnOutsideClick(event: PointerEvent) {
      if (!container.current?.contains(event.target as Node) && !popup.current?.contains(event.target as Node)) setOpen(false);
    }

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape" && popup.current) { setOpen(false); trigger.current?.focus(); }
    }

    function closeOnFocusOutside(event: FocusEvent) {
      if (!container.current?.contains(event.target as Node) && !popup.current?.contains(event.target as Node)) setOpen(false);
    }

    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    document.addEventListener("focusin", closeOnFocusOutside);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
      document.removeEventListener("focusin", closeOnFocusOutside);
    };
  }, []);

  useLayoutEffect(() => {
    if (!open) return;
    function position() {
      if (!trigger.current || !popup.current) return;
      const viewport = window.visualViewport;
      const placement = calendarPlacement(trigger.current.getBoundingClientRect(), popup.current.scrollHeight, {
        width: viewport?.width ?? window.innerWidth, height: viewport?.height ?? window.innerHeight,
        left: viewport?.offsetLeft ?? 0, top: viewport?.offsetTop ?? 0,
      });
      Object.assign(popup.current.style, {
        left: `${placement.left}px`, top: `${placement.top}px`, width: `${placement.width}px`, maxHeight: `${placement.maxHeight}px`,
      });
    }
    position();
    const observer = new ResizeObserver(position);
    if (popup.current) observer.observe(popup.current);
    const disabledObserver = new MutationObserver(() => {
      if (trigger.current?.matches(":disabled")) setOpen(false);
    });
    const form = trigger.current?.closest("form");
    if (form) disabledObserver.observe(form, { attributes: true, subtree: true, attributeFilter: ["disabled"] });
    window.addEventListener("resize", position);
    window.addEventListener("scroll", position, true);
    window.visualViewport?.addEventListener("resize", position);
    window.visualViewport?.addEventListener("scroll", position);
    return () => {
      observer.disconnect();
      disabledObserver.disconnect();
      window.removeEventListener("resize", position);
      window.removeEventListener("scroll", position, true);
      window.visualViewport?.removeEventListener("resize", position);
      window.visualViewport?.removeEventListener("scroll", position);
    };
  }, [open]);

  useLayoutEffect(() => {
    if (!open) return;
    const requested = pendingFocus.current;
    const target = requested ? popup.current?.querySelector<HTMLButtonElement>(`[data-date="${requested}"]:not(:disabled)`) : null;
    (target ?? popup.current?.querySelector<HTMLButtonElement>('[data-selected="true"]:not(:disabled)') ?? popup.current?.querySelector<HTMLButtonElement>('[data-date]:not(:disabled)'))?.focus({ preventScroll: true });
    pendingFocus.current = null;
  }, [open, visibleMonth]);

  useEffect(() => {
    if (
      headerMenu === "year" &&
      yearMenu.current &&
      selectedYearButton.current
    ) {
      yearMenu.current.scrollTop =
        selectedYearButton.current.offsetTop -
        yearMenu.current.clientHeight / 2 +
        selectedYearButton.current.clientHeight / 2;
    }
  }, [headerMenu]);

  const firstDayOffset = visibleMonth.getDay();
  const daysInMonth = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() + 1, 0).getDate();
  const calendarDays = Array.from({ length: firstDayOffset + daysInMonth }, (_, index) =>
    index < firstDayOffset ? null : new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), index - firstDayOffset + 1),
  );
  const monthLabel = new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" }).format(visibleMonth);
  const previousMonth = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() - 1, 1);
  const nextMonth = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() + 1, 1);
  const previousDisabled = previousMonth < startOfMonth(minimumDate);
  const nextDisabled = maximumDate
    ? nextMonth > startOfMonth(maximumDate)
    : false;
  const firstYear = minimumDate.getFullYear();
  const lastYear = maximumDate?.getFullYear() ?? Math.max(today.getFullYear(), minimumDate.getFullYear()) + 10;
  const availableYears = Array.from(
    { length: Math.max(0, lastYear - firstYear + 1) },
    (_, index) => lastYear - index,
  );
  const monthNames = Array.from({ length: 12 }, (_, month) =>
    new Intl.DateTimeFormat(undefined, { month: "short" }).format(
      new Date(2000, month, 1),
    ),
  );

  function selectDate(date: Date) {
    if (trigger.current?.matches(":disabled")) return;
    if (date < minimumDate || (maximumDate && date > maximumDate)) return;
    onChange(toDateValue(date));
    setHeaderMenu(null);
    setOpen(false);
    trigger.current?.focus();
  }

  function navigateDate(event: ReactKeyboardEvent<HTMLButtonElement>, date: Date) {
    const next = new Date(date);
    switch (event.key) {
      case "ArrowLeft": next.setDate(next.getDate() - 1); break;
      case "ArrowRight": next.setDate(next.getDate() + 1); break;
      case "ArrowUp": next.setDate(next.getDate() - 7); break;
      case "ArrowDown": next.setDate(next.getDate() + 7); break;
      case "Home": next.setDate(next.getDate() - next.getDay()); break;
      case "End": next.setDate(next.getDate() + 6 - next.getDay()); break;
      default: return;
    }
    event.preventDefault();
    const target = next < minimumDate ? minimumDate : maximumDate && next > maximumDate ? maximumDate : next;
    pendingFocus.current = toDateValue(target);
    setVisibleMonth(startOfMonth(target));
  }

  function selectMonth(month: number) {
    setVisibleMonth(new Date(visibleMonth.getFullYear(), month, 1));
    setHeaderMenu(null);
  }

  function selectYear(year: number) {
    const earliestMonth = year === firstYear ? minimumDate.getMonth() : 0;
    const latestMonth =
      maximumDate && year === maximumDate.getFullYear()
        ? maximumDate.getMonth()
        : 11;
    const month = Math.min(
      Math.max(visibleMonth.getMonth(), earliestMonth),
      latestMonth,
    );
    setVisibleMonth(new Date(year, month, 1));
    setHeaderMenu(null);
  }

  return (
    <div ref={container} className="relative">
      {showLabel && (
        <label id={`${id}-label`} className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Date</label>
      )}
      <button
        ref={trigger}
        id={id}
        type="button"
        aria-label={`${label}: ${value ? formatDate(value, displayFormat) : "Select date"}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? `${id}-calendar` : undefined}
        aria-describedby={[describedBy, invalid ? `${id}-invalid` : undefined].filter(Boolean).join(" ") || undefined}
        disabled={disabled}
        onClick={() => {
          setHeaderMenu(null);
          const preferred = selectedDate ?? parseDate(initialMonth ?? "") ?? (shortcut === "earliest" ? minimumDate : today);
          const target = preferred < minimumDate ? minimumDate : maximumDate && preferred > maximumDate ? maximumDate : preferred;
          setVisibleMonth(startOfMonth(target));
          setOpen((current) => !current);
        }}
        className={`${showLabel ? "mt-2" : ""} flex min-h-12 w-full items-center justify-between rounded-xl border border-border bg-background px-4 text-left text-base outline-none transition-colors hover:border-primary/50 focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:cursor-not-allowed disabled:bg-surface-warm disabled:opacity-70 sm:text-sm`}
      >
        <span className={value ? "text-foreground" : "text-muted-foreground"}>{formatDate(value, displayFormat)}</span>
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 text-primary" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M7 3v3m10-3v3M4.5 9.5h15M6 5h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z" />
        </svg>
      </button>
      {invalid && (
        <span id={`${id}-invalid`} className="sr-only">Invalid date selection.</span>
      )}
      {open && createPortal(
        <div ref={popup} id={`${id}-calendar`} role="dialog" aria-labelledby={`${id}-calendar-title`} className="fixed z-50 w-80 overflow-y-auto overscroll-contain rounded-xl border border-border bg-background p-4 shadow-xl">
          <p id={`${id}-calendar-title`} className="mb-3 text-sm font-semibold text-foreground">Choose {label.toLowerCase()}{label.toLowerCase().includes("date") ? "" : " date"}</p>
          <div className="flex items-center justify-between">
            <button type="button" aria-label="Previous month" disabled={previousDisabled}
              onClick={() => setVisibleMonth(previousMonth)}
              className="flex h-9 w-9 items-center justify-center rounded-full text-lg text-foreground hover:bg-surface-warm disabled:cursor-not-allowed disabled:text-border">‹</button>
            {showYearSelect ? (
              <div className="flex items-center gap-2">
                <div className="relative">
                  <button
                    type="button"
                    aria-haspopup="menu"
                    aria-expanded={headerMenu === "month"}
                    onClick={() =>
                      setHeaderMenu((current) =>
                        current === "month" ? null : "month",
                      )
                    }
                    className="min-w-16 rounded-lg border border-border bg-background px-3 py-1.5 text-sm font-semibold hover:border-primary/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    {monthNames[visibleMonth.getMonth()]}
                  </button>
                  {headerMenu === "month" && (
                    <div
                      role="menu"
                      className="absolute left-1/2 top-11 z-40 grid w-52 -translate-x-1/2 grid-cols-3 gap-1 rounded-xl border border-border bg-background p-2 shadow-xl"
                    >
                      {monthNames.map((monthName, month) => {
                        const disabledMonth =
                          (visibleMonth.getFullYear() === firstYear &&
                            month < minimumDate.getMonth()) ||
                          (maximumDate?.getFullYear() === visibleMonth.getFullYear() &&
                            month > maximumDate.getMonth());
                        const selectedMonth = month === visibleMonth.getMonth();
                        return (
                          <button
                            key={monthName}
                            type="button"
                            role="menuitem"
                            disabled={disabledMonth}
                            onClick={() => selectMonth(month)}
                            className={`rounded-lg px-2 py-2 text-sm font-medium disabled:cursor-not-allowed disabled:text-border ${selectedMonth ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-surface-warm"}`}
                          >
                            {monthName}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
                <div className="relative">
                  <button
                    type="button"
                    aria-haspopup="menu"
                    aria-expanded={headerMenu === "year"}
                    onClick={() =>
                      setHeaderMenu((current) =>
                        current === "year" ? null : "year",
                      )
                    }
                    className="min-w-20 rounded-lg border border-border bg-background px-3 py-1.5 text-sm font-semibold hover:border-primary/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    {visibleMonth.getFullYear()}
                  </button>
                  {headerMenu === "year" && (
                    <div
                      ref={yearMenu}
                      role="menu"
                      className="absolute left-1/2 top-11 z-40 grid max-h-52 w-52 -translate-x-1/2 grid-cols-3 gap-1 overflow-y-auto rounded-xl border border-border bg-background p-2 shadow-xl"
                    >
                      {availableYears.map((year) => (
                        <button
                          key={year}
                          ref={
                            year === visibleMonth.getFullYear()
                              ? selectedYearButton
                              : undefined
                          }
                          type="button"
                          role="menuitem"
                          onClick={() => selectYear(year)}
                          className={`rounded-lg px-2 py-2 text-sm font-medium ${year === visibleMonth.getFullYear() ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-surface-warm"}`}
                        >
                          {year}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <p className="text-sm font-semibold">{monthLabel}</p>
            )}
            <button type="button" aria-label="Next month" disabled={nextDisabled}
              onClick={() => setVisibleMonth(nextMonth)}
              className="flex h-9 w-9 items-center justify-center rounded-full text-lg text-foreground hover:bg-surface-warm disabled:cursor-not-allowed disabled:text-border">›</button>
          </div>
          <div className="mt-3 grid grid-cols-7 text-center text-xs font-semibold text-muted-foreground">
            {weekDays.map((day) => <span key={day} className="py-2">{day}</span>)}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {calendarDays.map((date, index) => {
              if (!date) return <span key={`empty-${index}`} />;
              const dateValue = toDateValue(date);
              const isSelected = dateValue === value;
              const isDisabled = date < minimumDate || Boolean(maximumDate && date > maximumDate);
              return (
                <button key={dateValue} type="button" disabled={isDisabled} onClick={() => selectDate(date)}
                  data-date={dateValue} data-selected={isSelected}
                  aria-label={new Intl.DateTimeFormat(undefined, { dateStyle: "full" }).format(date)}
                  aria-current={dateValue === toDateValue(today) ? "date" : undefined}
                  aria-pressed={isSelected}
                  onKeyDown={event => navigateDate(event, date)}
                  className={`flex aspect-square w-full items-center justify-center rounded-full text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary ${isSelected && !isDisabled ? "bg-primary font-semibold text-primary-foreground" : "hover:bg-surface-warm"} disabled:cursor-not-allowed disabled:text-muted-foreground/45 disabled:hover:bg-transparent`}>
                  {date.getDate()}
                </button>
              );
            })}
          </div>
          {minimumDateMessage && <p className="mt-3 text-xs leading-5 text-muted-foreground">{minimumDateMessage}</p>}
          <div className="mt-3 flex justify-between border-t border-border pt-3 text-sm">
            <button type="button" disabled={!value} onClick={() => { onChange(""); setOpen(false); trigger.current?.focus(); }} className="min-h-9 rounded-lg px-2 font-medium text-muted-foreground hover:text-primary focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-40">Clear</button>
            <button type="button" disabled={shortcut === "earliest" ? Boolean(maximumDate && minimumDate > maximumDate) : today < minimumDate || Boolean(maximumDate && today > maximumDate)} onClick={() => selectDate(shortcut === "earliest" ? minimumDate : today)} className="min-h-9 rounded-lg px-2 font-semibold text-primary hover:bg-surface-warm focus-visible:outline-2 focus-visible:outline-primary disabled:text-border">{shortcut === "earliest" ? "Earliest date" : "Today"}</button>
          </div>
        </div>, document.body,
      )}
    </div>
  );
}
