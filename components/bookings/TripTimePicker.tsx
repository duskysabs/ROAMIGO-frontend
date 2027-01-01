"use client";

import { useRef, useState } from "react";
import Dialog from "@/components/ui/dialog";
import Button from "@/components/ui/button";
import Input from "@/components/ui/input";

type TripTimePickerProps = { id: string; label: string; value: string; describedBy?: string; invalid?: boolean; onChange: (value: string) => void };

function formatTime(value: string) {
  if (!value) return "Select time";
  const [hours, minutes] = value.split(":").map(Number);
  return `${hours % 12 || 12}:${String(minutes).padStart(2, "0")} ${hours >= 12 ? "PM" : "AM"}`;
}

export default function TripTimePicker({ id, label, value, describedBy, invalid, onChange }: TripTimePickerProps) {
  const [open, setOpen] = useState(false);
  const [hour, setHour] = useState("8");
  const [minute, setMinute] = useState("00");
  const [period, setPeriod] = useState("AM");
  const [mode, setMode] = useState<"hours" | "minutes">("hours");
  const trigger = useRef<HTMLButtonElement>(null);
  const valid = /^\d{1,2}$/.test(hour) && Number(hour) >= 1 && Number(hour) <= 12 && /^\d{1,2}$/.test(minute) && Number(minute) <= 59;
  function show() {
    const [hours, minutes] = (value || "08:00").split(":").map(Number);
    setHour(String(hours % 12 || 12)); setMinute(String(minutes).padStart(2, "0"));
    setPeriod(hours >= 12 ? "PM" : "AM"); setMode("hours"); setOpen(true);
  }
  function close() { setOpen(false); trigger.current?.focus(); }
  const selected = mode === "hours" ? Number(hour) : Number(minute);
  const angle = (mode === "hours" ? Number(hour) % 12 : Number(minute) / 5) * 30;
  return <div>
    <label htmlFor={id} className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Time</label>
    <button ref={trigger} id={id} type="button" aria-label={`${label} time: ${formatTime(value)}`} aria-haspopup="dialog" aria-expanded={open}
      aria-describedby={[describedBy, invalid ? `${id}-invalid` : undefined].filter(Boolean).join(" ") || undefined} onClick={show}
      data-invalid={invalid || undefined}
      className="mt-2 flex min-h-12 w-full items-center justify-between rounded-xl border border-border bg-background px-4 text-left text-base data-[invalid=true]:border-danger focus-visible:outline-2 focus-visible:outline-primary sm:text-sm">
      <span className={value ? "text-foreground" : "text-muted-foreground"}>{formatTime(value)}</span>
      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 text-primary" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
    </button>
    {invalid && <span id={`${id}-invalid`} className="sr-only">Invalid time selection. Review the schedule.</span>}
    {open && <Dialog title={`${label} time`} onClose={close}>
      <div className="space-y-5">
        <div className="grid grid-cols-[1fr_1fr_auto] items-end gap-3">
          <label className="space-y-2 text-sm font-semibold">Hour<Input type="number" inputMode="numeric" min={1} max={12} value={hour} onFocus={() => setMode("hours")} onChange={event => setHour(event.target.value)} /></label>
          <label className="space-y-2 text-sm font-semibold">Minute<Input type="number" inputMode="numeric" min={0} max={59} value={minute} onFocus={() => setMode("minutes")} onChange={event => setMinute(event.target.value)} /></label>
          <div className="flex flex-col" role="group" aria-label="AM or PM">{["AM", "PM"].map(item => <Button key={item} type="button" size="sm" variant={period === item ? "primary" : "quiet"} aria-pressed={period === item} onClick={() => setPeriod(item)}>{item}</Button>)}</div>
        </div>
        <div className="flex justify-center gap-2" role="group" aria-label="Clock selection">
          <Button type="button" size="sm" variant={mode === "hours" ? "primary" : "outline"} onClick={() => setMode("hours")}>Hours</Button>
          <Button type="button" size="sm" variant={mode === "minutes" ? "primary" : "outline"} onClick={() => setMode("minutes")}>Minutes</Button>
        </div>
        <div role="group" aria-label={`Select ${mode}`} className="relative mx-auto h-64 w-64 rounded-full bg-surface-warm">
          <div aria-hidden="true" className="pointer-events-none absolute bottom-1/2 left-1/2 h-[94px] w-0.5 origin-bottom bg-primary" style={{ transform: `rotate(${angle}deg)` }} />
          <span aria-hidden="true" className="absolute left-1/2 top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary" />
          {Array.from({ length: 12 }, (_, index) => {
            const number = mode === "hours" ? index || 12 : index * 5;
            const radians = (index * 30 - 90) * Math.PI / 180;
            return <button key={index} type="button" aria-pressed={selected === number} aria-label={`${number} ${mode}`}
              onClick={() => { if (mode === "hours") { setHour(String(number)); setMode("minutes"); } else setMinute(String(number).padStart(2, "0")); }}
              onKeyDown={event => {
                const direction = ["ArrowRight", "ArrowDown"].includes(event.key) ? 1 : ["ArrowLeft", "ArrowUp"].includes(event.key) ? -1 : 0;
                if (!direction) return;
                event.preventDefault();
                event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>("button")[(index + direction + 12) % 12]?.focus();
              }}
              className={`absolute flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${selected === number ? "bg-primary text-primary-foreground" : "bg-background text-foreground hover:bg-border"}`}
              style={{ left: 128 + 100 * Math.cos(radians), top: 128 + 100 * Math.sin(radians) }}>{String(number).padStart(mode === "minutes" ? 2 : 1, "0")}</button>;
          })}
        </div>
        <p className="text-center text-sm text-muted-foreground">Choose on the clock or type an exact time above.</p>
        {!valid && <p role="alert" className="text-sm text-danger">Use an hour from 1 to 12 and a minute from 0 to 59.</p>}
        <div className="flex justify-end gap-3">
          <Button type="button" variant="outline" onClick={close}>Cancel</Button>
          <Button type="button" disabled={!valid} onClick={() => { onChange(`${String(Number(hour) % 12 + (period === "PM" ? 12 : 0)).padStart(2, "0")}:${String(Number(minute)).padStart(2, "0")}`); close(); }}>Apply time</Button>
        </div>
      </div>
    </Dialog>}
  </div>;
}
