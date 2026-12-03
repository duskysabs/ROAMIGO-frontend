import { requireStaff } from '@/lib/auth/require-staff';
import BookingReviewDetails from '@/components/staff/BookingReviewDetails';
import { BookingRecord } from '@/components/operations/RecordsWorkspace';
export default async function StaffBookingPage({params,searchParams}:{params:Promise<{bookingId:string}>;searchParams:Promise<{review?:string}>}){
  const actor=await requireStaff('booking');const {bookingId}=await params;const {review}=await searchParams;
  return review==='1'?<BookingReviewDetails id={bookingId} actorUserId={actor.id} isAdmin={actor.role==='ADMIN'}/>:<BookingRecord id={bookingId}/>;
}
