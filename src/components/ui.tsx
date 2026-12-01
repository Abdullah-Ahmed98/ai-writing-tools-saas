"use client";

import { useState } from "react";
import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import { Loader2, Check, X, Copy, Download, AlertCircle, Sun, Moon, PenLine, ShieldCheck, RefreshCw } from "lucide-react";
import { useTheme } from "@/lib/theme";

export function cn(...inputs: unknown[]) {
  return twMerge(clsx(inputs));
}

export function Button({
  children,
  variant = "primary",
  loading,
  icon,
  className,
  ...rest
}: {
  children?: React.ReactNode;
  variant?: "primary" | "secondary" | "ghost" | "danger";
  loading?: boolean;
  icon?: React.ReactNode;
  className?: string;
} & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const base = "inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500";
  const variants = {
    primary: "bg-indigo-600 text-white hover:bg-indigo-500 active:bg-indigo-700",
    secondary: "bg-white text-zinc-800 border border-zinc-200 hover:bg-zinc-50 dark:bg-[var(--color-surface-2)] dark:text-zinc-100 dark:border-[var(--color-border)] dark:hover:bg-zinc-700",
    ghost: "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-[var(--color-surface-2)]",
    danger: "bg-red-600 text-white hover:bg-red-500",
  };
  return (
    <button className={cn(base, variants[variant], className)} disabled={loading || rest.disabled} {...rest}>
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : icon}
      {children}
    </button>
  );
}

export function Card({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("fcard rise", className)}>
      {children}
    </div>
  );
}

export function Badge({ children, variant = "default" }: { children: React.ReactNode; variant?: "default" | "success" | "warning" | "danger" }) {
  const variants = {
    default: "bg-[var(--color-surface-2)] text-zinc-700 dark:bg-[var(--color-surface-2)] dark:text-zinc-300",
    success: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300",
    warning: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300",
    danger: "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300",
  };
  return <span className={cn("inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium", variants[variant])}>{children}</span>;
}

export function TextField({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
  error,
  hint,
}: {
  label?: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
  error?: string;
  hint?: string;
}) {
  return (
    <label className="block">
      {label && <span className="mb-1.5 block text-sm font-medium text-zinc-700 dark:text-zinc-300">{label}</span>}
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={cn(
          "w-full rounded-lg border bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-[var(--color-text-muted)] focus:outline-2 focus:outline-indigo-500 dark:bg-[var(--color-surface-2)] dark:text-zinc-100 dark:placeholder:text-zinc-500",
          error ? "border-red-400" : "border-zinc-200 dark:border-[var(--color-border)]",
        )}
      />
      {error && <span className="mt-1 block text-xs text-red-500">{error}</span>}
      {hint && !error && <span className="mt-1 block text-xs text-zinc-500 dark:text-[var(--color-text-muted)]">{hint}</span>}
    </label>
  );
}

export function TextArea({
  label,
  value,
  onChange,
  placeholder,
  rows = 6,
  error,
  maxLength,
}: {
  label?: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  rows?: number;
  error?: string;
  maxLength?: number;
}) {
  const count = value.trim() ? value.trim().split(/\s+/).filter(Boolean).length : 0;
  return (
    <div>
      {label && (
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-sm font-medium text-zinc-700 dark:text-zinc-300">{label}</span>
          <span className="text-xs text-zinc-500 dark:text-[var(--color-text-muted)]">
            {count} words{maxLength ? ` / ${maxLength}` : ""}
          </span>
        </div>
      )}
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        rows={rows}
        maxLength={maxLength}
        className={cn(
          "w-full rounded-lg border bg-white px-3 py-2.5 text-sm text-zinc-900 placeholder:text-[var(--color-text-muted)] focus:outline-2 focus:outline-indigo-500 dark:bg-[var(--color-surface-2)] dark:text-zinc-100 dark:placeholder:text-zinc-500 resize-y",
          error ? "border-red-400" : "border-zinc-200 dark:border-[var(--color-border)]",
        )}
      />
      {error && <p className="mt-1 text-xs text-red-500">{error}</p>}
    </div>
  );
}

