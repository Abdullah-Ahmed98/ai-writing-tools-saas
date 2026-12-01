import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { SiteBackground } from "@/components/site-background";

/** Public site shell — decorative backdrop, header, main content, footer. */
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteBackground />
      <Header />
      <main className="flex-1">{children}</main>
      <Footer />
    </div>
  );
}
