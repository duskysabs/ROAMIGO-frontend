"use client";
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Alert, Button, Card, EmptyState, FormField, Input, Dialog } from '@/components/ui';
import { PageHeading } from '@/components/staff/StaffUI';
type Key = {id:string;name:string;prefix:string;expiresAt:string;revokedAt:string|null;lastUsedAt:string|null;requestCount:string};
const record = (v:unknown): v is Record<string,unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
function isKey(v:unknown): v is Key { return record(v) && ['id','name','prefix','expiresAt','requestCount'].every(k=>typeof v[k]==='string') && [v.revokedAt,v.lastUsedAt].every(x=>x===null||typeof x==='string'); }
async function command(body:Record<string,unknown>) {
  const response=await fetch('/api/admin/integrations',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(30000)});
  const value:unknown=await response.json();
  if(!response.ok) throw Error(record(value)&&typeof value.message==='string'?value.message:'Request could not be confirmed. Refresh before retrying.');
  return value;
}
export default function IntegrationsWorkspace() {
  const [keys,setKeys]=useState<Key[]>([]),[loading,setLoading]=useState(true),[revision,setRevision]=useState(0),[error,setError]=useState(''),[busy,setBusy]=useState(false),[secret,setSecret]=useState(''),[pending,setPending]=useState<Key|null>(null),[uncertain,setUncertain]=useState(false);
  const [checkedAt, setCheckedAt] = useState(0);
  const inFlight=useRef(false);
  useEffect(() => {
    const now = Date.now();
    const upcoming = keys.filter(key => !key.revokedAt).map(key => Date.parse(key.expiresAt)).filter(expiry => expiry > now);
    if (!upcoming.length) return;
    const timer = setTimeout(() => setCheckedAt(Date.now()), Math.min(2147483647, Math.max(1, Math.min(...upcoming) - now)));
    return () => clearTimeout(timer);
  }, [keys, checkedAt]);
  useEffect(()=>{const abort=new AbortController();fetch('/api/admin/integrations',{cache:'no-store',signal:AbortSignal.any([abort.signal,AbortSignal.timeout(30000)])}).then(async response=>{const value:unknown=await response.json();if(!response.ok||!Array.isArray(value)||!value.every(isKey)) throw Error('Integrations could not be loaded. Refresh to retry.');if(!abort.signal.aborted){setKeys(value);setCheckedAt(Date.now());setError('');setUncertain(false);}}).catch(e=>{if(!abort.signal.aborted)setError(e instanceof Error?e.message:'Unable to load integrations.');}).finally(()=>{if(!abort.signal.aborted)setLoading(false);});return()=>abort.abort();},[revision]);
  async function create(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();if(inFlight.current)return;const form=event.currentTarget;const data=new FormData(form);inFlight.current=true;setBusy(true);setError('');
    try { const expiresAt=new Date(String(data.get('expiresAt'))+'T23:59:59+08:00').toISOString(); const result=await command({operation:'create',name:data.get('name'),expiresAt});if(!record(result)||typeof result.secret!=='string')throw Error('Key creation could not be verified. Refresh before creating another key.');setSecret(result.secret);form.reset();setLoading(true);setRevision(n=>n+1); }
    catch(e){setError(e instanceof Error?e.message:'Creation could not be confirmed.');setUncertain(true);}finally{inFlight.current=false;setBusy(false);}
  }
  async function revoke(){if(!pending||inFlight.current)return;inFlight.current=true;setBusy(true);setError('');try{await command({operation:'revoke',id:pending.id,confirmed:true});setPending(null);setLoading(true);setRevision(n=>n+1);}catch(e){setError(e instanceof Error?e.message:'Revocation could not be confirmed.');setPending(null);setUncertain(true);}finally{inFlight.current=false;setBusy(false);}}
  return <div className="admin-integrations"><PageHeading title="Integrations" description="Issue server-side keys for read-only catalog access. Keys cannot access bookings, people, payments or prices." />
    {error&&<Alert variant="danger">{error}</Alert>}
    <Card><h2 className="text-lg font-semibold">Create partner key</h2><p className="mt-2 text-sm text-muted-foreground">Permission: catalog:read. Limit: 60 requests per minute. Expiry is required within 365 days. Never place a secret key in browser code.</p>
      <form onSubmit={create} className="mt-5 space-y-4"><fieldset disabled={busy||loading||uncertain||Boolean(secret)} className="space-y-4"><legend className="sr-only">Partner key details</legend><FormField htmlFor="partner-name" label="Partner name"><Input id="partner-name" name="name" required minLength={2} maxLength={100} /></FormField><FormField htmlFor="partner-expiry" label="Expiry date (Philippine time)"><Input id="partner-expiry" name="expiresAt" type="date" required /></FormField><Button type="submit">{busy?'Saving...':'Create key'}</Button></fieldset></form>
    </Card>
    <Button variant="outline" disabled={busy||loading} onClick={()=>{setLoading(true);setRevision(n=>n+1);}}>Refresh integrations</Button>
    {loading?<p role="status">Loading integrations...</p>:!keys.length?<EmptyState title="No partner keys" description="Create a key for an approved catalog integration." />:<div className="admin-record-list">{keys.map(key=><Card key={key.id} className="admin-card admin-integration-record"><h2 className="font-semibold break-words">{key.name}</h2><p className="text-sm">{key.revokedAt?'Revoked':Date.parse(key.expiresAt)<=checkedAt?'Expired':'Active'} · catalog:read · {key.prefix}...</p><p className="text-sm">Expires {new Date(key.expiresAt).toLocaleString('en-PH',{timeZone:'Asia/Manila'})} (Philippine time)</p><p className="text-sm">Requests: {key.requestCount}. Last used: {key.lastUsedAt?new Date(key.lastUsedAt).toLocaleString('en-PH',{timeZone:'Asia/Manila'}):'Never'}</p>{!key.revokedAt&&<Button variant="outline" disabled={busy||uncertain} onClick={()=>setPending(key)}>Revoke key</Button>}</Card>)}</div>}
    {secret&&<Dialog title="Save your partner key" onClose={()=>setSecret('')}><p className="mb-4 text-sm">This key is shown only once. Store it securely on the partner server. If lost, revoke it and create another.</p><Input aria-label="New partner API key" readOnly value={secret} /><Button className="mt-4" onClick={()=>setSecret('')}>I have saved the key</Button></Dialog>}
    {pending&&<Dialog title="Revoke partner key?" busy={busy} onClose={()=>setPending(null)}><p className="mb-4">Revoke access for {pending.name}? Future requests using this key will be rejected. Already accepted requests may finish.</p><Button disabled={busy} onClick={()=>void revoke()}>{busy?'Revoking...':'Confirm revocation'}</Button></Dialog>}
  </div>;
}
