import { requireStaff } from '@/lib/auth/require-staff';
import PaymentDeadlineQueue from '@/components/accounting/PaymentDeadlineQueue';
export default async function Page() { await requireStaff('accounting'); return <PaymentDeadlineQueue />; }
