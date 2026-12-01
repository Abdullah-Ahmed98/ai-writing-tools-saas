"use client";

/**
 * Word-level diff for the paraphraser. QuillBot-style: the original shows the
 * words that were replaced, the result shows the words that replaced them.
 *
 * LCS over normalised word tokens. Whitespace tokens always count as
 * unchanged so the text keeps its shape. Very large inputs skip the highlight
 * rather than blocking the main thread.
 */

const MAX_CELLS = 4_000_000;

const norm = (w: string) => w.toLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");

function splitTokens(s: string): string[] {
  return s.split(/(\s+)/).filter((t) => t.length > 0);
}

export interface Diff {
  from: boolean[];
  to: boolean[];
}

export function diffWords(a: string, b: string): Diff | null {
  const ta = splitTokens(a);
  const tb = splitTokens(b);

  const ia: number[] = [];
  const ka: string[] = [];
  ta.forEach((t, i) => { if (!/^\s/.test(t)) { ia.push(i); ka.push(norm(t)); } });

  const ib: number[] = [];
  const kb: string[] = [];
  tb.forEach((t, i) => { if (!/^\s/.test(t)) { ib.push(i); kb.push(norm(t)); } });

  const n = ka.length;
  const m = kb.length;
  if (n === 0 || m === 0 || n * m > MAX_CELLS) return null;

  // LCS table, then walk it backwards to mark matched words.
  const dp: Uint32Array[] = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = ka[i] === kb[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }

  const matchedA = new Uint8Array(n);
  const matchedB = new Uint8Array(m);
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (ka[i] === kb[j]) { matchedA[i] = 1; matchedB[j] = 1; i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) i++;
    else j++;
  }

  const from = new Array<boolean>(ta.length).fill(false);
  const to = new Array<boolean>(tb.length).fill(false);
  ia.forEach((tok, w) => { from[tok] = matchedA[w] === 0; });
  ib.forEach((tok, w) => { to[tok] = matchedB[w] === 0; });

  return { from, to };
}

const STYLES = {
  removed: "rounded-sm bg-red-100 text-red-700 underline decoration-red-400 decoration-2 underline-offset-2 dark:bg-red-950/50 dark:text-red-300",
  added: "rounded-sm bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300",
} as const;

/** Renders text with the changed words highlighted. */
export function HighlightedText({
  text,
  flags,
  variant,
  className,
}: {
  text: string;
  flags?: boolean[];
  variant: "removed" | "added";
  className?: string;
}) {
  if (!flags) return <p className={className}>{text}</p>;

  const tokens = splitTokens(text);
  return (
    <p className={className}>
      {tokens.map((t, i) =>
        flags[i] ? (
          <mark key={i} className={STYLES[variant]}>{t}</mark>
        ) : (
          <span key={i}>{t}</span>
        ),
      )}
    </p>
  );
}
