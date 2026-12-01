"use client";

import { useState } from "react";
import Link from "next/link";
import { Button, Card, TextField, Notification } from "@/components/ui";
import { emailProblem, passwordProblem } from "@/lib/auth/email-rules";

interface FormErrors {
  fullName?: string;
  email?: string;
  phone?: string;
  password?: string;
  confirmPassword?: string;
  terms?: string;
}

export default function SignupPage() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [terms, setTerms] = useState(false);
  const [errors, setErrors] = useState<FormErrors>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const validate = (): boolean => {
    const next: FormErrors = {};
    if (!fullName.trim()) next.fullName = "Full name is required.";
    const maybeProblem = emailProblem(email);
    if (maybeProblem) next.email = maybeProblem;
    if (!phone && phone.trim().length > 0 && !/^\+?[\d\s-]{7,}$/.test(phone.trim())) {
      next.phone = "Enter a valid phone number.";
    }
    if (!password) next.password = "Password is required.";
    else {
      const pwProblem = passwordProblem(password);
      if (pwProblem) next.password = pwProblem;
      else if (email.includes("@") && password.toLowerCase().includes(email.split("@")[0])) {
        next.password = "Password must not contain your email address.";
      }
    }
    if (password !== confirmPassword) next.confirmPassword = "Passwords do not match.";
    if (!terms) next.terms = "You must accept the Terms of Service and Privacy Policy.";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    setServerError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "register",
          fullName,
          email,
          phone: phone || undefined,
          password,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Registration failed.");
      // Full navigation so session cookie syncs across all pages
      window.location.href = data.verifyUrl
        ? data.verifyUrl
        : "/dashboard?registered=1";
    } catch (e) {
      setServerError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto flex max-w-sm flex-col items-center px-4 py-16">
      <div className="flex items-center gap-2 mb-1">
        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600 text-sm font-bold text-white">W</span>
        <h1 className="text-2xl font-bold text-[var(--color-text)] dark:text-[var(--color-text)]">Create account</h1>
      </div>
      <p className="mt-1 text-sm text-[var(--color-text-muted)] dark:text-[var(--color-text-muted)]">
        Save your writing history and use every tool without limits.
      </p>

      <Card className="mt-6 w-full space-y-4 p-6">
        {serverError && <Notification kind="error" message={serverError} />}

        <form onSubmit={submit}>
          <TextField
            label="Full name *"
            value={fullName}
            onChange={setFullName}
            error={errors.fullName}
            placeholder="Jane Doe"
          />
          <TextField
            label="Email address *"
            value={email}
            onChange={setEmail}
            type="email"
            error={errors.email}
            placeholder="you@example.com"
          />
          <TextField
            label="Phone number (optional)"
            value={phone}
            onChange={setPhone}
            type="tel"
            error={errors.phone}
            placeholder="+1 (555) 000-0000"
            hint="Country code supported"
          />
          <TextField
            label="Password *"
            value={password}
            onChange={setPassword}
            type="password"
            error={errors.password}
            placeholder="At least 8 characters"
            hint="Upper and lowercase, a number, and a symbol"
          />
          <TextField
            label="Confirm password *"
            value={confirmPassword}
            onChange={setConfirmPassword}
            type="password"
            error={errors.confirmPassword}
            placeholder="Type your password again"
          />

          <div className="flex items-start gap-2">
            <input
              type="checkbox"
              checked={terms}
              onChange={(e) => setTerms(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-[var(--color-border)] text-indigo-600 focus:ring-indigo-500 dark:bg-[var(--color-surface-2)] dark:border-[var(--color-border)]"
              required
            />
            <label className="text-sm text-[var(--color-text)] dark:text-[var(--color-text)] cursor-pointer select-none">
              I accept the <Link href="/terms" className="underline text-indigo-600 hover:text-indigo-500 dark:text-indigo-400">Terms of Service</Link> and <Link href="/privacy" className="underline text-indigo-600 hover:text-indigo-500 dark:text-indigo-400">Privacy Policy</Link>.
              {errors.terms && <span className="text-red-500 ml-1">{errors.terms}</span>}
            </label>
          </div>

          <Button type="submit" loading={loading} className="w-full mt-2">
            Create account
          </Button>
        </form>

        <p className="mt-4 text-center text-sm text-[var(--color-text-muted)] dark:text-[var(--color-text-muted)]">
          Already have an account?{" "}
          <Link href="/login" className="text-indigo-600 hover:underline dark:text-indigo-400">
            Sign in
          </Link>
        </p>
      </Card>
    </div>
  );
}
