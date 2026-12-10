"use client";

import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import Button from '@/components/ui/button';
import { Alert } from '@/components/ui';
import Dialog from '@/components/ui/dialog';
import BookingCalendar from './BookingCalendar';
import OnlinePaymentSupport from '@/components/accounting/OnlinePaymentSupport';
import { useAccountingRecovery } from '@/components/accounting/AccountingRecovery';
import { Badge, Empty, Modal, PageHeading, Panel, Stats } from '@/components/staff/StaffUI';
import { csvCell } from '@/lib/staff/data';
import { manilaMonth } from '@/lib/staff/workspace';
import { bookingActivityGroups, bookingGuidance, recordsPageNumber, recordsReturnPath, manilaDate, parseRecords, type OperationsRecord, type RecordResource, type RecordsPage } from '@/lib/operations/records';
import { presentOperationsField } from '@/lib/operations/presentation';

const titles: Record<RecordResource,string> = {bookings:'Bookings',calendar:'Calendar',payments:'Payment records',balances:'Customer Balances',refunds:'Refunds',reports:'Reports','finance-reports':'Collection reports'};
const descriptions: Record<RecordResource,string> = {
  bookings:'All recorded bookings. Open a booking for payment, dispatch, Driver reports and turnaround details.',
  calendar:'Select a schedule to open its booking. Dates and times use Asia/Manila.',
  payments:'Recorded payments across PayMongo and manual channels, including successful and unsuccessful transactions.',
  balances:'Outstanding amounts on bookings awaiting payment. Verified online payments and approved manual receipts reduce the balance.',
  refunds:'Recorded refund evidence and method. An original payment channel does not prove that a refund was sent through that channel.',
  reports:'Booking status and quoted value for departures in the selected month.',
  'finance-reports':'Verified collections and completed refunds for the selected month. Collections are not accounting revenue.',
};

function RecordFields({ row }: {row:OperationsRecord}) {
  return <dl className="operations-record-fields">{Object.entries(row.fields).map(([key,value])=><div key={key}><dt>{key}</dt><dd>{key==='Status'||key==='Deadline status'?<Badge status={value}/>:<span className={["Route", "Notes", "Report", "Evidence"].includes(key) ? "booking-long-field" : undefined}>{presentOperationsField(key === 'Type' ? 'Booking type' : key, value)}</span>}</dd></div>)}</dl>;
}

function BookingSummary({row}: {row: OperationsRecord}) {
  const trip = ['Departure', 'Return', 'Passengers', 'Type', 'Channel', 'Route', 'Notes'];
  const payments = ['Quote', 'Received', 'Balance', 'Payment deadline'];
  const known = ['Customer', 'Phone', 'Status', ...trip, ...payments];
  const subset = (keys: string[]) => ({ ...row, fields: Object.fromEntries(Object.entries(row.fields).filter(([key]) => keys.includes(key))) });
  const extra = Object.keys(row.fields).filter(key => !known.includes(key));
  return <><div className="booking-record-overview flex flex-wrap items-start justify-between gap-5 rounded-xl border border-border bg-background p-5"><div><h2>{row.fields.Customer || 'Booking record'}</h2><p>Reference {(row.bookingId || row.id).slice(0,8).toUpperCase()}{row.fields.Phone ? ` · ${row.fields.Phone}` : ''}</p></div><Badge status={row.fields.Status || row.status || 'Unknown'} /></div>
    <div className="booking-detail-grid grid gap-6 lg:grid-cols-2"><Panel title="Trip & customer request"><RecordFields row={subset(trip)} />{extra.length > 0 && <details className="booking-record-metadata border-t border-border px-5 py-4"><summary>Full reference & additional details</summary><RecordFields row={subset(extra)} /></details>}</Panel><Panel title="Payment summary" subtitle="Recorded amounts and stored deadline"><RecordFields row={subset(payments)} /></Panel></div>
  </>;
}

