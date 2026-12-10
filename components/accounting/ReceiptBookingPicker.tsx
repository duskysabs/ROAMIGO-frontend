"use client";

import { useEffect, useRef, useState } from 'react';
import { Alert, Button, Input } from '@/components/ui';
import { parseRecords, type OperationsRecord, type RecordsPage } from '@/lib/operations/records';

const eligible = (row: OperationsRecord) => row.status === 'AWAITING_PAYMENT' || row.fields.Status === 'AWAITING_PAYMENT';

export default function ReceiptBookingPicker({ initialBookingId, selected, onSelect }: {
  initialBookingId?: string;
  selected: OperationsRecord | null;
  onSelect: (row: OperationsRecord | null) => void;
}) {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<RecordsPage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [initialError, setInitialError] = useState('');
  const [revision, setRevision] = useState(0);
  const initialRequest = useRef<AbortController | null>(null);
  useEffect(() => {
    if (!initialBookingId) return;
    const controller = new AbortController();
    initialRequest.current = controller;
    fetch(`/api/operations/bookings?id=${encodeURIComponent(initialBookingId)}`, { cache: 'no-store', signal: AbortSignal.any([controller.signal, AbortSignal.timeout(20000)]) })
      .then(async response => { if (!response.ok) throw Error('The linked booking could not be loaded. Find it by customer name or reference below.'); return parseRecords(await response.json()); })
      .then(result => { if (!controller.signal.aborted) { const row = result.rows[0]; if (!row || !eligible(row)) throw Error('The linked booking is not awaiting payment. Select another eligible booking.'); onSelect(row); setInitialError(''); } })
      .catch(failure => { if (!controller.signal.aborted) setInitialError(failure instanceof Error ? failure.message : 'The linked booking is unavailable.'); });
    return () => controller.abort();
  }, [initialBookingId, onSelect]);
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const query = new URLSearchParams({ search: search.trim(), page: String(page), view: 'unpaid' });
        const response = await fetch(`/api/operations/bookings?${query}`, { cache: 'no-store', signal: AbortSignal.any([controller.signal, AbortSignal.timeout(20000)]) });
        if (!response.ok) throw Error('Bookings could not be loaded. Retry the search.');
        const result = parseRecords(await response.json());
        if (!controller.signal.aborted) { setData(result); setError(''); }
      } catch (failure) { if (!controller.signal.aborted) { setData(null); setError(failure instanceof Error ? failure.message : 'Bookings are unavailable.'); } }
      finally { if (!controller.signal.aborted) setLoading(false); }
    }, 300);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [search, page, revision]);
  const rows = data?.rows.filter(eligible) ?? [];
  const pages = Math.max(1, Math.ceil((data?.total ?? 0) / 30));
  return <section className="operations-booking-picker" aria-label="Choose a booking">
    <label htmlFor="receipt-booking-search">Find the customer or booking<Input id="receipt-booking-search" type="search" maxLength={100} placeholder="Customer name or full booking reference" value={search} onChange={event => { setSearch(event.target.value); setPage(1); setLoading(true); setData(null); }} /></label>
    {initialError && !selected && <Alert variant="warning">{initialError}</Alert>}
    <label htmlFor="receipt-booking-choice">Booking awaiting payment<select id="receipt-booking-choice" value={selected?.bookingId || selected?.id || ''} onChange={event => { initialRequest.current?.abort(); onSelect(rows.find(row => (row.bookingId || row.id) === event.target.value) ?? null); }}>
      <option value="">Choose a booking</option>
      {selected && !rows.some(row => (row.bookingId || row.id) === (selected.bookingId || selected.id)) && <option value={selected.bookingId || selected.id}>{selected.fields.Customer} · {selected.fields.Departure}</option>}
      {rows.map(row => <option key={row.id} value={row.bookingId || row.id}>{row.fields.Customer} · {row.fields.Departure} · {row.fields.Quote || 'Quote not recorded'} · {(row.bookingId || row.id).slice(0,8).toUpperCase()}</option>)}
    </select></label>
    <input type="hidden" name="bookingId" value={selected?.bookingId || selected?.id || ''} />
    <p className="operations-help" role="status">{loading ? 'Searching bookings…' : error ? 'Your selected booking is kept.' : `${rows.length} matches on page ${page} of ${pages}. Only bookings awaiting payment are listed.`}</p>
    {error && <Alert variant="danger">{error}<Button type="button" variant="outline" onClick={() => { setLoading(true); setRevision(value => value + 1); }}>Retry booking search</Button></Alert>}
    {pages > 1 && <div className="operations-action-buttons"><Button type="button" variant="outline" disabled={loading || page === 1} onClick={() => { setLoading(true); setData(null); setPage(value => value - 1); }}>Previous bookings</Button><Button type="button" variant="outline" disabled={loading || page >= pages} onClick={() => { setLoading(true); setData(null); setPage(value => value + 1); }}>More bookings</Button></div>}
    {selected && <div className="operations-selection-summary"><strong>{selected.fields.Customer}</strong><dl className="operations-summary-fields"><div><dt>Departure</dt><dd>{selected.fields.Departure}</dd></div><div><dt>Full quoted amount</dt><dd>{selected.fields.Quote || 'Check booking details'}</dd></div><div><dt>Route</dt><dd>{selected.fields.Route || 'Not recorded'}</dd></div></dl><details><summary>Full booking reference</summary><p className="operations-reference">{selected.bookingId || selected.id}</p></details></div>}
  </section>;
}
