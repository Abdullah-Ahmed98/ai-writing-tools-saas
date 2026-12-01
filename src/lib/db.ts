import { neon } from "@neondatabase/serverless";

export function db() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set.");
  const fn = neon(url);
  return async function query<T = unknown>(sql: string, params?: unknown[]): Promise<{ rows: T[] }> {
    // The Neon HTTP driver returns the row array directly (not a pg-style
    // { rows } result), so wrap it to keep one consistent shape for callers.
    const rows = await fn(sql as never, params);
    return { rows: rows as T[] };
  };
}

export type Db = ReturnType<typeof db>;
