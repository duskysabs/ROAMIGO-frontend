import type { Metadata } from "next";
import RecoveryPanel from "@/components/auth/RecoveryPanel";
import ResetPasswordForm from "@/components/auth/ResetPasswordForm";

export const metadata: Metadata = { title: "Reset password | ROAMIGO", robots: { index: false, follow: false }, referrer: "no-referrer" };
export default function ResetPasswordPage() {
  return <RecoveryPanel title="Choose a new password" description="Verify the link from your reset email, then enter and confirm your new password."><ResetPasswordForm /></RecoveryPanel>;
}
