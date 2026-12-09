import type { ReactNode } from "react";
import Link from "next/link";
import { Card } from "@/components/ui";

export default function RecoveryPanel({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return <section className="bg-gradient-to-br from-surface-warm via-background to-background px-4 py-10 sm:px-6 sm:py-12">
    <Card padding="lg" className="mx-auto w-full max-w-md">
      <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
      <p className="mt-3 text-base leading-relaxed text-muted-foreground">{description}</p>
      <div className="mt-6">{children}</div>
      <Link href="/auth/login" className="mt-6 inline-flex min-h-12 items-center rounded-lg text-base font-semibold text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">Back to Log In</Link>
    </Card>
  </section>;
}
