import type { Metadata } from "next";
import { Fraunces, Plus_Jakarta_Sans } from "next/font/google";
import { ThemeProvider } from "@/lib/theme";
import { Preloader } from "@/components/preloader";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-jakarta",
  display: "swap",
});

const fraunces = Fraunces({
  subsets: ["latin"],
  weight: ["400", "600", "700"],
  variable: "--font-fraunces",
  display: "swap",
});

export const metadata: Metadata = {
  title: "WriteWell — AI Writing Tools: Content Writer, Plagiarism Checker, Rephraser",
  description:
    "Three focused writing tools in one clean workspace: AI content writer, real plagiarism checking, and an AI rephraser. Write better, check originality, refine your words.",
  alternates: { canonical: "https://ai-writing-saas-ecru.vercel.app" },
  openGraph: {
    title: "WriteWell — AI Writing Tools",
    description: "AI content writer, plagiarism checker, and rephraser in one compact workspace.",
    type: "website",
  },
  robots: { index: true, follow: true },
};

/**
 * Root layout is intentionally minimal — it owns only <html>, the theme
 * bootstrap script, and the ThemeProvider. Public chrome (Header/Footer) lives
 * in the (site) route group; the admin console has its own shell in (admin),
 * so the two interfaces never share navigation.
 */
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${jakarta.variable} ${fraunces.variable}`}>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem("aiwriting-theme");var d=t==="dark"||(t==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);if(d){document.documentElement.classList.add("dark");document.documentElement.style.backgroundColor="#100f14";}document.documentElement.style.colorScheme=d?"dark":"light";}catch(e){}})();`,
          }}
        />
      </head>
      <body>
        {/* Without JS the preloader can never dismiss itself — hide it instead. */}
        <noscript>
          <style>{`#ww-preloader{display:none}`}</style>
        </noscript>
        <Preloader />
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
