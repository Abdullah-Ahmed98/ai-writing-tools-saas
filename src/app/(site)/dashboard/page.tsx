"use client";

import Link from "next/link";
import { useMe } from "@/lib/hooks";
import { Card, Button } from "@/components/ui";

export default function DashboardPage() {
  const { user, loading } = useMe();

  if (loading) {
    return (
      <div className="px-4 py-16 sm:px-6">
        <Card className="mx-auto max-w-4xl p-8 text-center text-[var(--color-text-muted)]">Loading…</Card>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="px-4 py-16 sm:px-6">
        <Card className="mx-auto max-w-md p-8 text-center">
          <h1 className="text-lg font-semibold text-[var(--color-text)] dark:text-[var(--color-text)]">Sign in to view your dashboard</h1>
          <p className="mt-1 text-sm text-[var(--color-text-muted)] dark:text-[var(--color-text-muted)]">Your history and usage are kept private to your account.</p>
          <Link href="/login" className="mt-4 inline-block rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500">
            Sign in
          </Link>
        </Card>
      </div>
    );
  }

  return (
    <div className="px-4 py-10 sm:px-6">
      <div className="mx-auto max-w-4xl">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[var(--color-text)] dark:text-[var(--color-text)]">Dashboard</h1>
            <p className="text-sm text-[var(--color-text-muted)] dark:text-[var(--color-text-muted)]">{user.email} · {user.role}</p>
          </div>
          <div className="flex gap-2">
            <Link href="/dashboard/history">
              <Button variant="secondary">History</Button>
            </Link>
            <Link href="/dashboard/settings">
              <Button variant="secondary">Settings</Button>
            </Link>
            {user.role === "admin" && (
              <Link href="/admin/settings/api">
                <Button>API Connections</Button>
              </Link>
            )}
          </div>
        </div>

        <div className="mt-8">
          <h2 className="text-sm font-medium text-[var(--color-text-muted)] dark:text-[var(--color-text-muted)]">Tools</h2>
          <div className="mt-3 grid gap-4 sm:grid-cols-3">
            <ToolLink href="/ai-content-writer" title="Write" desc="Draft new content" />
            <ToolLink href="/plagiarism-checker" title="Check" desc="Scan for originality" />
            <ToolLink href="/ai-rephraser" title="Rephrase" desc="Rewrite existing text" />
          </div>
        </div>
      </div>
    </div>
  );
}

function ToolLink({ href, title, desc }: { href: string; title: string; desc: string }) {
  return (
    <Link href={href} className="group rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4 transition-shadow hover:shadow-sm dark:border-[var(--color-border)] dark:bg-[var(--color-surface)]">
      <h3 className="font-medium text-[var(--color-text)] group-hover:text-indigo-600 dark:text-[var(--color-text)] dark:group-hover:text-indigo-400">{title}</h3>
      <p className="text-sm text-[var(--color-text-muted)] dark:text-[var(--color-text-muted)]">{desc}</p>
    </Link>
  );
}