export function BookingRecord({id, onClose, returnTo}: {id:string;onClose?:()=>void;returnTo?:string}) {
  const recovery = useAccountingRecovery();
  const [data,setData]=useState<RecordsPage|null>(null),[error,setError]=useState(''),[revision,setRevision]=useState(0);
  useEffect(()=>{
    const controller=new AbortController();
    fetch(`/api/operations/bookings?id=${encodeURIComponent(id)}`,{cache:'no-store',signal:controller.signal})
      .then(async response=>{if(!response.ok)throw Error(response.status===404?'Booking not found.':response.status===401?'Your session expired. Sign in again to view this booking.':response.status===403?'Operator access is required.':'Booking details could not be loaded.');return parseRecords(await response.json());})
      .then(value=>{if(!controller.signal.aborted){setData(value);setError('');}})
      .catch(failure=>{if(!controller.signal.aborted)setError(failure instanceof Error?failure.message:'Unable to load booking.');});
    return()=>controller.abort();
  },[id,revision,recovery.revision]);
  function refreshDetails(){setData(null);setError('');setRevision(value=>value+1);}
  const summary=data?.rows[0],guidance=summary?bookingGuidance(summary):null;
  const groups=bookingActivityGroups(data?.rows.slice(1)||[]);
  const body=<div className="operations-detail-body" aria-busy={!data&&!error}>
    <div className="operations-detail-actions"><Button variant="outline" size="sm" disabled={!data&&!error} onClick={refreshDetails}>Refresh details</Button></div>
    {error?<Alert variant="danger"><p>{error}</p><Button variant="outline" size="sm" onClick={refreshDetails}>Retry booking details</Button></Alert>:!data?<p role="status">Loading booking details...</p>:!summary?<Empty text="No booking details returned. Refresh to retry."/>:<>
      {guidance&&<Panel title={guidance.title} subtitle="Next step"><div className="staff-form-pad"><p>{guidance.description}</p>{guidance.action&&<div className="operations-detail-actions"><Button href={guidance.action.href} size="sm">{guidance.action.label}</Button></div>}</div></Panel>}
      <BookingSummary row={summary} />
      <OnlinePaymentSupport key={summary.id} booking={summary} />
      <nav className="operations-record-tabs" aria-label="Booking activity sections">{groups.map((group,index)=><a key={group.title} href={`#booking-${id}-activity-${index}`}>{group.title} ({group.rows.length})</a>)}</nav>
      {groups.map((group,index)=><section key={group.title} id={`booking-${id}-activity-${index}`} aria-label={group.title} className="operations-booking-activity"><Panel title={group.title} subtitle={`${group.rows.length} recorded entries`}>{group.rows.length?group.rows.map(row=><div key={row.id} className="operations-booking-entry"><h3>{row.fields.Section||'Recorded activity'}</h3><RecordFields row={row}/></div>):<Empty text={group.empty}/>}</Panel></section>)}
    </>}
  </div>;
  return onClose?<Dialog title="Booking details" size="wide" onClose={onClose} footer={<><Button href={`/staff/bookings/${id}?returnTo=${encodeURIComponent(recordsReturnPath(returnTo))}`}>Open booking page</Button><Button variant="outline" onClick={onClose}>Close details</Button></>}>{body}</Dialog>:<><PageHeading title="Booking details" description="Booking, financial evidence and Driver activity in one record." action={<Button href={recordsReturnPath(returnTo)} variant="outline">Back to records</Button>}/>{body}</>;
}

function Calendar({month,rows,open}: {month:string;rows:OperationsRecord[];open:(id:string)=>void}) {
  const params=useSearchParams(),pathname=usePathname();
  const today=manilaDate(new Date().toISOString());
  const selectedDay=params.get('day') || (today.startsWith(month) ? today : month+'-01');
  return <BookingCalendar month={month} rows={rows} open={open} selectedDay={selectedDay} onSelectDay={day=>{const next=new URLSearchParams(params.toString());next.set('day',day);window.history.replaceState(null,'',pathname+'?'+next);}} />;
}

