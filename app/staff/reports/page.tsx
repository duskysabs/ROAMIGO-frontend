import WorkspaceSkeleton from "@/components/staff/WorkspaceSkeleton";
import { Suspense } from 'react';
import { requireStaff } from '@/lib/auth/require-staff';
import { ReportsWorkspace } from '@/components/operations/WorkspaceViews';
export default async function Reports(){await requireStaff('booking');return <Suspense fallback={<WorkspaceSkeleton variant="report" heading label="Loading reports" />}><ReportsWorkspace/></Suspense>;}
