import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { certificates, courses, users } from "@/lib/db/schema";
import { getSession } from "@/lib/auth";

const isStaff = (role?: string) => role === "admin" || role === "trainer";

/**
 * The name to print. Stored only when it differs from the account name, so a
 * later correction to the account still flows through to the certificate.
 */
function nameOnCertificate(given: unknown, accountName: string) {
  const name = typeof given === "string" ? given.trim().slice(0, 120) : "";
  return name && name !== accountName ? name : null;
}

/**
 * Approve a student's certificate.
 *
 * Meeting the requirements only makes a student eligible — the certificate
 * does not exist until someone signs it off here, and students cannot do this
 * for themselves.
 */
export async function POST(request: Request) {
  const session = await getSession();
  if (!session || !isStaff(session.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json();
  if (!body.userId) return NextResponse.json({ error: "userId is required" }, { status: 400 });

  const [student] = await db.select().from(users).where(eq(users.id, body.userId)).limit(1);
  if (!student) {
    return NextResponse.json({ error: "That student no longer exists." }, { status: 404 });
  }

  let courseId: string | undefined = body.courseId;
  if (!courseId) {
    const [firstCourse] = await db.select().from(courses).limit(1);
    courseId = firstCourse?.id;
  }
  if (!courseId) return NextResponse.json({ error: "No course available" }, { status: 400 });

  const [existing] = await db
    .select()
    .from(certificates)
    .where(and(eq(certificates.userId, body.userId), eq(certificates.courseId, courseId)))
    .limit(1);

  if (existing) {
    // Re-approving just refreshes the printed dates rather than adding a second one.
    await db
      .update(certificates)
      .set({
        periodStart: body.periodStart || existing.periodStart,
        periodEnd: body.periodEnd || existing.periodEnd,
        displayName: nameOnCertificate(body.displayName, student.name),
        approvedBy: session.id,
      })
      .where(eq(certificates.id, existing.id));
    return NextResponse.json({ ok: true, certificateId: existing.id, updated: true });
  }

  const id = crypto.randomUUID();
  await db.insert(certificates).values({
    id,
    userId: body.userId,
    courseId,
    issuedAt: new Date().toISOString(),
    approvedBy: session.id,
    periodStart: body.periodStart || null,
    periodEnd: body.periodEnd || null,
    displayName: nameOnCertificate(body.displayName, student.name),
  });

  return NextResponse.json({ ok: true, certificateId: id });
}

/** Withdraw an approval. The student can no longer download the certificate. */
export async function DELETE(request: Request) {
  const session = await getSession();
  if (!session || !isStaff(session.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const userId = searchParams.get("userId");
  if (!userId) return NextResponse.json({ error: "userId is required" }, { status: 400 });

  await db.delete(certificates).where(eq(certificates.userId, userId));
  return NextResponse.json({ ok: true });
}
