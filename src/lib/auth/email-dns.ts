/**
 * Server-only email checks that need the network. Kept out of email-rules.ts
 * so the client bundle never pulls in node:dns.
 */

import { resolveMx } from "dns/promises";

const cache = new Map<string, { ok: boolean; at: number }>();
const TTL = 6 * 60 * 60 * 1000; // 6h — DNS for a provider rarely changes

/**
 * An address can only receive mail if its domain has an MX record (or, for a
 * handful of setups, an A record fallback). Domains invented by a bot fail here.
 */
export async function domainAcceptsMail(domain: string): Promise<boolean> {
  const hit = cache.get(domain);
  if (hit && Date.now() - hit.at < TTL) return hit.ok;

  let ok: boolean;
  try {
    const mx = await resolveMx(domain);
    ok = mx.some((r) => r.exchange && r.exchange !== ".");
  } catch (e) {
    // "No such domain" is a real answer; a broken resolver is not. Only the
    // former may reject a signup, otherwise an outage blocks everyone.
    const code = (e as { code?: string }).code ?? "";
    if (code === "ENOTFOUND" || code === "ENODATA") return false;
    console.warn(`[auth] MX lookup for ${domain} failed (${code || "unknown"}); allowing signup`);
    return true;
  }

  cache.set(domain, { ok, at: Date.now() });
  return ok;
}
