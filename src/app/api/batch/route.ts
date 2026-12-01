import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { batches } from "@/lib/db/schema";
import { getSession } from "@/lib/auth";
import { BATCH_COOKIE, UNASSIGNED } from "@/lib/batch";

/**
 * Switch which batch the portal is showing.
 *
 * Staff only: a student is pinned to their own batch and must not be able to
 * look at another one's work, so there is nothing here for them to call.
 */
export async function POST(request: Request) {
  const session = await getSession();
  if (!session || (session.role !== "admin" && session.role !== "trainer")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { batchId } = await request.json().catch(() => ({ batchId: undefined }));
  if (typeof batchId !== "string") {
    return NextResponse.json({ error: "batchId is required" }, { status: 400 });
  }

  if (batchId !== UNASSIGNED) {
    const [row] = await db.select().from(batches).where(eq(batches.id, batchId)).limit(1);
    if (!row) return NextResponse.json({ error: "No such batch" }, { status: 404 });
  }

  (await cookies()).set(BATCH_COOKIE, batchId, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });

  return NextResponse.json({ ok: true, batchId });
}
