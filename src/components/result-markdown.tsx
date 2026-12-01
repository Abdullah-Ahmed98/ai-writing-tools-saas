/** Minimal, dependency-free markdown renderer for model output. */

export function ResultMarkdown({ text }: { text: string }) {
  const escape = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const lines = escape(text).split("\n");
  const out: string[] = [];
  let inList = false;
  let inCode = false;
  let codeLines: string[] = [];

  const closeList = () => {
    if (inList) { out.push("</ul>"); inList = false; }
  };

  for (const raw of lines) {
    if (raw.trim().startsWith("```")) {
      if (inCode) {
        out.push(`<pre class="overflow-x-auto rounded-lg bg-zinc-100 p-3 text-xs dark:bg-[var(--color-surface)]"><code>${codeLines.join("\n")}</code></pre>`);
        inCode = false;
        codeLines = [];
      } else {
        inCode = true;
        codeLines = [];
      }
      continue;
    }
    if (inCode) { codeLines.push(raw); continue; }

    const line = raw.trim();
    if (!line) { closeList(); continue; }

    let m: RegExpMatchArray | null;
    if ((m = line.match(/^###\s+(.*)$/))) { closeList(); out.push(`<h3 class="mt-3 font-semibold text-[var(--color-text)] dark:text-[var(--color-text)]">${fmt(m[1])}</h3>`); }
    else if ((m = line.match(/^##\s+(.*)$/))) { closeList(); out.push(`<h2 class="mt-3 font-semibold text-[var(--color-text)] dark:text-[var(--color-text)]">${fmt(m[1])}</h2>`); }
    else if ((m = line.match(/^#\s+(.*)$/))) { closeList(); out.push(`<h1 class="mt-3 font-semibold text-[var(--color-text)] dark:text-[var(--color-text)]">${fmt(m[1])}</h1>`); }
    else if ((m = line.match(/^[-*]\s+(.*)$/))) {
      if (!inList) { out.push("<ul class='ml-4 space-y-1 text-[var(--color-text)] dark:text-[var(--color-text)]'>"); inList = true; }
      out.push(`<li>${fmt(m[1])}</li>`);
    } else { closeList(); out.push(`<p class="text-[var(--color-text)] dark:text-[var(--color-text)]">${fmt(line)}</p>`); }
  }
  closeList();

  return <div dangerouslySetInnerHTML={{ __html: out.join("").replace(/\s*\n\s*/g, "\n") }} />;

  function fmt(s: string): string {
    return s
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/_([^_]+)_/g, "<em>$1</em>")
      .replace(/`([^`]+)`/g, "<code class='rounded bg-zinc-100 px-1 py-0.5 text-xs dark:bg-zinc-700'>$1</code>");
  }
}
