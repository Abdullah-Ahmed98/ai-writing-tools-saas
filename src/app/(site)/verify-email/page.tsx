"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { Card, Notification } from "@/components/ui";
import { useSearchParams } from "next/navigation";

function VerifyEmailInner() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const [status, setStatus] = useState<"idle" | "success" | "error">("idle");
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!token) {
      setStatus("error");
      setMessage("Invalid or missing verification link.");
      return;
    }
    (async () => {
      try {
        const res = await fetch("/api/auth/verify-email", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token }),
        });
        const data = await res.json();
        if (res.ok) {
          setStatus("success");
          setMessage("Your email has been verified. You can now sign in.");
        } else {
          setStatus("error");
          setMessage(data.message || "Verification failed.");
        }
      } catch {
        setStatus("error");
        setMessage("Verification failed. Please try again.");
      }
    })();
  }, [token]);

  return (
    <div className="mx-auto flex max-w-sm flex-col items-center px-4 py-16">
      <Card className="w-full p-6 text-center">
        {status === "idle" && (
          <>
            <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-50">Verifying email…</h1>
            <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">Please wait while we confirm your address.</p>
          </>
        )}
        {status === "success" && (
          <>
            <Notification kind="success" message={message} />
            <Link href="/login" className="mt-4 inline-block rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500">
              Sign in
            </Link>
          </>
        )}
        {status === "error" && (
          <>
            <Notification kind="error" message={message} />
            <Link href="/login" className="mt-4 inline-block rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-100">
              Sign in
            </Link>
          </>
        )}
      </Card>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<div className="px-4 py-16 text-center text-zinc-500">Loading…</div>}>
      <VerifyEmailInner />
    </Suspense>
  );
}
