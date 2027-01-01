import WorkspaceSkeleton from "@/components/staff/WorkspaceSkeleton";
import { Suspense } from 'react';
import { requireStaff } from '@/lib/auth/require-staff';
import { BookingsWorkspace } from '@/components/operations/WorkspaceViews';
export default async function StaffBookings(){await requireStaff('booking');return <Suspense fallback={<WorkspaceSkeleton variant="table" heading label="Loading booking workspace" />}><BookingsWorkspace/></Suspense>;}
