"use client";

import { Suspense, useState, useEffect } from "react";
import Link from "next/link";
import { Button, Card, TextField, Notification } from "@/components/ui";
import { useSearchParams } from "next/navigation";

function ResetPasswordInner() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errors, setErrors] = useState<{ password?: string; confirmPassword?: string }>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [reset, setReset] = useState(false);

  useEffect(() => {
    if (!token) {
      setServerError("Invalid or missing reset token.");
    }
  }, [token]);

  const validate = (): boolean => {
    const next: { password?: string; confirmPassword?: string } = {};
    if (!password) next.password = "Password is required.";
    else if (password.length < 8) next.password = "Password must be at least 8 characters.";
    else if (!/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(password)) {
      next.password = "Password must include uppercase, lowercase, and a number.";
    }
    if (password !== confirmPassword) next.confirmPassword = "Passwords do not match.";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    setServerError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Reset failed.");
      setReset(true);
    } catch (e) {
      setServerError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  };

  if (reset) {
    return (
      <div className="mx-auto flex max-w-sm flex-col items-center px-4 py-16">
        <Card className="w-full p-6">
          <Notification kind="success" message="Your password has been reset successfully." />
          <Link href="/login" className="mt-4 inline-block text-sm text-indigo-600 hover:underline dark:text-indigo-400">
            Sign in with your new password
          </Link>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-sm flex-col items-center px-4 py-16">
      <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-50">Reset password</h1>
      <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
        Choose a new password.
      </p>

      <Card className="mt-6 w-full space-y-4 p-6">
        {serverError && <Notification kind="error" message={serverError} />}

        <form onSubmit={submit}>
          <TextField
            label="New password *"
            value={password}
            onChange={setPassword}
            type="password"
            error={errors.password}
            placeholder="At least 8 characters"
          />
          <TextField
            label="Confirm new password *"
            value={confirmPassword}
            onChange={setConfirmPassword}
            type="password"
            error={errors.confirmPassword}
            placeholder="Type your password again"
          />
          <Button type="submit" loading={loading} className="w-full">
            Reset password
          </Button>
        </form>

        <p className="mt-4 text-center text-sm text-zinc-500 dark:text-zinc-400">
          Didn&apos;t receive a link?{" "}
          <Link href="/forgot-password" className="text-indigo-600 hover:underline dark:text-indigo-400">
            Request again
          </Link>
        </p>
      </Card>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="px-4 py-16 text-center text-zinc-500">Loading…</div>}>
      <ResetPasswordInner />
    </Suspense>
  );
}
