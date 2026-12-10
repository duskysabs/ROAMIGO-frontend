"use client";

import Button from '@/components/ui/button';
import { Badge, Empty } from '@/components/staff/StaffUI';
import { calendarDays, recordsForDay, type OperationsRecord } from '@/lib/operations/records';

const dayLabel = (day: string) => new Intl.DateTimeFormat('en-PH', { timeZone: 'Asia/Manila', weekday: 'long', month: 'long', day: 'numeric' }).format(new Date(day + 'T00:00:00+08:00'));

export default function BookingCalendar({ month, rows, open, selectedDay, onSelectDay }: {
  month: string;
  rows: OperationsRecord[];
  open: (id: string) => void;
  selectedDay: string;
  onSelectDay: (day: string) => void;
}) {
  const days = calendarDays(month);
  const day = days.includes(selectedDay) ? selectedDay : days[0];
  const index = days.indexOf(day);
  const records = recordsForDay(rows, day);
  const offset = new Date(`${month}-01T00:00:00Z`).getUTCDay();
  return <>
    <div className="operations-month-calendar operations-calendar-scroll"><div className="operations-calendar" role="group" aria-label={`Booking calendar ${month}`}>
      {['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'].map(name => <div className="operations-calendar-weekday" key={name}><abbr title={name}>{name.slice(0,3)}</abbr></div>)}
      {Array.from({length:offset}, (_, position) => <div className="operations-calendar-blank" key={position} aria-hidden="true" />)}
      {days.map(date => <section className="operations-calendar-day" key={date} aria-label={dayLabel(date)}><h3><time dateTime={date}>{Number(date.slice(-2))}</time></h3>{recordsForDay(rows,date).map(row => <button type="button" className="operations-calendar-event" key={row.id} onClick={() => open(row.bookingId || row.id)}><strong>{row.fields.Customer}</strong><span>{row.fields.Route || 'Booking'}</span><small>{row.fields.Status.replaceAll('_',' ')}</small></button>)}</section>)}
    </div></div>
    <section className="operations-day-agenda" aria-label="Daily booking agenda">
      <div className="operations-agenda-controls"><label htmlFor="agenda-day">Choose a day<select id="agenda-day" value={day} onChange={event => onSelectDay(event.target.value)}>{days.map(date => <option key={date} value={date}>{dayLabel(date)}</option>)}</select></label><div className="operations-action-buttons"><Button variant="outline" disabled={index === 0} onClick={() => onSelectDay(days[index - 1])}>Previous day</Button><Button variant="outline" disabled={index === days.length - 1} onClick={() => onSelectDay(days[index + 1])}>Next day</Button></div></div>
      <div className="operations-agenda-heading"><h3>{dayLabel(day)}</h3><p>{records.length} bookings on this page · Philippine time</p></div>
      {records.length ? <ol className="operations-agenda-list">{records.map(row => <li key={row.id}><div className="operations-card-heading"><h3>{row.fields.Customer || 'Booking'}</h3><Badge status={row.fields.Status || row.status || 'Unknown'} /></div><p>{row.fields.Route || 'Route not recorded'}</p><dl className="operations-summary-fields"><div><dt>Departure</dt><dd>{row.fields.Departure}</dd></div><div><dt>Return</dt><dd>{row.fields.Return || 'Not recorded'}</dd></div></dl><Button variant="outline" onClick={() => open(row.bookingId || row.id)} aria-label={`Open booking for ${row.fields.Customer || 'customer'} on ${dayLabel(day)}`}>Open booking</Button></li>)}</ol> : <Empty text="No bookings on this day in the current page. Check other pages when the month has additional records." />}
    </section>
  </>;
}
