import { Suspense } from 'react';
import { requireStaff } from '@/lib/auth/require-staff';
import { ReportsWorkspace } from '@/components/operations/WorkspaceViews';
export default async function Reports(){await requireStaff('booking');return <Suspense fallback={<p role="status">Loading reports...</p>}><ReportsWorkspace/></Suspense>;}
