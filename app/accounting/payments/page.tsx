import WorkspaceSkeleton from "@/components/staff/WorkspaceSkeleton";
import { Suspense } from 'react';
import { requireStaff } from '@/lib/auth/require-staff';
import { PaymentsWorkspace } from '@/components/operations/WorkspaceViews';
export default async function Payments(){await requireStaff('accounting');return <Suspense fallback={<WorkspaceSkeleton variant="table" heading label="Loading payments" />}><PaymentsWorkspace/></Suspense>;}
