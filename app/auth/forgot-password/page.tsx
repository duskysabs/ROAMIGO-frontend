import type { Metadata } from "next";
import RecoveryPanel from "@/components/auth/RecoveryPanel";
import ForgotPasswordForm from "@/components/auth/ForgotPasswordForm";

export const metadata: Metadata = { title: "Forgot Password | ROAMIGO", robots: { index: false, follow: false }, referrer: "no-referrer" };
export default function ForgotPasswordPage() {
  return <RecoveryPanel title="Forgot Your Password?" description="Enter your email to request a reset link."><ForgotPasswordForm /></RecoveryPanel>;
}
