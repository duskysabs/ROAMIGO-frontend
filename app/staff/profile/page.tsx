import { requireStaff } from '@/lib/auth/require-staff';
import ProfileSettings from '@/components/operations/ProfileSettings';
export default async function Page(){await requireStaff('booking');return <ProfileSettings/>;}
