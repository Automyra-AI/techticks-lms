// Gives every batch its own roadmap.
//
// Until now the 53 topics were shared by the whole course, so a new cohort
// opened the roadmap already showing the previous one's ticked-off work. This
// adds roadmap_nodes.batch_id, assigns the existing topics to the batch that
// actually did them, and copies a fresh set for every other batch with nothing
// marked off.
//
// No topic is deleted and no status is changed on the existing rows — the new
// batches get new rows of their own.
//
// Dry run:  node --env-file=.env.local scripts/migrate-roadmap-per-batch.mjs
// Apply:    node --env-file=.env.local scripts/migrate-roadmap-per-batch.mjs --yes
// Pick which batch keeps the current progress:   ... --batch "AI Automation Batch 6"
import { createClient } from "@libsql/client";
import { randomUUID } from "node:crypto";

const argv = process.argv.slice(2);
const apply = argv.includes("--yes");
const batchArg = argv.includes("--batch") ? argv[argv.indexOf("--batch") + 1] : null;

const url = process.env.TURSO_DATABASE_URL ?? "file:local.db";
const client = createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN });
console.log(`${apply ? "Migrating" : "DRY RUN against"} ${url}\n`);

const cols = (await client.execute("PRAGMA table_info(roadmap_nodes)")).rows.map((r) => r.name);
const needsColumn = !cols.includes("batch_id");
console.log(`roadmap_nodes.batch_id: ${needsColumn ? "missing — will be added" : "present"}`);

const batchRows = (await client.execute("select id, name from batches")).rows;
if (batchRows.length === 0) {
  console.log("\nNo batches exist — nothing to do.");
  process.exit(0);
}

const studentCounts = (
  await client.execute("select batch_id, count(*) n from users where role='student' group by batch_id")
).rows;
const studentsIn = (id) => Number(studentCounts.find((c) => c.batch_id === id)?.n ?? 0);

// The batch that keeps the roadmap as it stands: the one that has been doing it.
const owner = batchArg
  ? batchRows.find((b) => b.name === batchArg || b.id === batchArg)
  : [...batchRows].sort((a, b) => studentsIn(b.id) - studentsIn(a.id))[0];

if (!owner) {
  console.log(`\n✗ No batch named "${batchArg}". Available: ${batchRows.map((b) => b.name).join(", ")}`);
  process.exit(1);
}

const nodeCount = async (where, args = []) =>
  Number((await client.execute({ sql: `select count(*) n from roadmap_nodes ${where}`, args })).rows[0].n);

const unowned = needsColumn
  ? await nodeCount("")
  : await nodeCount("where batch_id is null");
const done = needsColumn
  ? await nodeCount("where status = 'completed'")
  : await nodeCount("where batch_id is null and status = 'completed'");

console.log(`\nExisting topics with no batch: ${unowned}  (${done} marked complete)`);
console.log(`These stay exactly as they are and become: ${owner.name}\n`);

console.log("Each other batch gets its own copy, all topics not started:");
const toClone = batchRows.filter((b) => b.id !== owner.id);
for (const b of toClone) {
  const have = needsColumn ? 0 : await nodeCount("where batch_id = ?", [b.id]);
  console.log(`  ${b.name.padEnd(26)} has ${have}, will get ${have ? 0 : unowned}`);
}
if (toClone.length === 0) console.log("  (none — only one batch exists)");

if (!apply) {
  console.log("\nNothing was changed. Re-run with --yes to apply.");
  process.exit(0);
}

console.log("");
if (needsColumn) {
  await client.execute("ALTER TABLE roadmap_nodes ADD COLUMN batch_id text");
  console.log("  ✓ added roadmap_nodes.batch_id");
}

const claimed = await client.execute({
  sql: "update roadmap_nodes set batch_id = ? where batch_id is null",
  args: [owner.id],
});
console.log(`  ✓ ${claimed.rowsAffected} existing topic(s) → ${owner.name} (progress untouched)`);

const template = (
  await client.execute({ sql: "select * from roadmap_nodes where batch_id = ?", args: [owner.id] })
).rows;

for (const b of toClone) {
  const have = await nodeCount("where batch_id = ?", [b.id]);
  if (have > 0) {
    console.log(`  · ${b.name}: already has ${have} topic(s), left alone`);
    continue;
  }
  for (const t of template) {
    await client.execute({
      sql: `insert into roadmap_nodes
              (id, course_id, batch_id, title, description, difficulty, duration, prerequisites,
               status, order_index, video_url, notes, slides_url, github_url, quiz_id,
               assignment_id, position_x, position_y)
            values (?, ?, ?, ?, ?, ?, ?, ?, 'not_started', ?, ?, ?, ?, ?, NULL, NULL, ?, ?)`,
      args: [
        randomUUID(), t.course_id, b.id, t.title, t.description, t.difficulty, t.duration,
        t.prerequisites, t.order_index, t.video_url, t.notes, t.slides_url, t.github_url,
        t.position_x, t.position_y,
      ],
    });
  }
  console.log(`  ✓ ${b.name}: ${template.length} topic(s) copied, none marked complete`);
}

console.log("\nVerifying:");
for (const b of batchRows) {
  const total = await nodeCount("where batch_id = ?", [b.id]);
  const complete = await nodeCount("where batch_id = ? and status = 'completed'", [b.id]);
  const pct = total ? Math.round((complete / total) * 100) : 0;
  console.log(`  ${b.name.padEnd(26)} ${complete}/${total} complete  (${pct}%)`);
}
const orphan = await nodeCount("where batch_id is null");
console.log(orphan ? `\n⚠ ${orphan} topic(s) still have no batch` : "\n✓ every topic belongs to a batch");
