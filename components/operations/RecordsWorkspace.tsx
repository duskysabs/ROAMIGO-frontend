"use client";

import Link from 'next/link';
import { useEffect, useState } from 'react';
import Button from '@/components/ui/button';
import { Alert } from '@/components/ui';
import { Badge, Empty, Modal, PageHeading, Panel, Stats } from '@/components/staff/StaffUI';
import { csvCell } from '@/lib/staff/data';
import { manilaMonth } from '@/lib/staff/workspace';
import { bookingActivityGroups, bookingGuidance, calendarDays, parseRecords, recordsForDay, type OperationsRecord, type RecordResource, type RecordsPage } from '@/lib/operations/records';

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
  return <dl className="operations-record-fields">{Object.entries(row.fields).map(([key,value])=><div key={key}><dt>{key}</dt><dd>{key==='Status'||key==='Deadline status'?<Badge status={value}/>:value}</dd></div>)}</dl>;
}

export function BookingRecord({id, onClose}: {id:string;onClose?:()=>void}) {
  const [data,setData]=useState<RecordsPage|null>(null),[error,setError]=useState(''),[revision,setRevision]=useState(0);
  useEffect(()=>{
    const controller=new AbortController();
    fetch(`/api/operations/bookings?id=${encodeURIComponent(id)}`,{cache:'no-store',signal:controller.signal})
      .then(async response=>{if(!response.ok)throw Error(response.status===404?'Booking not found.':response.status===401?'Your session expired. Sign in again to view this booking.':response.status===403?'Operator access is required.':'Booking details could not be loaded.');return parseRecords(await response.json());})
      .then(value=>{if(!controller.signal.aborted){setData(value);setError('');}})
      .catch(failure=>{if(!controller.signal.aborted)setError(failure instanceof Error?failure.message:'Unable to load booking.');});
    return()=>controller.abort();
  },[id,revision]);
  function refreshDetails(){setData(null);setError('');setRevision(value=>value+1);}
  const summary=data?.rows[0],guidance=summary?bookingGuidance(summary):null;
  const groups=bookingActivityGroups(data?.rows.slice(1)||[]);
  const body=<div className="operations-detail-body" aria-busy={!data&&!error}>
    <div className="operations-detail-actions"><Button variant="outline" size="sm" disabled={!data&&!error} onClick={refreshDetails}>Refresh details</Button>{onClose&&<Link href={`/staff/bookings/${id}`}>Open booking page</Link>}</div>
    {error?<Alert variant="danger"><p>{error}</p><Button variant="outline" size="sm" onClick={refreshDetails}>Retry booking details</Button></Alert>:!data?<p role="status">Loading booking details...</p>:!summary?<Empty text="No booking details returned. Refresh to retry."/>:<>
      {guidance&&<Panel title={guidance.title} subtitle="Next step"><div className="staff-form-pad"><p>{guidance.description}</p>{guidance.action&&<div className="operations-detail-actions"><Button href={guidance.action.href} size="sm">{guidance.action.label}</Button></div>}</div></Panel>}
      <Panel title="Booking summary"><RecordFields row={summary}/></Panel>
      <nav className="operations-record-tabs" aria-label="Booking activity sections">{groups.map((group,index)=><a key={group.title} href={`#booking-${id}-activity-${index}`}>{group.title} ({group.rows.length})</a>)}</nav>
      {groups.map((group,index)=><section key={group.title} id={`booking-${id}-activity-${index}`} aria-label={group.title} className="operations-booking-activity"><Panel title={group.title} subtitle={`${group.rows.length} recorded entries`}>{group.rows.length?group.rows.map(row=><div key={row.id} className="operations-booking-entry"><h3>{row.fields.Section||'Recorded activity'}</h3><RecordFields row={row}/></div>):<Empty text={group.empty}/>}</Panel></section>)}
    </>}
  </div>;
  return onClose?<Modal title="Booking details" onClose={onClose} wide>{body}</Modal>:<><PageHeading title="Booking details" description="Booking, financial evidence and Driver activity in one record." action={<Button href="/staff/bookings" variant="outline">Back to bookings</Button>}/>{body}</>;
}

