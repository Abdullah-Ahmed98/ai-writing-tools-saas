import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await db()(`SELECT 1`);
    return Response.json({ ok: true, db: true, time: new Date().toISOString() });
  } catch {
    return Response.json({ ok: false, db: false }, { status: 503 });
  }
}
