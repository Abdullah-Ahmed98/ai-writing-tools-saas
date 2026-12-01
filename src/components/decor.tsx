/**
 * Decorative clipart, drawn inline so it themes with the page and costs no
 * image requests. Purely decorative — every piece is aria-hidden.
 */

type P = { className?: string };

export function Star3D({ className }: P) {
  return (
    <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
      <path d="M60 8 74 44l40 2-31 25 11 39-34-23-34 23 11-39L6 46l40-2z" fill="#c98b12" opacity=".55" transform="translate(5 7)" />
      <path d="M60 4 74 40l40 2-31 25 11 39-34-23-34 23 11-39L6 42l40-2z" fill="#f7b93f" />
      <path d="M60 26 68 46l22 1-17 14 6 21-19-12-19 12 6-21-17-14 22-1z" fill="#ffd27a" opacity=".85" />
    </svg>
  );
}

export function Sparkle({ className }: P) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <path d="M24 2c1.6 9.6 4.4 15.1 10 17.8C39.6 22.5 44.4 22.4 46 24c-1.6 1.6-6.4 1.5-12 4.2-5.6 2.7-8.4 8.2-10 17.8-1.6-9.6-4.4-15.1-10-17.8C8.4 25.5 3.6 25.6 2 24c1.6-1.6 6.4-1.5 12-4.2 5.6-2.7 8.4-8.2 10-17.8z" fill="currentColor" />
    </svg>
  );
}

export function Squiggle({ className }: P) {
  return (
    <svg viewBox="0 0 220 60" className={className} fill="none" aria-hidden="true">
      <path d="M4 38c22-30 46-30 56-6s-18 32-6 34 40-34 62-40 34 10 22 24-34 12-26-6 38-22 54-18" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
    </svg>
  );
}

export function Blob({ className, tone = "accent" }: P & { tone?: "accent" | "lime" | "sage" | "peach" }) {
  const fills = {
    accent: "#6844ed",
    lime: "#e6f85e",
    sage: "#dbf1c3",
    peach: "#ffd9c4",
  };
  return (
    <svg viewBox="0 0 200 200" className={className} aria-hidden="true">
      <path
        d="M42 22c26-20 74-16 104 6s44 66 26 96-70 44-104 34S8 118 12 86 16 42 42 22z"
        fill={fills[tone]}
      />
    </svg>
  );
}

export function Dots({ className }: P) {
  return (
    <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
      <defs>
        <pattern id="decor-dots" width="20" height="20" patternUnits="userSpaceOnUse">
          <circle cx="3" cy="3" r="2.5" fill="currentColor" />
        </pattern>
      </defs>
      <rect width="120" height="120" fill="url(#decor-dots)" />
    </svg>
  );
}

/** The half-ring from the reference — reads as a swoosh behind headings. */
export function Ring({ className }: P) {
  return (
    <svg viewBox="0 0 200 200" className={className} aria-hidden="true">
      <path
        d="M100 100a88 88 0 1 1-62 26"
        fill="none"
        stroke="currentColor"
        strokeWidth="26"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function PenNib({ className }: P) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <circle cx="24" cy="24" r="23" fill="currentColor" opacity=".16" />
      <path d="M24 9l9 15-9 15-9-15z" fill="currentColor" />
      <circle cx="24" cy="24" r="2.6" fill="#fff" />
      <path d="M24 26v7" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}
