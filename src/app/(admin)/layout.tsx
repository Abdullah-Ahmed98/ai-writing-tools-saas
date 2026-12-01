import type { Metadata } from "next";
import { AdminShell } from "@/components/admin-shell";

export const metadata: Metadata = {
  title: "Admin — WriteWell",
  // Private console: never index, never follow.
  robots: { index: false, follow: false },
};

/**
 * Admin console shell. Separate from the public site chrome — admin pages get
 * their own navigation and never render the marketing header/footer.
 * Authorization is enforced here (UI) *and* on every /api/admin/* route (data).
 */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <AdminShell>{children}</AdminShell>;
}
