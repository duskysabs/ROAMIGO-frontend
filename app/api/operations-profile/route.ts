import { NextResponse } from 'next/server';
import { backendRequest, BackendRequestError } from '@/lib/api/backend';
import { getSessionState, getAccessToken } from '@/lib/auth/session';
import { isStaffRole } from '@/lib/auth/roles';
const json=(value:unknown,status=200)=>NextResponse.json(value,{status,headers:{'Cache-Control':'no-store'}});
async function access(){const session=await getSessionState();if(session.status!=='authenticated')return {error:json({message:'Please sign in again.'},session.status==='unavailable'?503:401)};if(!isStaffRole(session.user.role))return {error:json({message:'Operator access required.'},403)};const token=await getAccessToken();return token?{token}:{error:json({message:'Please sign in again.'},401)};}
function failure(error:unknown){return json({message:'Profile could not be saved or loaded. Please retry.'},error instanceof BackendRequestError&&[400,401,403].includes(error.status)?error.status:503);}
function fields(value:unknown){if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Invalid profile');const row=value as Record<string,unknown>;if(typeof row.firstName!=='string'||typeof row.lastName!=='string'||!(row.phoneNumber==null||typeof row.phoneNumber==='string')||!(row.homeAddress==null||typeof row.homeAddress==='string'))throw Error('Invalid profile');return {firstName:row.firstName,lastName:row.lastName,phoneNumber:row.phoneNumber??'',homeAddress:row.homeAddress??''};}
export async function GET(){const auth=await access();if(auth.error)return auth.error;try{return json(fields(await backendRequest('user-profiles/me',{headers:{Authorization:`Bearer ${auth.token}`}})));}catch(error){return failure(error);}}
export async function PATCH(request:Request){
  if(request.headers.get('origin')!==new URL(process.env.APP_ORIGIN||request.url).origin)return json({message:'Origin denied.'},403);
  const auth=await access();if(auth.error)return auth.error;
  let body:unknown;try{body=await request.json();}catch{return json({message:'Invalid profile.'},400);}
  if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(key=>!['firstName','lastName','phoneNumber','homeAddress'].includes(key)))return json({message:'Invalid profile fields.'},400);
  const row=body as Record<string,unknown>;
  if(['firstName','lastName'].some(key=>typeof row[key]!=='string'||!String(row[key]).trim()||String(row[key]).length>100)||typeof row.phoneNumber!=='string'||(row.phoneNumber!==''&&!/^\+?[1-9]\d{7,14}$/.test(row.phoneNumber))||typeof row.homeAddress!=='string'||row.homeAddress.length>255)return json({message:'Check your name, international phone number and address.'},400);
  try{return json(fields(await backendRequest('user-profiles/me',{method:'PATCH',headers:{Authorization:`Bearer ${auth.token}`,'Content-Type':'application/json'},body:JSON.stringify({firstName:String(row.firstName).trim(),lastName:String(row.lastName).trim(),...(row.phoneNumber?{phoneNumber:row.phoneNumber}:{}),homeAddress:row.homeAddress.trim()})})));}catch(error){return failure(error);}
}
