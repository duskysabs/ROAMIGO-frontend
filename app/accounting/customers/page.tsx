import { redirect } from 'next/navigation';
import { requireStaff } from '@/lib/auth/require-staff';
export default async function Page(){await requireStaff('accounting');redirect('/accounting/payments?view=balances');}
