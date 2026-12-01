/**
 * Batch values that both the server and the browser need.
 *
 * Kept apart from batch.ts because that module reads cookies and the database:
 * importing it from a client component would drag the whole server stack,
 * bcrypt included, into the browser bundle.
 */

/** Remembers which batch a trainer or admin is looking at, between requests. */
export const BATCH_COOKIE = "tt_batch";

/** The option for students who have not been put in a batch yet. */
export const UNASSIGNED = "unassigned";

export type BatchOption = { id: string | null; name: string; studentCount: number };

/**
 * True when a row scoped to `rowBatchId` belongs in the `batchId` view.
 *
 * A row with no batch is treated as shared rather than hidden: content that
 * predates batches stays visible instead of silently disappearing. Everything
 * created from now on is stamped with the active batch, so in practice each
 * cohort sees only its own.
 */
export function visibleToBatch(rowBatchId: string | null, batchId: string | null) {
  return !rowBatchId || rowBatchId === batchId;
}
