import { cookies } from "next/headers";
import { cache } from "react";
import { asc, eq } from "drizzle-orm";
import { db } from "./db";
import { batches, roadmapNodes, users } from "./db/schema";
import { getSession } from "./auth";

export { BATCH_COOKIE, UNASSIGNED, visibleToBatch } from "./batch-shared";
export type { BatchOption } from "./batch-shared";

import { BATCH_COOKIE, UNASSIGNED, type BatchOption } from "./batch-shared";

/**
 * The batches a staff member can switch between, plus an "Unassigned" entry
 * when students exist who are not in one — without it those students would be
 * unreachable from every view.
 */
export const getBatchOptions = cache(async (): Promise<BatchOption[]> => {
  const [batchRows, studentRows] = await Promise.all([
    db.select().from(batches).orderBy(asc(batches.name)),
    db.select({ batchId: users.batchId }).from(users).where(eq(users.role, "student")),
  ]);

  const options: BatchOption[] = batchRows.map((b) => ({
    id: b.id,
    name: b.name,
    studentCount: studentRows.filter((s) => s.batchId === b.id).length,
  }));

  const unassigned = studentRows.filter((s) => !s.batchId).length;
  if (unassigned > 0) options.push({ id: null, name: "Unassigned", studentCount: unassigned });

  return options;
});

/**
 * The batch whose data the current request should see.
 *
 * A student is pinned to their own batch and cannot look at another's. Staff
 * choose with the header dropdown, which is remembered in a cookie; with no
 * choice made they land on the first batch rather than on everything at once,
 * so one cohort's work never bleeds into another's.
 *
 * `null` means the unassigned pool — students with no batch, and any content
 * that was never stamped with one.
 */
export const getActiveBatchId = cache(async (): Promise<string | null> => {
  const session = await getSession();
  if (!session) return null;

  if (session.role === "student") {
    const [row] = await db
      .select({ batchId: users.batchId })
      .from(users)
      .where(eq(users.id, session.id))
      .limit(1);
    return row?.batchId ?? null;
  }

  const choice = (await cookies()).get(BATCH_COOKIE)?.value;
  if (choice === UNASSIGNED) return null;

  const options = await getBatchOptions();
  if (choice && options.some((o) => o.id === choice)) return choice;

  return options.find((o) => o.id !== null)?.id ?? null;
});

/**
 * Give a new batch its own copy of the course roadmap, with nothing ticked off.
 *
 * The topics and their order are copied from whichever batch has the fullest
 * roadmap, so a new cohort is taught the same syllabus — but every status
 * resets to not_started, and the quiz and assignment links are dropped,
 * because those belong to the batch they were created for.
 *
 * Returns how many topics were copied; 0 if the batch already has a roadmap.
 */
export async function cloneRoadmapForBatch(courseId: string, batchId: string) {
  const all = await db.select().from(roadmapNodes).where(eq(roadmapNodes.courseId, courseId));
  if (all.some((n) => n.batchId === batchId)) return 0;

  // Take the whole template from one batch rather than mixing several.
  const byBatch = new Map<string, typeof all>();
  for (const node of all) {
    const key = node.batchId ?? "";
    byBatch.set(key, [...(byBatch.get(key) ?? []), node]);
  }
  const template = [...byBatch.values()].sort((a, b) => b.length - a.length)[0] ?? [];
  if (template.length === 0) return 0;

  await db.insert(roadmapNodes).values(
    template.map((node) => ({
      ...node,
      id: crypto.randomUUID(),
      batchId,
      status: "not_started" as const,
      quizId: null,
      assignmentId: null,
    }))
  );
  return template.length;
}
