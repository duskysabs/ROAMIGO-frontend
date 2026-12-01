'use client';
import {useRef,useState} from 'react';
import {useRouter} from 'next/navigation';
import {Alert,Button,Card} from '@/components/ui';
import Textarea from '@/components/ui/textarea';
export default function CancelUnpaidBooking({bookingId}:{bookingId:string}) {
  const router=useRouter(); const [open,setOpen]=useState(false),[reason,setReason]=useState(''),[confirmed,setConfirmed]=useState(false),[busy,setBusy]=useState(false),[uncertain,setUncertain]=useState(false),[done,setDone]=useState(false),[error,setError]=useState('');
  const command=useRef<{reason:string}|null>(null),inFlight=useRef(false);
  async function cancel(){
    if(inFlight.current||done)return;
    if(!uncertain){if(!confirmed||reason.trim().length<3)return;command.current={reason:reason.trim()};}
    if(!command.current)return;
    inFlight.current=true;setBusy(true);setError('');
    try{
      const response=await fetch('/api/bookings/'+bookingId+'/cancel',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(command.current)});
      if(!response.ok){setUncertain(response.status>=500||response.status===401||uncertain);setError(response.status===409?'Payment, checkout or assignment requires review. Reload the booking and contact Planet J before another action.':response.status===401?'Log in in another tab, then retry this cancellation.':'Cancellation could not be confirmed. Check the booking or retry the same request.');return;}
      const result:unknown=await response.json();
      if(!result||typeof result!=='object'||!('bookingId'in result)||result.bookingId!==bookingId||!('bookingStatus'in result)||result.bookingStatus!=='CANCELLED')throw Error('Invalid result');
      setDone(true);setUncertain(false);router.refresh();
    }catch{setUncertain(true);setError('The result is uncertain. Retry this same cancellation before taking another action.');}
    finally{inFlight.current=false;setBusy(false);}
  }
  return <Card className='mt-6 space-y-4'><h2 className='text-xl font-bold'>Cancel unpaid booking</h2><p className='text-sm text-muted-foreground'>Cancellation is available only while the server confirms there is no received payment or active assignment. An existing online checkout may need support review first. This does not request a refund.</p>
    {done?<Alert variant='success'>Your unpaid booking was cancelled.</Alert>:!open?<Button variant='outline' onClick={()=>setOpen(true)}>Request cancellation</Button>:<>
      <label className='block space-y-2'><span className='font-semibold'>Cancellation reason</span><Textarea value={reason} onChange={event=>setReason(event.target.value)} minLength={3} maxLength={500} disabled={busy||uncertain}/></label>
      <label className='flex items-start gap-3 text-sm'><input type='checkbox' checked={confirmed} onChange={event=>setConfirmed(event.target.checked)} disabled={busy||uncertain}/><span>I want to cancel this booking. This ends the request and does not record a refund.</span></label>
      {error?<Alert variant='warning'>{error}</Alert>:null}<div className='flex flex-wrap gap-3'><Button disabled={busy||(!uncertain&&(!confirmed||reason.trim().length<3))} onClick={()=>void cancel()}>{busy?'Checking cancellation...':uncertain?'Retry same cancellation':'Confirm cancellation'}</Button>{!uncertain?<Button variant='outline' disabled={busy} onClick={()=>setOpen(false)}>Keep booking</Button>:null}<Button variant='outline' disabled={busy} onClick={()=>router.refresh()}>Refresh booking status</Button></div>
    </>}
  </Card>;
}
