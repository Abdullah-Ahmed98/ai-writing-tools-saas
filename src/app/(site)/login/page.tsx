"use client";

import { Suspense, useState, useEffect } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Button, Card, TextField, Notification } from "@/components/ui";

interface FormErrors {
  email?: string;
  password?: string;
}

function LoginInner() {
  const searchParams = useSearchParams();
  const returnTo = searchParams.get("returnTo") || "/dashboard";
  const urlError = searchParams.get("error");

  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<FormErrors>({});
  const [serverError, setServerError] = useState<string | null>(urlError);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    if (urlError) setServerError(decodeURIComponent(urlError));
  }, [urlError]);

  const validate = (): boolean => {
    const next: FormErrors = {};
    if (!email.trim()) next.email = "Email is required.";
    else if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) next.email = "Enter a valid email address.";
    if (!password) next.password = "Password is required.";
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
        body: JSON.stringify({ action: mode, email, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Authentication failed.");
      window.location.href = returnTo;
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
        <h1 className="text-2xl font-bold text-[var(--color-text)] dark:text-[var(--color-text)]">
          {mode === "login" ? "Sign in" : "Create account"}
        </h1>
      </div>
      <p className="mt-1 text-sm text-[var(--color-text-muted)] dark:text-[var(--color-text-muted)]">
        {mode === "login" ? "Access your writing history and reports." : "Save your writing history and use every tool without limits."}
      </p>

      <Card className="mt-6 w-full space-y-4 p-6">
        {serverError && <Notification kind="error" message={serverError} />}

        <form onSubmit={submit} className="space-y-4">
          <TextField
            label="Email address *"
            value={email}
            onChange={setEmail}
            type="email"
            error={errors.email}
            placeholder="you@example.com"
          />
          <div className="space-y-1.5">
            <label className="block text-sm font-medium text-[var(--color-text)] dark:text-[var(--color-text)]">Password *</label>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Your password"
                className="w-full rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 pr-10 text-sm text-[var(--color-text)] placeholder:text-[var(--color-text-muted)] focus:outline-2 focus:outline-indigo-500 dark:border-[var(--color-border)] dark:bg-[var(--color-surface-2)] dark:text-[var(--color-text)] dark:placeholder:text-[var(--color-text-muted)]"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-2.5 top-2.5 text-xs text-[var(--color-text-muted)] hover:text-[var(--color-text)] dark:text-[var(--color-text-muted)] dark:hover:text-zinc-200"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
            {errors.password && <span className="block text-xs text-red-500">{errors.password}</span>}
          </div>

          <div className="flex items-center justify-between text-xs">
            <label className="flex items-center gap-1.5 text-[var(--color-text-muted)] dark:text-[var(--color-text-muted)] cursor-pointer">
              <input
                type="checkbox"
                className="h-3.5 w-3.5 rounded border-[var(--color-border)] text-indigo-600 focus:ring-indigo-500 dark:bg-[var(--color-surface-2)] dark:border-[var(--color-border)]"
              />
              Remember me
            </label>
            <Link href="/forgot-password" className="text-indigo-600 hover:underline dark:text-indigo-400">
              Forgot password?
            </Link>
          </div>

          <Button type="submit" loading={loading} className="w-full">
            {mode === "login" ? "Sign in" : "Create account"}
          </Button>
        </form>

        <p className="text-center text-sm text-[var(--color-text-muted)] dark:text-[var(--color-text-muted)]">
          Need an account?{" "}
          <Link href={`/signup?returnTo=${encodeURIComponent(returnTo)}`} className="text-indigo-600 hover:underline dark:text-indigo-400">
            Sign up
          </Link>
        </p>

      </Card>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="px-4 py-16 text-center text-[var(--color-text-muted)]">Loading…</div>}>
      <LoginInner />
    </Suspense>
  );
}
