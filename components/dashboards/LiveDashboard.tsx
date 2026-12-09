"use client";
import "./dashboard.css";
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import Button from '@/components/ui/button';
import Alert from '@/components/ui/alert';
import { Badge, Empty, PageHeading, Panel, Stats } from '@/components/staff/StaffUI';
import { humanizeBookingValue as humanize } from '@/lib/bookings/display';
import { dashboardDate, dashboardMoney, dashboardReference, type BookingSummary, type AccountingSummary } from '@/lib/dashboards/records';
type Snapshot = { kind: 'booking'; data: BookingSummary } | { kind: 'accounting'; data: AccountingSummary };
export default function LiveDashboard({section,snapshot}:{section:'booking'|'accounting';snapshot:Snapshot|null}) {
  const router=useRouter(); const [pending,startTransition]=useTransition();
  return <div className="live-dashboard" aria-busy={pending}><PageHeading title={section==='booking'?'Booking Staff Dashboard':'Accounting Dashboard'} description='Live operational totals and recent records.' action={<Button size='sm' variant='outline' disabled={pending} onClick={()=>startTransition(()=>router.refresh())}>{pending?'Refreshing…':'Refresh dashboard'}</Button>} />
    {!snapshot ? <Alert variant='danger' title='Dashboard unavailable'>We could not load current totals. Refresh to try again. No sample values are shown.</Alert> : <>
      <div className='dashboard-update'><span>Updated {dashboardDate(snapshot.data.asOf)} (Manila)</span><span>All-time totals unless noted.{pending?' Refreshing...':''}</span></div>
      {snapshot.kind==='booking'?<Booking data={snapshot.data}/>:<Accounting data={snapshot.data}/>}</>}
  </div>;
}
function Booking({data:d}:{data:BookingSummary}) {
  const total=d.fleet.reduce((n,r)=>n+r.total,0), operational=d.fleet.reduce((n,r)=>n+r.operational,0);
  return <><Stats items={[
    {label:'Bookings',value:d.totalBookings,note:'All booking states'},
    {label:'Under Review',value:d.underReview,note:'Awaiting staff review'},
    {label:'Upcoming Trips',value:d.upcomingTrips,note:'Confirmed or dispatched'},
    {label:'Operational Vehicles',value:operational,note:operational+' of '+total+' recorded vehicles'},
  ]}/><div className='staff-columns staff-dashboard-columns'><div className='staff-stack'>
    <Panel title='Recent Bookings' subtitle='Latest 6 booking requests' action={<Link className='staff-text-link' href='/staff/bookings'>Review queue →</Link>}>
      <div className='staff-table-wrap staff-responsive-table'><table className='staff-table booking-table'><thead><tr>{['Booking ID','Booking Type','Route/Package Name','Schedule','Passengers','Requested Vehicle','Booking Status'].map(h=><th scope='col' key={h}>{h}</th>)}</tr></thead><tbody>{d.recentBookings.map(r=><tr key={r.id}>
        <td data-label='Booking ID'><strong className='dashboard-booking-reference' title={r.id} aria-label={r.id}>{r.id.slice(0, 8).toUpperCase()}</strong><small>{humanize(r.salesChannel)}</small></td><td data-label='Booking Type'>{humanize(r.bookingType)}</td><td data-label='Route / package'>{r.route||'Route not recorded'}</td><td data-label='Schedule'>{dashboardDate(r.startDatetime)}<small>Until {dashboardDate(r.endDatetime)}</small></td><td data-label='Passengers'>{r.passengerCount}</td><td data-label='Requested Vehicle'>{humanize(r.vehicleType)}</td><td data-label='Booking Status'><Badge status={humanize(r.bookingStatus)}/>{r.bookingStatus==='BOOKING_REVIEW'?<Link className='staff-text-link' href={'/staff/bookings/'+r.id}>Review request</Link>:null}</td>
      </tr>)}</tbody></table>{!d.recentBookings.length?<Empty text='No bookings have been recorded yet.'/>:null}</div>
    </Panel></div><div className='staff-stack'>
    <Panel title='To Do' subtitle='Current queues and unpaid requests'>
      <Link className='staff-task' href='/staff/bookings'><strong>{d.underReview} booking reviews</strong><small>Requests requiring review resolution</small></Link>
      <Link className='staff-task' href='/accounting/assignments'><strong>{d.pendingAssignments} pending assignments</strong><small>Paid bookings needing allocation or recovery</small></Link>
      <Link className='staff-task' href='/accounting/deadlines'><strong>{d.awaitingPayment} awaiting payment</strong><small>Open the deadline queue to review overdue requests</small></Link>
      <Button href='/staff/bookings/new' size='sm' className='staff-button'>Create face-to-face booking</Button>
    </Panel>
    <Panel title='Fleet Readiness' subtitle='Operational status by vehicle category. Trip-specific availability still requires schedule, Driver and maintenance checks.'>
      {d.fleet.map(r=><div key={r.id} className='staff-task'><strong>{humanize(r.name)}</strong><small>{r.operational} of {r.total} operational ({r.total?Math.round(r.operational/r.total*100):0}%)</small></div>)}{!d.fleet.length?<Empty text='No vehicle categories have been recorded.'/>:null}
    </Panel></div></div></>;
}
function Accounting({data:d}:{data:AccountingSummary}) {
  return <><Stats items={[
    {label:'Gross Verified Collections',value:dashboardMoney(d.grossCollections),note:d.verifiedPayments+' verified PHP receipts, before refunds and fees'},
    {label:'Outstanding Unpaid Quotes',value:dashboardMoney(d.outstandingBalance),note:'Across '+d.unpaidBookings+' awaiting-payment bookings'},
    {label:'Refund Requests',value:d.refundRequests,note:'Recorded refunds in REQUESTED state'},
    {label:'Overdue Unpaid Bookings',value:d.overdueBookings,note:dashboardMoney(d.overdueBalance)+' past their payment deadline'},
  ]}/><div className='accounting-columns'>
    <Panel title='Recent payment activity' subtitle='Latest 6 PHP payment records, including pending and failed attempts' action={<Link className='staff-text-link' href='/accounting/payments'>Review pending receipts →</Link>}>
      <div className='staff-table-wrap staff-responsive-table'><table className='staff-table dashboard-payment-table'><thead><tr>{['Payment / Booking','Method','Amount','Recorded','Status'].map(h=><th scope='col' key={h}>{h}</th>)}</tr></thead><tbody>{d.recentPayments.map(r=><tr key={r.id}><td data-label='Payment / Booking'><strong className='dashboard-reference' title={`Payment ${r.id}`} aria-label={`Payment ${r.id}`}>Payment {dashboardReference(r.id)}</strong><small className='dashboard-reference-secondary' title={`Booking ${r.bookingId}`}>Booking {dashboardReference(r.bookingId)}</small></td><td data-label='Method'>{humanize(r.paymentMethod)}</td><td data-label='Amount' className='dashboard-money'>{dashboardMoney(r.amount)}</td><td data-label='Recorded'>{dashboardDate(r.createdAt)}</td><td data-label='Status' className='dashboard-status'><Badge status={humanize(r.paymentStatus)}/></td></tr>)}</tbody></table>{!d.recentPayments.length?<Empty text='No PHP payments have been recorded yet.'/>:null}</div>
    </Panel>
    <Panel title='Unpaid bookings requiring follow-up' subtitle='Earliest payment deadlines first. Unset deadlines appear last.' action={<Link className='staff-text-link' href='/accounting/deadlines'>Open overdue queue →</Link>}>
      {d.followUp.map(r=><div className='accounting-receivable' key={r.id}><div><strong className='dashboard-reference' title={r.id} aria-label={`Booking ${r.id}`}>Booking {dashboardReference(r.id)}</strong><small>Departure {dashboardDate(r.startDatetime)}</small><small>{r.paymentDueAt?'Due '+dashboardDate(r.paymentDueAt):'No payment deadline recorded'}</small></div><div><strong className='dashboard-money'>{dashboardMoney(r.outstandingBalance)}</strong><Badge status={r.paymentDueAt&&Date.parse(r.paymentDueAt)<=Date.parse(d.asOf)?'Overdue':'Awaiting Payment'}/></div></div>)}{!d.followUp.length?<Empty text='No unpaid booking quotes require follow-up.'/>:null}
    </Panel>
    <Panel title='To Do' subtitle='Live Accounting queues'>
      <Link className='staff-task' href='/accounting/payments'><strong>{d.pendingReceipts} pending manual receipts</strong><small>Evidence awaiting verification</small></Link>
      <Link className='staff-task' href='/accounting/assignments'><strong>{d.pendingAssignments} pending assignments</strong><small>Allocation or recovery required</small></Link>
      <p className='p-4 text-sm text-muted-foreground'>Refunds, receivables ledgers and reports outside this dashboard remain preview screens. This summary does not process refunds or replace a financial ledger.</p>
    </Panel>
  </div></>;
}
