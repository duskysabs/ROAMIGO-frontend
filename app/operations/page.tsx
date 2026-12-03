import { redirect } from "next/navigation";
import { requireStaff } from "@/lib/auth/require-staff";

export default async function OperationsPage() {
  await requireStaff("booking");
  redirect("/staff");
}
