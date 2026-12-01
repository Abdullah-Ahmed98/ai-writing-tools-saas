/**
 * Email rules shared by the signup form and the register API. Pure (no Node
 * imports) so the client can import it too.
 *
 * This is the cheap half of the check: syntax, throwaway domains, role
 * accounts and obvious typos. The server additionally does an MX lookup —
 * see email-dns.ts.
 */

const DISPOSABLE = [
  "mailinator", "yopmail", "guerrillamail", "sharklasers", "10minutemail",
  "tempmail", "temp-mail", "trashmail", "getnada", "dispostable",
  "throwawaymail", "fakeinbox", "maildrop", "moakt", "emailondeck",
  "burnermail", "mohmal", "33mail", "mailnesia", "spam4.me", "spamgourmet",
  "mailsac", "harakirimail", "jetable.org", "mytemp.email", "tmpmail",
  "anonaddy", "simplelogin", "mail.tm", "inboxkitten", "dropmail",
];

/** Local parts that never belong to a real person signing up. */
const ROLE_LOCAL = new Set([
  "admin", "administrator", "root", "test", "testing", "tester", "demo",
  "example", "sample", "user", "guest", "qa", "foo", "bar", "baz", "asdf",
  "abc", "xyz", "null", "undefined", "postmaster", "hostmaster", "webmaster",
  "abuse", "noreply", "no-reply", "donotreply", "info", "support", "sales",
  "contact", "billing", "help",
]);

const DUMMY_DOMAINS = new Set([
  "example.com", "example.org", "example.net", "test.com", "test.org",
  "test.net", "email.com", "mail.com", "domain.com", "localhost", "invalid",
  "fake.com", "fakeemail.com", "asdf.com", "aaa.com", "nowhere.com",
]);

/** Common misspellings of big providers — caught before they become accounts. */
const TYPO = new Map([
  ["gmial.com", "gmail.com"], ["gmai.com", "gmail.com"], ["gmail.co", "gmail.com"],
  ["gmail.con", "gmail.com"], ["gamil.com", "gmail.com"], ["gnail.com", "gmail.com"],
  ["gmaill.com", "gmail.com"], ["gmail.cm", "gmail.com"], ["gmail.om", "gmail.com"],
  ["yaho.com", "yahoo.com"], ["yahoo.co", "yahoo.com"], ["yhoo.com", "yahoo.com"],
  ["hotmai.com", "hotmail.com"], ["hotmail.co", "hotmail.com"], ["hotmial.com", "hotmail.com"],
  ["outlok.com", "outlook.com"], ["outlook.co", "outlook.com"],
  ["iclould.com", "icloud.com"], ["iclod.com", "icloud.com"],
]);

/** Returns a user-facing problem with the address, or null if it looks valid. */
export function emailProblem(raw: string): string | null {
  const email = raw.trim().toLowerCase();
  if (!email) return "Email is required.";

  // Deliberately strict shape: no dots or plus-only tricks, no double dots.
  if (!/^[a-z0-9](?:[a-z0-9._%+-]{0,62}[a-z0-9])?@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/.test(email)) {
    return "Enter a valid email address.";
  }
  if (email.includes("..")) return "Enter a valid email address.";

  const [local, domain] = email.split("@");
  const tld = domain.slice(domain.lastIndexOf(".") + 1);
  if (tld.length < 2 || /^\d+$/.test(tld)) return "Enter a valid email address.";

  if (DUMMY_DOMAINS.has(domain)) return "Please use a real email address — that domain is not accepted.";
  if (DISPOSABLE.some((d) => domain === d || domain.endsWith(`.${d}`) || domain.includes(d))) {
    return "Disposable email addresses are not accepted. Please use a permanent address.";
  }
  if (ROLE_LOCAL.has(local) || ROLE_LOCAL.has(local.split("+")[0])) {
    return "Please use your personal email address, not a shared or role address.";
  }
  const typo = TYPO.get(domain);
  if (typo) return `Did you mean ${local}@${typo}?`;

  return null;
}

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

/**
 * Password shape used by both the form and the API. Blocks the handful of
 * passwords that make up most credential-stuffing successes.
 */
export function passwordProblem(pw: string): string | null {
  if (pw.length < 8) return "Password must be at least 8 characters.";
  if (pw.length > 128) return "Password must be 128 characters or fewer.";
  if (!/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/.test(pw)) {
    return "Password must include uppercase, lowercase, and a number.";
  }
  if (!/[^A-Za-z0-9]/.test(pw)) return "Password must include a symbol.";
  const lowered = pw.toLowerCase();
  if (COMMON.some((c) => lowered.includes(c))) {
    return "That password is too common. Choose something less predictable.";
  }
  return null;
}

/** Substrings (not full passwords) — broad enough to catch Password1!, Qwerty123, etc. */
const COMMON = [
  "password", "qwerty", "123456", "abcdef", "letmein", "welcome",
  "admin", "iloveyou", "monkey", "dragon", "football", "baseball",
  "sunshine", "princess", "master", "shadow",
];
