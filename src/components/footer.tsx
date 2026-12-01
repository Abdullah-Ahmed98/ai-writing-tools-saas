import Link from "next/link";
import { Star3D, Squiggle } from "@/components/decor";

export function Footer() {
  return (
    <footer className="mt-16 pb-8">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="fcard relative overflow-hidden px-6 py-10 sm:px-10">
          <Star3D className="pointer-events-none absolute -right-4 -top-6 h-24 w-24 rotate-12 opacity-90" />
          <div className="grid gap-10 sm:grid-cols-[1.2fr_2fr]">
            <div>
              <Link href="/" className="flex items-center gap-2 font-display text-xl text-[var(--color-text)]">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-600 text-sm font-bold text-white">W</span>
                WriteWell
              </Link>
              <p className="mt-3 max-w-xs text-sm leading-relaxed text-[var(--color-text-muted)]">
                Three focused writing tools. One clean workspace.
              </p>
              <Squiggle className="mt-4 h-3 w-28 text-lime-brand" />
            </div>

            <div className="grid grid-cols-2 gap-8 text-sm sm:grid-cols-3">
              <div>
                <h3 className="mb-3 font-semibold text-[var(--color-text)]">Tools</h3>
                <ul className="space-y-2 text-[var(--color-text-muted)]">
                  <li><Link href="/ai-content-writer" className="hover:text-indigo-600">AI Content Writer</Link></li>
                  <li><Link href="/plagiarism-checker" className="hover:text-indigo-600">Plagiarism Checker</Link></li>
                  <li><Link href="/ai-rephraser" className="hover:text-indigo-600">AI Rephraser</Link></li>
                </ul>
              </div>
              <div>
                <h3 className="mb-3 font-semibold text-[var(--color-text)]">Product</h3>
                <ul className="space-y-2 text-[var(--color-text-muted)]">
                  <li><Link href="/about" className="hover:text-indigo-600">About</Link></li>
                  <li><Link href="/blog" className="hover:text-indigo-600">Blog</Link></li>
                  <li><Link href="/contact" className="hover:text-indigo-600">Contact</Link></li>
                </ul>
              </div>
              <div>
                <h3 className="mb-3 font-semibold text-[var(--color-text)]">Legal</h3>
                <ul className="space-y-2 text-[var(--color-text-muted)]">
                  <li><Link href="/privacy" className="hover:text-indigo-600">Privacy</Link></li>
                  <li><Link href="/terms" className="hover:text-indigo-600">Terms</Link></li>
                </ul>
              </div>
            </div>
          </div>

          <p className="mt-8 border-t border-[var(--color-border)] pt-6 text-xs leading-relaxed text-[var(--color-text-muted)]">
            © {new Date().getFullYear()} WriteWell. Generated content is produced by AI and should be reviewed before publication. Similarity scores are not a legal determination of plagiarism.
          </p>
        </div>
      </div>
    </footer>
  );
}
