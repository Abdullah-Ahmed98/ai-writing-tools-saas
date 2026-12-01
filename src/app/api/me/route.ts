import { NextRequest } from "next/server";
import { getSessionUser } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

/** Identity only. Usage is free for signed-in users, so there is no quota to report. */
export async function GET(req: NextRequest) {
  const user = await getSessionUser(req.headers.get("cookie"));
  return Response.json({ user: user ?? null });
}
