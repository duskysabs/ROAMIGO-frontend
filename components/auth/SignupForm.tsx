"use client";

import Link from "next/link";
import { type FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { Alert, Button, FormField, Input } from "@/components/ui";

import { signupPasswordHint, validSignupPassword } from "@/lib/auth/password";
import PasswordInput from "./PasswordInput";

type SignupResult = {
  message?: string;
  nextStep?: "APPLICATION" | "COMPLETE_PROFILE" | "CONFIRM_EMAIL";
};

export default function SignupForm({
  redirectTo = "/my-bookings",
}: {
  redirectTo?: string;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmationEmail, setConfirmationEmail] = useState<string | null>(
    null,
  );

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const formData = new FormData(event.currentTarget);
    const email = String(formData.get("email") ?? "").trim();
    const password = String(formData.get("password") ?? "");
    const passwordConfirmation = String(
      formData.get("passwordConfirmation") ?? "",
    );

    if (!validSignupPassword(password)) {
      setError(signupPasswordHint);
      event.currentTarget.querySelector<HTMLInputElement>("#signup-password")?.focus();
      return;
    }
    if (password !== passwordConfirmation) {
      setError("The passwords do not match.");
      event.currentTarget.querySelector<HTMLInputElement>("#signup-password-confirmation")?.focus();
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const body = (await response.json().catch(() =>
        null,
      )) as SignupResult | null;

      if (!response.ok) {
        setError(body?.message ?? "Unable to create your account.");
        return;
      }

      if (body?.nextStep === "CONFIRM_EMAIL") {
        setConfirmationEmail(email);
        return;
      }

      if (body?.nextStep === "COMPLETE_PROFILE") {
        router.replace(
          `/auth/complete-profile?next=${encodeURIComponent(redirectTo)}`,
        );
        router.refresh();
        return;
      }

      router.replace(redirectTo);
      router.refresh();
    } catch {
      setError("Unable to reach the signup service. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  if (confirmationEmail) {
    return (
      <Alert className="mt-6 p-5" variant="success">
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-primary-foreground">
          <span aria-hidden="true" className="text-lg font-bold">
            ✓
          </span>
        </div>
        <h2 className="mt-4 text-xl font-bold text-foreground">
          Check Your Email
        </h2>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          We sent a confirmation link to <strong>{confirmationEmail}</strong>.
          Confirm your address, then return to log in and finish your profile.
        </p>
        <Link
          href={`/auth/login?next=${encodeURIComponent(redirectTo)}`}
          className="mt-5 inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          Continue to login
        </Link>
      </Alert>
    );
  }

  return (
    <form className="mt-6 space-y-4 sm:space-y-5" onSubmit={handleSubmit} onChange={() => setError(null)}>
      <FormField htmlFor="signup-email" label="Email address">
        <Input
          id="signup-email"
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          maxLength={254}
          disabled={isSubmitting}
          placeholder="you@example.com"
        />
      </FormField>

      <FormField htmlFor="signup-password" label="Password" hint="Use at least 8 characters.">
        <PasswordInput id="signup-password" name="password" autoComplete="new-password"
          placeholder="Create a password" required disabled={isSubmitting} />
      </FormField>

      <FormField htmlFor="signup-password-confirmation" label="Confirm password">
        <PasswordInput id="signup-password-confirmation" name="passwordConfirmation" autoComplete="new-password"
          placeholder="Re-enter your password" required disabled={isSubmitting} />
      </FormField>

      {error && <Alert variant="danger">{error}</Alert>}

      <Button
        type="submit"
        disabled={isSubmitting}
        className="min-h-12 w-full px-5 py-3 text-base disabled:cursor-not-allowed disabled:opacity-60 sm:text-sm"
      >
        {isSubmitting ? "Creating account..." : "Create account"}
      </Button>
    </form>
  );
}