export function Select({
  label,
  value,
  onChange,
  options,
}: {
  label?: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <label className="block">
      {label && <span className="mb-1.5 block text-sm font-medium text-zinc-700 dark:text-zinc-300">{label}</span>}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:outline-2 focus:outline-indigo-500 dark:border-[var(--color-border)] dark:bg-[var(--color-surface-2)] dark:text-zinc-100"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function ThemeToggle() {
  const { resolvedTheme, toggle } = useTheme();
  return (
    <button
      onClick={toggle}
      aria-label={`Switch to ${resolvedTheme === "dark" ? "light" : "dark"} mode`}
      className="rounded-lg p-2 text-zinc-600 transition-colors hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-[var(--color-surface-2)]"
    >
      {resolvedTheme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
    </button>
  );
}

export function Notification({
  kind,
  message,
  onDismiss,
}: {
  kind: "success" | "error" | "info";
  message: string;
  onDismiss?: () => void;
}) {
  const icons = {
    success: <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />,
    error: <AlertCircle className="h-4 w-4 text-red-600 dark:text-red-400" />,
    info: <X className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />,
  };
  const colors = {
    success: "border-emerald-200 bg-emerald-50 dark:border-emerald-800/50 dark:bg-emerald-950/40",
    error: "border-red-200 bg-red-50 dark:border-red-800/50 dark:bg-red-950/40",
    info: "border-indigo-200 bg-indigo-50 dark:border-indigo-800/50 dark:bg-indigo-950/40",
  };
  return (
    <div className={cn("flex items-start gap-3 rounded-lg border p-3 text-sm", colors[kind])} role="alert">
      {icons[kind]}
      <span className="flex-1 text-zinc-800 dark:text-zinc-200">{message}</span>
      {onDismiss && (
        <button onClick={onDismiss} className="text-[var(--color-text-muted)] hover:text-zinc-600 dark:hover:text-zinc-300">
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

export function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback for insecure context
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };
  return (
    <Button variant="secondary" icon={copied ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />} onClick={handleCopy}>
      {copied ? "Copied" : label}
    </Button>
  );
}

export function DownloadButton({ filename, content, label = "Download" }: { filename: string; content: string; label?: string }) {
  const handleDownload = () => {
    const blob = new Blob([content], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <Button variant="secondary" icon={<Download className="h-4 w-4" />} onClick={handleDownload}>
      {label}
    </Button>
  );
}

export function Counters({ words, chars }: { words: number; chars: number }) {
  return (
    <div className="flex gap-4 text-xs text-zinc-500 dark:text-[var(--color-text-muted)]">
      <span>{words} words</span>
      <span>{chars} characters</span>
    </div>
  );
}

export function SegmentedTabs<T extends string>({
  tabs,
  active,
  onChange,
}: {
  tabs: { id: T; label: string; icon: React.ReactNode }[];
  active: T;
  onChange: (id: T) => void;
}) {
  return (
    <div role="tablist" className="inline-flex rounded-lg bg-[var(--color-surface-2)] p-1 dark:bg-[var(--color-surface-2)]">
      {tabs.map((t) => (
        <button
          key={t.id}
          role="tab"
          aria-selected={active === t.id}
          onClick={() => onChange(t.id)}
          className={cn(
            "inline-flex items-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition-colors",
            active === t.id ? "bg-white text-indigo-600 shadow-sm dark:bg-[var(--color-border)] dark:text-indigo-300" : "text-zinc-600 hover:text-zinc-900 dark:text-[var(--color-text-muted)] dark:hover:text-zinc-200",
          )}
        >
          {t.icon}
          {t.label}
        </button>
      ))}
    </div>
  );
}

export const ToolIcons = {
  write: <PenLine className="h-4 w-4" />,
  check: <ShieldCheck className="h-4 w-4" />,
  rephrase: <RefreshCw className="h-4 w-4" />,
};
