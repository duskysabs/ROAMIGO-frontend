"use client";

import { useEffect, useState } from "react";
import { Alert, Button, Input } from "@/components/ui";
import { isRecord, recordTitle, text } from "@/lib/admin/config";

type Person = { id: string; label: string };
export default function AdminPersonPicker({ kind, id, value, initialLabel, onChange }: {
  kind: "staff" | "driver";
  id: string;
  value: string;
  initialLabel?: string;
  onChange: (value: string) => void;
}) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [people, setPeople] = useState<Person[]>([]);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const [selected, setSelected] = useState<Person | null>(value ? { id: value, label: initialLabel || "Current designated driver" } : null);
  const label = kind === "staff" ? "Staff member" : "Designated driver";
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const query = new URLSearchParams({ page: String(page), search: search.trim(), ...(kind === "staff" ? { eligibleDriver: "true" } : {}) });
        const response = await fetch(`/api/admin/${kind === "staff" ? "staff" : "drivers"}?${query}`, { cache: "no-store", signal: AbortSignal.any([controller.signal, AbortSignal.timeout(20000)]) });
        const body: unknown = await response.json();
        if (!response.ok || !isRecord(body) || !Array.isArray(body.data) || !isRecord(body.meta) || !Number.isSafeInteger(body.meta.totalPages) || Number(body.meta.totalPages) < 0) throw new Error("Names could not be loaded. Retry the search.");
        const results = body.data.map(row => {
          if (!isRecord(row) || typeof row.id !== "string") throw new Error("The people list could not be verified.");
          const name = recordTitle(kind === "staff" ? "staff" : "drivers", row);
          const profile = kind === "staff" ? row.user : isRecord(row.staff) ? row.staff.user : null;
          const phone = isRecord(profile) ? text(profile.phoneNumber) : "";
          return { id: row.id, label: `${name}${phone ? ` · ${phone}` : ""}${kind === "driver" && row.driverStatus ? ` · ${text(row.driverStatus).toLowerCase()}` : ""}` };
        });
        if (!controller.signal.aborted) { setPeople(results); setPages(Math.max(1, Number(body.meta.totalPages))); setError(""); }
      } catch (failure) {
        if (!controller.signal.aborted) { setPeople([]); setError(failure instanceof Error ? failure.message : "Names could not be loaded."); }
      } finally { if (!controller.signal.aborted) setLoading(false); }
    }, 300);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [kind, search, page, revision]);
  return <div className="admin-person-picker admin-wide-field">
    <label htmlFor={`${id}-search`}>Find {kind === "staff" ? "staff" : "a driver"} by name</label>
    <Input id={`${id}-search`} type="search" maxLength={100} placeholder={kind === "staff" ? "Name or phone number" : "Name or licence number"} value={search} onChange={event => { setSearch(event.target.value); setPage(1); setLoading(true); setPeople([]); }} />
    <label htmlFor={id}>{label}{kind === "driver" && <span className="font-normal"> (optional)</span>}</label>
    <select id={id} name={id} required={kind === "staff"} value={value} onChange={event => { const next = people.find(person => person.id === event.target.value) ?? null; setSelected(next); onChange(event.target.value); }}>
      <option value="">{kind === "staff" ? "Choose an eligible staff member" : "No designated driver"}</option>
      {selected && !people.some(person => person.id === selected.id) && <option value={selected.id}>{selected.label}</option>}
      {people.map(person => <option key={person.id} value={person.id}>{person.label}</option>)}
    </select>
    <p className="admin-picker-help" role="status">{loading ? "Searching…" : error ? "Your current selection is kept." : `${people.length} matches on page ${page} of ${pages}.`}{kind === "staff" ? " Only active staff without a driver profile are listed." : " Choose no designated driver to remove the pairing."}</p>
    {error && <Alert variant="warning">{error} <Button type="button" size="sm" variant="outline" onClick={() => { setLoading(true); setRevision(current => current + 1); }}>Retry search</Button></Alert>}
    {pages > 1 && <div className="admin-picker-pagination"><Button type="button" size="sm" variant="outline" disabled={loading || page === 1} onClick={() => { setLoading(true); setPeople([]); setPage(current => current - 1); }}>Previous names</Button><Button type="button" size="sm" variant="outline" disabled={loading || page >= pages} onClick={() => { setLoading(true); setPeople([]); setPage(current => current + 1); }}>More names</Button></div>}
  </div>;
}
