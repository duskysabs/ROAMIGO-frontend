"use client";
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import RecordsWorkspace from './RecordsWorkspace';
import BookingReviewsView from '@/components/staff/BookingReviewsView';
import { recordId } from '@/lib/operations/records';
import AccountingOperations from '@/components/accounting/AccountingOperations';

function Tabs({items,active}:{items:{href:string;label:string;key:string}[];active:string}) {
  return <nav className="operations-record-tabs" aria-label="Record views">{items.map(item=><Link key={item.key} href={item.href} aria-current={active===item.key?'page':undefined}>{item.label}</Link>)}</nav>;
}
export function BookingsWorkspace(){
  const params=useSearchParams();const view=params.get('view')||'all';const search=params.get('search')||'';const customerId=params.get('customerId')||'';
  const navigation = <Tabs active={view} items={[{key:'all',label:'All bookings',href:'/staff/bookings'},{key:'calendar',label:'Calendar',href:'/staff/bookings?view=calendar'},{key:'reviews',label:'Booking reviews',href:'/staff/bookings?view=reviews'}]}/>;
  return view==='reviews'?<BookingReviewsView navigation={navigation}/>:<RecordsWorkspace key={view+customerId} resource={view==='calendar'?'calendar':'bookings'} initialSearch={search} customerId={customerId} navigation={navigation}/>;
}
export function PaymentsWorkspace(){
  const params=useSearchParams();const view=params.get('view')||'records';const bookingId=params.get('bookingId');
  const navigation=<Tabs active={view} items={[{key:'records',label:'All payments',href:'/accounting/payments'},{key:'pending',label:'Pending payments',href:'/accounting/payments?view=pending'},{key:'review',label:'Manual receipt review',href:'/accounting/payments?view=review'},{key:'history',label:'Payment history',href:'/accounting/payments?view=history'},{key:'balances',label:'Customer balances & deadlines',href:'/accounting/payments?view=balances'}]}/>;
  return view==='review'?<AccountingOperations key={bookingId||'review'} resource="payments" initialBookingId={recordId(bookingId)?bookingId:undefined} navigation={navigation}/>:<RecordsWorkspace key={view} resource={view==='balances'?'balances':'payments'} initialView={view==='history'?'history':view==='pending'?'pending':'all'} navigation={navigation}/>;
}
export function ReportsWorkspace(){
  const view=useSearchParams().get('view')||'bookings';
  return <RecordsWorkspace key={view} resource={view==='collections'?'finance-reports':'reports'} navigation={<Tabs active={view} items={[{key:'bookings',label:'Booking statistics',href:'/staff/reports'},{key:'collections',label:'Collections & refunds',href:'/staff/reports?view=collections'}]}/>} />;
}
