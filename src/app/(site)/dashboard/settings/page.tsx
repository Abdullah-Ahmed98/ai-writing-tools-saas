"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useMe } from "@/lib/hooks";
import { ThemeToggle, Card, Button, TextField, Notification, Badge } from "@/components/ui";

interface Profile {
  id: string;
  email: string;
  email_verified: string | null;
  full_name: string | null;
  phone: string | null;
  avatar_url: string | null;
  provider: string;
  role: string;
  status: string;
  created_at: string;
}

export default function DashboardSettingsPage() {
  const { user, loading } = useMe();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [msg, setMsg] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [changingPw, setChangingPw] = useState(false);

  useEffect(() => {
    if (!user) return;
    fetch("/api/me/profile")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d?.profile) return;
        setProfile(d.profile);
        setFullName(d.profile.full_name ?? "");
        setPhone(d.profile.phone ?? "");
      })
      .catch(() => setMsg({ kind: "error", text: "Could not load your profile." }));
  }, [user]);

  if (loading) return <div className="px-4 py-16 text-center text-[var(--color-text-muted)]">Loading…</div>;

  if (!user) {
    return (
      <div className="px-4 py-16">
        <Link href="/login?returnTo=/dashboard/settings" className="text-sm font-medium text-indigo-600 hover:underline dark:text-indigo-400">
          Sign in to manage your settings
        </Link>
      </div>
    );
  }

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setSaving(true);
    try {
      const res = await fetch("/api/me/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName, phone: phone || null }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Could not save changes.");
      setMsg({ kind: "success", text: "Profile updated." });
    } catch (e) {
      setMsg({ kind: "error", text: e instanceof Error ? e.message : "Something went wrong." });
    } finally {
      setSaving(false);
    }
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    if (newPassword !== confirmPassword) {
      setMsg({ kind: "error", text: "New passwords do not match." });
      return;
    }
    setChangingPw(true);
    try {
      const res = await fetch("/api/me/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Could not change password.");
      setMsg({ kind: "success", text: "Password changed. Other sessions were signed out." });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (e) {
      setMsg({ kind: "error", text: e instanceof Error ? e.message : "Something went wrong." });
    } finally {
      setChangingPw(false);
    }
  };

  const signOut = async () => {
    await fetch("/api/auth", { method: "DELETE" });
    window.location.href = "/";
  };

  const deleteAccount = async () => {
    const confirmed = confirm("Delete your account and all associated data? This cannot be undone.");
    if (!confirmed) return;
    const res = await fetch("/api/me/account", { method: "DELETE" });
    if (res.ok) {
      window.location.href = "/";
    } else {
      setMsg({ kind: "error", text: "Could not delete account." });
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
      <h1 className="text-2xl font-bold text-[var(--color-text)] dark:text-[var(--color-text)]">Settings</h1>

      {msg && <div className="mt-4"><Notification kind={msg.kind} message={msg.text} /></div>}

      <div className="mt-8 space-y-6">
        {/* Account overview */}
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 dark:border-[var(--color-border)] dark:bg-[var(--color-surface)]">
          <h2 className="text-sm font-medium text-[var(--color-text)] dark:text-[var(--color-text)]">Account</h2>
          <dl className="mt-3 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
            <Field label="Email" value={profile?.email ?? user.email} />
            <Field label="Status" value={profile?.email_verified ? "Verified" : "Unverified"} badge={profile?.email_verified ? "success" : "warning"} />
            <Field label="Role" value={profile?.role ?? user.role} />
            <Field label="Member since" value={profile?.created_at ? new Date(profile.created_at).toLocaleDateString() : "—"} />
          </dl>
          {!profile?.email_verified && (
            <div className="mt-3">
              <Notification kind="info" message="Your email is not verified. Some features may be limited until you verify." />
            </div>
          )}
        </div>

        {/* Profile edit */}
        <form onSubmit={saveProfile} className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 dark:border-[var(--color-border)] dark:bg-[var(--color-surface)]">
          <h2 className="text-sm font-medium text-[var(--color-text)] dark:text-[var(--color-text)]">Profile</h2>
          <div className="mt-3 space-y-4">
            <TextField label="Full name" value={fullName} onChange={setFullName} placeholder="Your name" />
            <TextField label="Phone number" value={phone} onChange={setPhone} type="tel" placeholder="+1 555 000 0000" />
          </div>
          <p className="mt-2 text-xs text-[var(--color-text-muted)] dark:text-[var(--color-text-muted)]">
            Changing your email requires verification of the new address — contact support to update it.
          </p>
          <Button type="submit" loading={saving} className="mt-4">Save changes</Button>
        </form>

        {/* Change password */}
        <form onSubmit={changePassword} className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 dark:border-[var(--color-border)] dark:bg-[var(--color-surface)]">
          <h2 className="text-sm font-medium text-[var(--color-text)] dark:text-[var(--color-text)]">Change password</h2>
          <div className="mt-3 space-y-4">
            <TextField label="Current password" value={currentPassword} onChange={setCurrentPassword} type="password" />
            <TextField label="New password" value={newPassword} onChange={setNewPassword} type="password" hint="At least 8 characters, uppercase, lowercase, number" />
            <TextField label="Confirm new password" value={confirmPassword} onChange={setConfirmPassword} type="password" />
          </div>
          <Button type="submit" loading={changingPw} className="mt-4">Update password</Button>
        </form>

        {/* Theme */}
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 dark:border-[var(--color-border)] dark:bg-[var(--color-surface)]">
          <h2 className="text-sm font-medium text-[var(--color-text)] dark:text-[var(--color-text)]">Theme</h2>
          <p className="mt-1 text-sm text-[var(--color-text-muted)] dark:text-[var(--color-text-muted)]">Your preference is saved to this browser.</p>
          <div className="mt-3"><ThemeToggle /></div>
        </div>

        {/* Privacy / data */}
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 dark:border-[var(--color-border)] dark:bg-[var(--color-surface)]">
          <h2 className="text-sm font-medium text-[var(--color-text)] dark:text-[var(--color-text)]">Privacy</h2>
          <p className="mt-1 text-sm text-[var(--color-text-muted)] dark:text-[var(--color-text-muted)]">
            You can delete your saved writing and scan history from the{" "}
            <Link href="/dashboard/history" className="text-indigo-600 hover:underline dark:text-indigo-400">History page</Link>.
          </p>
        </div>

        {/* Danger zone */}
        <div className="rounded-xl border border-red-200 bg-[var(--color-surface)] p-5 dark:border-red-900/60 dark:bg-[var(--color-surface)]">
          <h2 className="text-sm font-medium text-red-700 dark:text-red-400">Sign out</h2>
          <Button variant="secondary" onClick={signOut} className="mt-3">Sign out</Button>
          <h2 className="mt-6 text-sm font-medium text-red-700 dark:text-red-400">Delete account</h2>
          <p className="mt-1 text-sm text-[var(--color-text-muted)] dark:text-[var(--color-text-muted)]">
            Permanently removes your account, history, and generated content.
          </p>
          <Button variant="danger" onClick={deleteAccount} className="mt-3">Delete account</Button>
        </div>
      </div>
    </div>
  );
}

function Field({ label, value, badge }: { label: string; value: string; badge?: "success" | "warning" }) {
  return (
    <div>
      <dt className="text-xs text-[var(--color-text-muted)] dark:text-[var(--color-text-muted)]">{label}</dt>
      <dd className="mt-0.5 flex items-center gap-2 text-[var(--color-text)] dark:text-[var(--color-text)]">
        <span className="truncate">{value}</span>
        {badge && <Badge variant={badge}>{badge === "success" ? "Verified" : "Pending"}</Badge>}
      </dd>
    </div>
  );
}
