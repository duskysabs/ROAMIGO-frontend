import { Suspense } from 'react';
import { requireStaff } from '@/lib/auth/require-staff';
import { BookingsWorkspace } from '@/components/operations/WorkspaceViews';
export default async function StaffBookings(){await requireStaff('booking');return <Suspense fallback={<p role="status">Loading booking workspace...</p>}><BookingsWorkspace/></Suspense>;}
