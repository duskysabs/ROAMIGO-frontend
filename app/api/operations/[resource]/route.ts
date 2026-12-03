import { NextResponse } from 'next/server';
import { backendRequest, BackendRequestError } from '@/lib/api/backend';
import { getSessionState, getAccessToken } from '@/lib/auth/session';
import { isStaffRole } from '@/lib/auth/roles';
import { parseRecords, recordId, recordResources, type RecordResource } from '@/lib/operations/records';
const json = (value: unknown, status = 200) => NextResponse.json(value,{status,headers:{'Cache-Control':'no-store'}});
export async function GET(request: Request, context: { params: Promise<{resource:string}> }) {
  const {resource}=await context.params;
  if (!recordResources.includes(resource as RecordResource)) return json({message:'Unknown resource'},404);
  const session=await getSessionState();
  if(session.status!=='authenticated') return json({message:'Please sign in again.'},session.status==='unavailable'?503:401);
  if(!isStaffRole(session.user.role)) return json({message:'Operator access required.'},403);
  const token=await getAccessToken(); if(!token)return json({message:'Please sign in again.'},401);
  const input=new URL(request.url).searchParams;
  if([...input.keys()].some(key=>!['page','month','search','view','id','customerId'].includes(key)))return json({message:'Unknown filter'},400);
  const page=Number(input.get('page')||1),month=input.get('month'),search=input.get('search')||'',view=input.get('view')||'all',id=input.get('id'),customerId=input.get('customerId');
  if(customerId&&(!recordId(customerId)||resource!=='bookings'))return json({message:'Invalid customer filter'},400);
  if(!Number.isSafeInteger(page)||page<1||search.length>100||(month&&!/^(20\d{2}|2100)-(0[1-9]|1[0-2])$/.test(month))||!['all','pending','history','unpaid'].includes(view)||(id&&(!recordId(id)||resource!=='bookings')))return json({message:'Invalid filter'},400);
  const params=new URLSearchParams({page:String(page),limit:'30',view});
  if(customerId)params.set('customerId',customerId);
  if(month)params.set('month',month); if(search)params.set('search',search);
  try {
    const path=id?`staff/records/bookings/${id}`:`staff/records/${resource}?${params}`;
    return json(parseRecords(await backendRequest(path,{headers:{Authorization:`Bearer ${token}`}})));
  }catch(error){const status=error instanceof BackendRequestError&&[400,401,403,404,429].includes(error.status)?error.status:503;return json({message:status===404?'Record not found.':'Live records could not be loaded. Please retry.'},status);}
}