export default function RecordsWorkspace({resource, initialView='all', initialSearch='', customerId='', navigation}:{resource:RecordResource;initialView?:string;initialSearch?:string;customerId?:string;navigation?:ReactNode}) {
  const params=useSearchParams(),pathname=usePathname();
  const monthParam=params.get('month');
  const month=monthParam&&/^(20[0-9]{2}|2100)-(0[1-9]|1[0-2])$/.test(monthParam)?monthParam:manilaMonth();
  const search=(params.get('search')??initialSearch).slice(0,100),page=recordsPageNumber(params.get('page'));
  const status=params.get('status');
  const view=resource==='payments'&&status&&['all','pending','history'].includes(status)?status:initialView;
  const returnTo=pathname+(params.toString()?'?'+params.toString():'');
  const calendarView=params.get('display')!=='list';
  const [data,setData]=useState<RecordsPage|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState(''),[revision,setRevision]=useState(0);
  const [selected,setSelected]=useState<OperationsRecord|null>(null),[booking,setBooking]=useState<string|null>(null);
  const period=['calendar','reports','finance-reports'].includes(resource),report=resource==='reports'||resource==='finance-reports';
  useEffect(()=>{
    const controller=new AbortController();
    const timer=setTimeout(async()=>{
      setLoading(true);setError('');setData(null);
      try {
        const query=new URLSearchParams({page:String(page),search,view,...(period?{month}:{}),...(customerId?{customerId}:{})});
        const response=await fetch(`/api/operations/${resource}?${query}`,{cache:'no-store',signal:controller.signal});
        if(!response.ok)throw Error(response.status===401?'Your session expired. Please sign in again.':response.status===403?'Operator access is required.':'Live records could not be loaded. Refresh to retry.');
        const parsed=parseRecords(await response.json()); if(!controller.signal.aborted)setData(parsed);
      }catch(failure){if(!controller.signal.aborted)setError(failure instanceof Error?failure.message:'Unable to load records.');}
      finally{if(!controller.signal.aborted)setLoading(false);}
    },200);
    return()=>{clearTimeout(timer);controller.abort();};
  },[resource,page,search,view,month,period,revision,customerId]);
  function updateFilters(changes:Record<string,string|null>){
    const next=new URLSearchParams(params.toString());
    for(const [key,value] of Object.entries(changes)){if(value===null||value==='')next.delete(key);else next.set(key,value);}
    setLoading(true);setData(null);setError('');setRevision(value=>value+1);
    window.history.replaceState(null,'',pathname+(next.toString()?'?'+next.toString():''));
  }
  function refreshRecords(){setLoading(true);setData(null);setError('');setRevision(value=>value+1);}
  function exportCsv(){
    if(!data?.rows.length)return;
    const keys=Array.from(new Set(data.rows.flatMap(row=>Object.keys(row.fields))));
    const rows=[keys,...data.rows.map(row=>keys.map(key=>row.fields[key]||''))];
    const url=URL.createObjectURL(new Blob(['\uFEFF'+rows.map(row=>row.map(csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
    const anchor=document.createElement('a');anchor.href=url;anchor.download=`roamigo-${resource}-${period?month:'page-'+page}.csv`;anchor.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  const summaryColumns: Partial<Record<RecordResource,string[]>> = {
    bookings:['Customer','Route','Departure','Status','Balance','Deadline status'],
    payments:['Customer','Amount','Status','Channel','Method','Recorded','Paid'],
    balances:['Customer','Quote','Received','Balance','Deadline','Deadline status'],
    refunds:['Customer','Amount','Status','Refund method','Processed'],
  };
  const columns=data?.rows[0]?(summaryColumns[resource]||Object.keys(data.rows[0].fields)):[];
  const open=(row:OperationsRecord)=>row.bookingId&&['bookings','calendar','balances'].includes(resource)?setBooking(row.bookingId):setSelected(row);
  const totalCounts=report?data?.rows.reduce((total,row)=>total+Number(row.fields.Bookings||row.fields.Transactions||0),0)||0:0;
  return <div className="operations-records operations-workspace" aria-busy={loading}>
    <PageHeading title={titles[resource]} description={descriptions[resource]} action={resource==='bookings'?<Button href="/staff/bookings/new">Create face-to-face booking</Button>:undefined}/>
    {navigation}
    {customerId && <div className="operations-action-buttons"><Button variant="outline" href={params.get('customerReturnTo')?.startsWith('/staff/customers?') ? recordsReturnPath(params.get('customerReturnTo')) : '/staff/customers'}>Back to customer directory</Button></div>}
    <div className="staff-filter-bar operations-record-filters">{customerId&&<Button href="/staff/bookings" variant="outline">Show all customers</Button>}
      {period?<label>Month<input type="month" value={month} onChange={event=>{if(event.target.value)updateFilters({month:event.target.value,page:null});}}/></label>:<label>Search customer or booking<input value={search} placeholder="Name or full booking reference" maxLength={100} onChange={event=>{updateFilters({search:event.target.value,page:null});}}/></label>}
      {resource==='payments'&&<label>Payment status<select value={view} onChange={event=>{updateFilters({status:event.target.value,page:null});}}><option value="all">All records</option><option value="pending">Pending payments</option><option value="history">Payment history</option></select></label>}
      {resource==='calendar'&&<Button variant="outline" onClick={()=>updateFilters({display:calendarView?'list':null})}>{calendarView?'List view':'Calendar view'}</Button>}
      <Button variant="outline" disabled={loading} onClick={refreshRecords}>Refresh</Button>{(search||params.has('status')||params.has('page'))&&<Button variant="quiet" onClick={()=>updateFilters({search:null,status:null,page:null})}>Clear filters</Button>}
      {report&&<Button disabled={loading||!data?.rows.length||!!error} onClick={exportCsv}>Export report CSV</Button>}
    </div>
    {resource==='payments'&&<Alert title={view==='pending'?'Pending payment records':view==='history'?'Payment history':'All payment records'}>{view==='pending'?'Pending includes recorded PayMongo checkouts and manual receipts awaiting a result. It does not mean payment succeeded.':view==='history'?'History includes successful, failed, rejected and other resolved payment records. Check each status, channel and method before treating it as a collection.':'Online checkouts and manual receipts appear here once recorded. Bookings with no payment record are shown under Customer balances & deadlines.'}</Alert>}
    {data?.metrics.length?<Stats items={data.metrics.map(metric=>({...metric,note:period?`Selected month: ${month}`:'Recorded totals'}))}/>:null}
    {loading?<p role="status" className="staff-empty">Loading live records...</p>:error?<Alert variant="danger"><p>{error}</p><Button variant="outline" size="sm" onClick={refreshRecords}>Retry records</Button></Alert>:data&&<>
      {report&&data.rows.length>0&&<Panel title="Status breakdown" subtitle="Counts for the selected month"><div className="operations-report-bars">{data.rows.map(row=>{
        const count=Number(row.fields.Bookings||row.fields.Transactions||0);
        return <div key={row.id}><div><span>{Object.entries(row.fields).slice(0,resource==='reports'?1:3).map(([key,value])=>presentOperationsField(key,value)).join(' / ')}</span><strong>{count}</strong></div><progress aria-label={`${Object.values(row.fields)[0]} count`} value={count} max={Math.max(totalCounts,1)}/></div>;
      })}</div></Panel>}
      <Panel title={resource==='calendar'?`${month} schedule`:report?'Report details':`${data.total} records`} subtitle={resource==='calendar'&&data.total>30?'Schedules are paginated. Use the page controls to view additional bookings in this month.':undefined}>
        {resource==='calendar'&&calendarView?<Calendar month={month} rows={data.rows} open={setBooking}/>:data.rows.length?<div className="staff-table-wrap staff-responsive-table"><table className="staff-table"><caption className="sr-only">{titles[resource]}, {data.total} matching records</caption><thead><tr>{columns.map(column=><th key={column} scope="col">{column}</th>)}<th scope="col">Details</th></tr></thead><tbody>{data.rows.map(row=><tr key={row.id}>{columns.map(column=><td key={column} data-label={column}>{column==='Status'||column==='Deadline status'?<Badge status={row.fields[column]||'Unknown'}/>:resource==='bookings'&&column==='Customer'?<><strong>{row.fields.Customer}</strong><span className="booking-reference">Reference {(row.bookingId||row.id).slice(0,8).toUpperCase()}</span></>:presentOperationsField(column,row.fields[column])}</td>)}<td data-label="Details"><Button variant="outline" size="sm" aria-label={`${row.bookingId&&['bookings','calendar','balances'].includes(resource)?'Open booking':'View record'} ${row.fields.Customer||row.id}, ${row.id.slice(0,8)}`} onClick={()=>open(row)}>{row.bookingId&&['bookings','calendar','balances'].includes(resource)?'Open booking':'View details'}</Button></td></tr>)}</tbody></table></div>:<Empty text={resource==='refunds'?'No refund records found. No refund has been inferred or simulated.':resource==='balances'?'No bookings awaiting payment match this search.':resource==='payments'&&view==='pending'?'No pending payment records match this search. Unpaid bookings without a payment record are listed under Customer balances & deadlines.':resource==='payments'&&view==='history'?'No completed, failed or otherwise resolved payment records match this search.':'No recorded data matches this selection.'}/>}
        {!report&&<div className="staff-pagination"><span>Page {page} of {Math.max(1,Math.ceil(data.total/30))}</span><div><Button variant="outline" size="sm" disabled={page===1} onClick={()=>updateFilters({page:String(page-1)})}>Previous</Button><Button variant="outline" size="sm" disabled={page*30>=data.total} onClick={()=>updateFilters({page:String(page+1)})}>Next</Button></div></div>}
      </Panel>
    </>}
    {selected&&<Modal title="Record details" onClose={()=>setSelected(null)} footer={<>{selected.bookingId&&<Button onClick={()=>{setBooking(selected.bookingId!);setSelected(null);}}>Open booking & activity</Button>}<Button variant="outline" onClick={()=>setSelected(null)}>Close details</Button></>}><RecordFields row={selected}/></Modal>}
    {booking&&<BookingRecord key={booking} id={booking} returnTo={returnTo} onClose={()=>setBooking(null)}/>}
  </div>;
}
