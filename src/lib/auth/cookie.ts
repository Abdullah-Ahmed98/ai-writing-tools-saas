/**
 * Helper to construct set-cookie strings for response headers.
 */
export function setSessionCookieHeader(name: string, value: string, opts: { maxAge?: number; secure?: boolean }): string {
  return `${name}=${value}; HttpOnly; Path=/; SameSite=Lax; ${opts.maxAge !== undefined ? `Max-Age=${opts.maxAge};` : ""} ${opts.secure ? "Secure;" : ""}`;
}

export function attachSessionCookie(res: Response, name: string, value: string, opts: { maxAge?: number; secure?: boolean }): Response {
  res.headers.set("Set-Cookie", setSessionCookieHeader(name, value, opts));
  return res;
}
