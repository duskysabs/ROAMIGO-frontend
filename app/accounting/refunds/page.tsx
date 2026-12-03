import { requireStaff } from '@/lib/auth/require-staff';
import RecordsWorkspace from '@/components/operations/RecordsWorkspace';
export default async function Refunds(){await requireStaff('accounting');return <RecordsWorkspace resource="refunds"/>;}
