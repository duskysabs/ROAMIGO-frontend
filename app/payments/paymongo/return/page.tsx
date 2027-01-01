import { notFound, redirect } from "next/navigation";

export default async function PaymongoReturnPage({ searchParams }: { searchParams: Promise<{ bookingId?: string }> }) {
  const { bookingId } = await searchParams;
  if (!bookingId || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(bookingId)) notFound();
  redirect(`/my-bookings/${bookingId}?checkout=returned`);
}
