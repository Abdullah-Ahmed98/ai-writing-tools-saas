import Link from "next/link";

export function LandingBody({
  title,
  faq,
  related,
  privacyNote,
}: {
  title: string;
  faq?: { q: string; a: string }[];
  related?: { href: string; label: string }[];
  privacyNote?: string;
}) {
  return (
    <div className="mx-auto mt-16 max-w-3xl space-y-10">
      {faq && faq.length > 0 && (
        <section>
          <h2 className="font-display text-2xl text-[var(--color-text)]">{title}</h2>
          <div className="mt-4 space-y-4">
            {faq.map((f) => (
              <div key={f.q} className="fcard p-5">
                <h3 className="font-medium text-zinc-900 dark:text-zinc-100">{f.q}</h3>
                <p className="mt-1.5 text-sm text-zinc-600 dark:text-zinc-400">{f.a}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {related && related.length > 0 && (
        <section>
          <h2 className="text-sm font-medium text-[var(--color-text-muted)]">Continue with</h2>
          <div className="mt-3 flex flex-wrap gap-3">
            {related.map((r) => (
              <Link
                key={r.href}
                href={r.href}
                className="rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2 text-sm font-medium text-[var(--color-text)] hover:border-indigo-400 hover:text-indigo-600"
              >
                {r.label}
              </Link>
            ))}
          </div>
        </section>
      )}

      {privacyNote && (
        <p className="text-xs text-[var(--color-text-muted)]">{privacyNote}</p>
      )}
    </div>
  );
}
