import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { appSettings } from "@/lib/db/schema";
import { getSession } from "@/lib/auth";

const isStaff = (role?: string) => role === "admin" || role === "trainer";

/** Settings an admin may write from the certificate screen. */
const EDITABLE = {
  ceoSignature: "certificate_ceo_signature",
  instructorSignature: "certificate_instructor_signature",
  courseLabel: "certificate_course_label",
  scriptFont: "certificate_script_font",
} as const;

/** Roughly 700 KB of base64 — enough for a signature, small enough to store. */
const MAX_IMAGE_CHARS = 700_000;

function validate(field: keyof typeof EDITABLE, value: unknown): string | null | { error: string } {
  if (value === null || value === "") return null; // clearing is allowed
  if (typeof value !== "string") return { error: `${field} must be text` };

  if (field === "ceoSignature" || field === "instructorSignature") {
    if (!/^data:image\/(png|jpeg|webp|gif);base64,/.test(value)) {
      return { error: "Upload a PNG, JPG or WebP image" };
    }
    if (value.length > MAX_IMAGE_CHARS) {
      return { error: "That image is too large — keep signatures under about 500 KB" };
    }
    return value;
  }
  return value.trim().slice(0, 200);
}

/**
 * Save the signatures and the printed course name.
 *
 * These apply to every certificate rather than to one student, so they live in
 * app_settings and an admin sets them once.
 */
export async function POST(request: Request) {
  const session = await getSession();
  if (!session || !isStaff(session.role)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Expected a JSON body" }, { status: 400 });
  }

  const now = new Date().toISOString();
  const written: string[] = [];

  for (const field of Object.keys(EDITABLE) as (keyof typeof EDITABLE)[]) {
    if (!(field in body)) continue; // only touch what was sent

    const checked = validate(field, body[field]);
    if (checked && typeof checked === "object") {
      return NextResponse.json({ error: checked.error }, { status: 400 });
    }

    const key = EDITABLE[field];
    if (checked === null) {
      await db.delete(appSettings).where(eq(appSettings.key, key));
    } else {
      await db
        .insert(appSettings)
        .values({ key, value: checked, updatedAt: now })
        .onConflictDoUpdate({ target: appSettings.key, set: { value: checked, updatedAt: now } });
    }
    written.push(field);
  }

  return NextResponse.json({ ok: true, saved: written });
}
