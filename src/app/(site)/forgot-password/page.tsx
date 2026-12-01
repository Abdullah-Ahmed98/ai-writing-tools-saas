"use client";

import { useState } from "react";
import Link from "next/link";
import { Button, Card, TextField, Notification } from "@/components/ui";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [serverError, setServerError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Request failed.");
      setSent(true);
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
        <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-50">Forgot password</h1>
      </div>
      <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
        We&apos;ll send you a secure link to reset your password.
      </p>

      <Card className="mt-6 w-full space-y-4 p-6">
        {serverError && <Notification kind="error" message={serverError} />}

        {sent ? (
          <div className="space-y-4 text-center">
            <Notification
              kind="success"
              message="If an account exists for that email, a reset link has been sent. Check your inbox."
            />
            <Link href="/login" className="text-sm text-indigo-600 hover:underline dark:text-indigo-400">
              Back to sign in
            </Link>
          </div>
        ) : (
          <form onSubmit={submit}>
            <TextField
              label="Email address *"
              value={email}
              onChange={setEmail}
              type="email"
              placeholder="you@example.com"
            />
            <Button type="submit" loading={loading} className="w-full">
              Send reset link
            </Button>
          </form>
        )}

        <p className="mt-6 text-center text-sm text-zinc-500 dark:text-zinc-400">
          Remember your password?{" "}
          <Link href="/login" className="text-indigo-600 hover:underline dark:text-indigo-400">
            Sign in
          </Link>
        </p>
      </Card>
    </div>
  );
}
