"use client";

import Link from "next/link";
import { useState } from "react";
import { Menu, X, LogOut, User as UserIcon, Settings } from "lucide-react";
import { ThemeToggle, cn } from "@/components/ui";
import { useMe } from "@/lib/hooks";

const TOOLS = [
  { href: "/ai-content-writer", label: "AI Writer" },
  { href: "/ai-rephraser", label: "Paraphraser" },
  { href: "/plagiarism-checker", label: "Plagiarism Checker" },
];

export function Header() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user } = useMe();

  return (
    <header className="sticky top-0 z-40 px-3 pt-3 sm:px-5 sm:pt-4">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between rounded-full border border-[var(--color-border)] bg-[var(--color-surface)]/85 px-3 shadow-[0_10px_30px_-24px_rgba(28,25,20,0.55)] backdrop-blur-xl sm:px-5">
        <Link href="/" className="flex items-center gap-2 font-display text-lg text-[var(--color-text)]">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-600 text-sm font-bold text-white">W</span>
          <span>WriteWell</span>
        </Link>

        <nav className="hidden items-center gap-1 md:flex">
          {TOOLS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className="rounded-full px-3.5 py-2 text-sm font-medium text-[var(--color-text-muted)] transition-colors hover:bg-[var(--color-surface-2)] hover:text-indigo-600"
            >
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-1.5">
          <ThemeToggle />
          {user ? (
            <div className="hidden items-center gap-1.5 sm:flex">
              <Link
                href="/dashboard"
                className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium text-[var(--color-text-muted)] hover:bg-[var(--color-surface-2)]"
              >
                <UserIcon className="h-4 w-4" />
                {user.email.split("@")[0]}
              </Link>
              {user.role === "admin" && (
                <Link
                  href="/admin"
                  className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium text-[var(--color-text-muted)] hover:bg-[var(--color-surface-2)]"
                >
                  <Settings className="h-4 w-4" />
                  Admin
                </Link>
              )}
              <button
                onClick={async () => {
                  await fetch("/api/auth", { method: "DELETE" });
                  window.location.href = "/";
                }}
                className="rounded-full p-2 text-[var(--color-text-muted)] hover:bg-[var(--color-surface-2)]"
                aria-label="Sign out"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              className="hidden rounded-full bg-indigo-600 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-500 sm:block"
            >
              Sign in
            </Link>
          )}
          <button
            className="rounded-full p-2 text-[var(--color-text-muted)] hover:bg-[var(--color-surface-2)] md:hidden"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="mx-auto mt-2 max-w-6xl rounded-3xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3 shadow-lg md:hidden">
          <nav className="flex flex-col gap-1">
            {TOOLS.map((l) => (
              <Link key={l.href} href={l.href} onClick={() => setMobileOpen(false)} className="rounded-xl px-3 py-2 text-sm font-medium text-[var(--color-text-muted)] hover:bg-[var(--color-surface-2)]">
                {l.label}
              </Link>
            ))}
            {user ? (
              <>
                <Link href="/dashboard" onClick={() => setMobileOpen(false)} className="rounded-xl px-3 py-2 text-sm font-medium text-[var(--color-text-muted)] hover:bg-[var(--color-surface-2)]">
                  Dashboard
                </Link>
                {user.role === "admin" && (
                  <Link href="/admin" onClick={() => setMobileOpen(false)} className="rounded-xl px-3 py-2 text-sm font-medium text-[var(--color-text-muted)] hover:bg-[var(--color-surface-2)]">
                    Admin console
                  </Link>
                )}
                <button
                  onClick={async () => {
                    await fetch("/api/auth", { method: "DELETE" });
                    window.location.href = "/";
                  }}
                  className="rounded-xl px-3 py-2 text-left text-sm font-medium text-[var(--color-text-muted)] hover:bg-[var(--color-surface-2)]"
                >
                  Sign out
                </button>
              </>
            ) : (
              <Link href="/login" onClick={() => setMobileOpen(false)} className="rounded-xl bg-indigo-600 px-3 py-2 text-center text-sm font-semibold text-white">
                Sign in
              </Link>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}