function Calendar({month,rows,open}: {month:string;rows:OperationsRecord[];open:(id:string)=>void}) {
  const days=calendarDays(month),offset=new Date(`${month}-01T00:00:00Z`).getUTCDay();
  return <div className="operations-calendar-scroll"><div className="operations-calendar" role="group" aria-label={`Booking calendar ${month}`}>
    {['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'].map(day=><div className="operations-calendar-weekday" key={day}><abbr title={day}>{day.slice(0,3)}</abbr></div>)}
    {Array.from({length:offset},(_,index)=><div className="operations-calendar-blank" key={`blank-${index}`} aria-hidden="true"/>)}
    {days.map(day=><section className="operations-calendar-day" key={day} aria-label={day}><h3><time dateTime={day}>{Number(day.slice(-2))}</time></h3>{recordsForDay(rows,day).map(row=><button type="button" className="operations-calendar-event" key={row.id} onClick={()=>open(row.bookingId||row.id)}><strong>{row.fields.Customer}</strong><span>{row.fields.Route||'Booking'}</span><small>{row.fields.Status.replaceAll('_',' ')}</small></button>)}</section>)}
  </div></div>;
}

export default function RecordsWorkspace({resource, initialView='all', initialSearch='', customerId=''}:{resource:RecordResource;initialView?:string;initialSearch?:string;customerId?:string}) {
  const [month,setMonth]=useState(manilaMonth),[search,setSearch]=useState(initialSearch),[page,setPage]=useState(1),[view,setView]=useState(initialView);
  const [data,setData]=useState<RecordsPage|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState(''),[revision,setRevision]=useState(0);
  const [selected,setSelected]=useState<OperationsRecord|null>(null),[booking,setBooking]=useState<string|null>(null),[calendarView,setCalendarView]=useState(true);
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
  function exportCsv(){
    if(!data?.rows.length)return;
    const keys=Array.from(new Set(data.rows.flatMap(row=>Object.keys(row.fields))));
    const rows=[keys,...data.rows.map(row=>keys.map(key=>row.fields[key]||''))];
    const url=URL.createObjectURL(new Blob(['\uFEFF'+rows.map(row=>row.map(csvCell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
    const anchor=document.createElement('a');anchor.href=url;anchor.download=`roamigo-${resource}-${period?month:'page-'+page}.csv`;anchor.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  const summaryColumns: Partial<Record<RecordResource,string[]>> = {
    bookings:['Customer','Route','Departure','Status','Balance'],
    payments:['Customer','Amount','Status','Channel','Method','Recorded'],
    balances:['Customer','Quote','Received','Balance','Deadline','Deadline status'],
    refunds:['Customer','Amount','Status','Refund method','Processed'],
  };
  const columns=data?.rows[0]?(summaryColumns[resource]||Object.keys(data.rows[0].fields)):[];
  const open=(row:OperationsRecord)=>row.bookingId&&['bookings','calendar','balances'].includes(resource)?setBooking(row.bookingId):setSelected(row);
  const totalCounts=report?data?.rows.reduce((total,row)=>total+Number(row.fields.Bookings||row.fields.Transactions||0),0)||0:0;
  return <div className="operations-records">
    <PageHeading title={titles[resource]} description={descriptions[resource]} action={resource==='bookings'?<Button href="/staff/bookings/new">Create face-to-face booking</Button>:undefined}/>
    <div className="staff-filter-bar operations-record-filters">{customerId&&<Button href="/staff/bookings" variant="outline">Show all customers</Button>}
      {period?<label>Month<input type="month" value={month} onChange={event=>{if(event.target.value){setMonth(event.target.value);setPage(1);}}}/></label>:<label>Search customer or booking<input value={search} placeholder="Name or full booking reference" maxLength={100} onChange={event=>{setSearch(event.target.value);setPage(1);}}/></label>}
      {resource==='payments'&&<label>Payment status<select value={view} onChange={event=>{setView(event.target.value);setPage(1);}}><option value="all">All records</option><option value="pending">Pending payments</option><option value="history">Payment history</option></select></label>}
      {resource==='calendar'&&<Button variant="outline" onClick={()=>setCalendarView(value=>!value)}>{calendarView?'List view':'Calendar view'}</Button>}
      <Button variant="outline" disabled={loading} onClick={()=>setRevision(value=>value+1)}>Refresh</Button>
      {report&&<Button disabled={loading||!data?.rows.length||!!error} onClick={exportCsv}>Export report CSV</Button>}
    </div>
    {data?.metrics.length?<Stats items={data.metrics.map(metric=>({...metric,note:period?`Selected month: ${month}`:'Recorded totals'}))}/>:null}
    {loading?<p role="status" className="staff-empty">Loading live records...</p>:error?<Alert variant="danger">{error}</Alert>:data&&<>
      {report&&data.rows.length>0&&<Panel title="Status breakdown" subtitle="Counts for the selected month"><div className="operations-report-bars">{data.rows.map(row=>{
        const count=Number(row.fields.Bookings||row.fields.Transactions||0);
        return <div key={row.id}><div><span>{Object.values(row.fields).slice(0,resource==='reports'?1:3).join(' / ').replaceAll('_',' ')}</span><strong>{count}</strong></div><progress aria-label={`${Object.values(row.fields)[0]} count`} value={count} max={Math.max(totalCounts,1)}/></div>;
      })}</div></Panel>}
      <Panel title={resource==='calendar'?`${month} schedule`:report?'Report details':`${data.total} records`} subtitle={resource==='calendar'&&data.total>30?'Schedules are paginated. Use the page controls to view additional bookings in this month.':undefined}>
        {resource==='calendar'&&calendarView?<Calendar month={month} rows={data.rows} open={setBooking}/>:data.rows.length?<div className="staff-table-wrap staff-responsive-table"><table className="staff-table"><thead><tr>{columns.map(column=><th key={column} scope="col">{column}</th>)}<th scope="col">Details</th></tr></thead><tbody>{data.rows.map(row=><tr key={row.id}>{columns.map(column=><td key={column} data-label={column}>{column==='Status'||column==='Deadline status'?<Badge status={row.fields[column]||'Unknown'}/>:row.fields[column]}</td>)}<td data-label="Details"><Button variant="outline" size="sm" onClick={()=>open(row)}>{row.bookingId&&['bookings','calendar','balances'].includes(resource)?'Open booking':'View details'}</Button></td></tr>)}</tbody></table></div>:<Empty text={resource==='refunds'?'No refund records found. No refund has been inferred or simulated.':resource==='balances'?'No bookings awaiting payment match this search.':'No recorded data matches this selection.'}/>}
        {!report&&<div className="staff-pagination"><span>Page {page} of {Math.max(1,Math.ceil(data.total/30))}</span><div><Button variant="outline" size="sm" disabled={page===1} onClick={()=>setPage(value=>value-1)}>Previous</Button><Button variant="outline" size="sm" disabled={page*30>=data.total} onClick={()=>setPage(value=>value+1)}>Next</Button></div></div>}
      </Panel>
    </>}
    {selected&&<Modal title="Record details" onClose={()=>setSelected(null)}><RecordFields row={selected}/>{selected.bookingId&&<div className="staff-form-pad"><Button onClick={()=>{setBooking(selected.bookingId!);setSelected(null);}}>Open booking & activity</Button></div>}</Modal>}
    {booking&&<BookingRecord key={booking} id={booking} onClose={()=>setBooking(null)}/>}
  </div>;
}
