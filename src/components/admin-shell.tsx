"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft, KeyRound, LayoutDashboard, LogOut } from "lucide-react";
import { ThemeToggle, cn } from "@/components/ui";
import { useMe } from "@/lib/hooks";

const NAV = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/settings/api", label: "API Connections", icon: KeyRound },
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const { user, loading } = useMe();
  const pathname = usePathname();

  if (loading) {
    return <div className="px-4 py-24 text-center text-sm text-[var(--color-text-muted)]">Checking access…</div>;
  }

  // Server routes are the real gate; this only avoids rendering console chrome
  // for signed-out or non-admin visitors.
  if (!user || user.role !== "admin") {
    return (
      <div className="mx-auto flex min-h-screen max-w-sm flex-col items-center justify-center px-4 text-center">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-900 text-sm font-bold text-white dark:bg-zinc-100 dark:text-[var(--color-text)]">
          W
        </div>
        <h1 className="mt-4 text-lg font-semibold text-[var(--color-text)] dark:text-[var(--color-text)]">
          {user ? "Admins only" : "Administrator sign in required"}
        </h1>
        <p className="mt-1 text-sm text-[var(--color-text-muted)] dark:text-[var(--color-text-muted)]">
          {user
            ? "Your account does not have administrator permissions."
            : "This console is restricted to administrator accounts."}
        </p>
        <Link
          href="/login"
          className="mt-5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500"
        >
          Go to sign in
        </Link>
        <Link href="/" className="mt-3 text-xs text-[var(--color-text-muted)] hover:underline dark:text-[var(--color-text-muted)]">
          ← Back to WriteWell
        </Link>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 border-b border-[var(--color-border)]/80 bg-[var(--color-surface)]/85 backdrop-blur-md dark:border-[var(--color-border)]/80 dark:bg-[var(--color-canvas)]/85">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <Link href="/admin/settings/api" className="flex items-center gap-2 font-semibold text-[var(--color-text)] dark:text-[var(--color-text)]">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-zinc-900 text-sm font-bold text-white dark:bg-zinc-100 dark:text-[var(--color-text)]">
                W
              </span>
              <span className="hidden sm:inline">WriteWell</span>
            </Link>
            <span className="rounded-md bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300">
              Admin
            </span>
          </div>

          <nav className="hidden items-center gap-1 md:flex">
            {NAV.map((n) => {
              const Icon = n.icon;
              const active = pathname === n.href;
              return (
                <Link
                  key={n.href}
                  href={n.href}
                  className={cn(
                    "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
                    active
                      ? "bg-[var(--color-surface-2)] text-[var(--color-text)] dark:bg-[var(--color-surface-2)] dark:text-[var(--color-text)]"
                      : "text-[var(--color-text-muted)] hover:bg-zinc-100 dark:text-[var(--color-text-muted)] dark:hover:bg-[var(--color-surface-2)]",
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {n.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="hidden items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-[var(--color-text-muted)] hover:bg-[var(--color-surface-2)] sm:flex dark:text-[var(--color-text-muted)] dark:hover:bg-[var(--color-surface-2)]"
            >
              <ArrowLeft className="h-4 w-4" />
              View site
            </Link>
            <ThemeToggle />
            <Link
              href="/dashboard"
              className="hidden items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-[var(--color-text-muted)] hover:bg-[var(--color-surface-2)] lg:flex dark:text-[var(--color-text-muted)] dark:hover:bg-[var(--color-surface-2)]"
            >
              My dashboard
            </Link>
            <button
              onClick={async () => {
                await fetch("/api/auth", { method: "DELETE" });
                window.location.href = "/";
              }}
              className="rounded-lg p-2 text-[var(--color-text-muted)] hover:bg-zinc-100 dark:hover:bg-[var(--color-surface-2)]"
              aria-label="Sign out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>

        <nav className="flex gap-1 overflow-x-auto border-t border-[var(--color-border)] px-4 py-2 md:hidden dark:border-[var(--color-border)]">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className={cn(
                "whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium",
                pathname === n.href
                  ? "bg-[var(--color-surface-2)] text-[var(--color-text)] dark:bg-[var(--color-surface-2)] dark:text-[var(--color-text)]"
                  : "text-[var(--color-text-muted)] dark:text-[var(--color-text-muted)]",
              )}
            >
              {n.label}
            </Link>
          ))}
          <Link href="/" className="whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-medium text-[var(--color-text-muted)] dark:text-[var(--color-text-muted)]">
            View site
          </Link>
        </nav>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-[var(--color-border)] px-4 py-5 dark:border-[var(--color-border)]">
        <p className="mx-auto max-w-6xl text-xs text-[var(--color-text-muted)] dark:text-[var(--color-text-muted)]">
          Signed in as <span className="font-medium">{user.email}</span> · Provider credentials are encrypted at rest and never returned in plaintext.
        </p>
      </footer>
    </div>
  );
}
