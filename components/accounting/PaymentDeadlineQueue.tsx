"use client";
import WorkspaceSkeleton from "@/components/staff/WorkspaceSkeleton";
import { useEffect, useState } from 'react';
import { Alert, Button } from '@/components/ui';
import { PageHeading, Panel } from '@/components/staff/StaffUI';
import { parseOverduePage, type OverduePayment } from '@/lib/accounting/deadlines';
const date = (value: string) => new Date(value).toLocaleString('en-PH',{timeZone:'Asia/Manila',dateStyle:'medium',timeStyle:'short'});
export default function PaymentDeadlineQueue() {
  const [items,setItems]=useState<OverduePayment[]>([]); const [cursor,setCursor]=useState<string|null>(null); const [next,setNext]=useState<string|null>(null);
  const [revision,setRevision]=useState(0); const [loading,setLoading]=useState(true); const [error,setError]=useState('');
  useEffect(()=>{const controller=new AbortController();
    async function load(){setLoading(true);setError('');setItems([]);setNext(null);
      try { const response=await fetch('/api/accounting/deadlines'+(cursor?'?cursor='+encodeURIComponent(cursor):''),{cache:'no-store',signal:controller.signal}); const parsed=parseOverduePage(await response.json()); if(!response.ok||!parsed) throw new Error('The overdue queue could not be verified. Refresh to try again.'); if(!controller.signal.aborted){setItems(parsed.items);setNext(parsed.nextCursor);} }
      catch(failure){if(!controller.signal.aborted)setError(failure instanceof Error?failure.message:'Unable to load payment deadlines.');}
      finally{if(!controller.signal.aborted)setLoading(false);}
    } void load(); return()=>controller.abort();
  },[cursor,revision]);
  return <><PageHeading title="Payment Deadlines" description="Overdue bookings awaiting payment review. Times use Asia/Manila." action={<Button variant="outline" disabled={loading} onClick={()=>{setCursor(null);setRevision(value=>value+1);}}>Refresh</Button>} />
    <Alert>This queue does not cancel bookings. A provider session may still accept payment. Verify expiry or reconcile received funds before deciding the outcome.</Alert>
    {error&&<p role="alert">{error}</p>}
    <Panel title="Overdue payment review">{loading ? <WorkspaceSkeleton variant="table" label="Loading overdue bookings" /> : <div className="staff-table-wrap"><table className="staff-table"><thead><tr><th>Booking reference</th><th>Payment due</th><th>Departure</th><th>Channel</th><th>Evidence and next review</th></tr></thead><tbody>{items.map(row=><tr key={row.bookingId}><td className="break-all">{row.bookingId}</td><td>{date(row.paymentDueAt)}</td><td>{date(row.startDatetime)}</td><td>{row.salesChannel.replaceAll('_',' ')}</td><td>{row.providerReview==='KNOWN_SESSION'?'Provider session requires verification':row.providerReview==='AMBIGUOUS_SESSION'?'Provider session is unknown; investigate':'No recorded checkout'}<small>{row.paymentStates.length?row.paymentStates.join(', '):'No payment record'}{row.requiresFinancialReview?' · Financial review required':''}{row.allocationReviewRequired?' · Allocation review required':''}</small></td></tr>)}</tbody></table>{!error&&!items.length?<p className="p-5">No overdue bookings on this page.</p>:null}</div>}</Panel>
    <div className="flex gap-3">{cursor&&<Button variant="outline" disabled={loading} onClick={()=>setCursor(null)}>First page</Button>}{next&&<Button disabled={loading} onClick={()=>setCursor(next)}>Next page</Button>}</div>
  </>;
}
