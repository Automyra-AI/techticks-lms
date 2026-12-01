// Makes each batch's data its own.
//
// Two changes:
//   1. resources gains a nullable batch_id, like the other content tables.
//   2. Content that predates batches (batch_id IS NULL) is stamped with the
//      batch it actually belongs to — the cohort running today.
//
// Step 2 matters: a row with no batch is treated as shared, so without it
// every assignment, resource and session from the current cohort would show up
// for a new batch 7 the moment it is created.
//
// Nothing is deleted and no row loses a value: only NULL batch_id is written.
//
// Dry run:  node --env-file=.env.local scripts/migrate-batch-isolation.mjs
// Apply:    node --env-file=.env.local scripts/migrate-batch-isolation.mjs --yes
// Pick the batch explicitly:            ... --batch "AI Automation Batch 6"
// Also place batch-less students:       ... --include-students
import { createClient } from "@libsql/client";

const argv = process.argv.slice(2);
const apply = argv.includes("--yes");
const includeStudents = argv.includes("--include-students");
const batchArg = argv.includes("--batch") ? argv[argv.indexOf("--batch") + 1] : null;

const url = process.env.TURSO_DATABASE_URL ?? "file:local.db";
const client = createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN });
console.log(`${apply ? "Migrating" : "DRY RUN against"} ${url}\n`);

const CONTENT = ["assignments", "sessions", "quizzes", "announcements", "presentations", "resources"];

const tables = (await client.execute("select name from sqlite_master where type='table'")).rows.map(
  (r) => r.name
);
const columns = async (t) =>
  (await client.execute(`PRAGMA table_info(${t})`)).rows.map((r) => r.name);

// ---------------------------------------------------------------- 1. column
const resourceCols = tables.includes("resources") ? await columns("resources") : [];
const needsColumn = tables.includes("resources") && !resourceCols.includes("batch_id");
console.log(`resources.batch_id: ${needsColumn ? "missing — will be added" : "present"}`);

// ---------------------------------------------------------------- 2. target
const batchRows = (await client.execute("select id, name from batches")).rows;
if (batchRows.length === 0) {
  console.log("\nNo batches exist yet — nothing to backfill. Create a batch first.");
  process.exit(0);
}

const counts = (
  await client.execute(
    "select batch_id, count(*) n from users where role = 'student' group by batch_id"
  )
).rows;
const studentsIn = (id) => Number(counts.find((c) => c.batch_id === id)?.n ?? 0);

let target = batchArg
  ? batchRows.find((b) => b.name === batchArg || b.id === batchArg)
  : [...batchRows].sort((a, b) => studentsIn(b.id) - studentsIn(a.id))[0];

if (!target) {
  console.log(`\n✗ No batch named "${batchArg}". Available: ${batchRows.map((b) => b.name).join(", ")}`);
  process.exit(1);
}

console.log(`\nBatches:`);
for (const b of batchRows) {
  console.log(`  ${b.id === target.id ? "→" : " "} ${b.name}  (${studentsIn(b.id)} students)`);
}
const unplaced = studentsIn(null);
if (unplaced) console.log(`    ${unplaced} student(s) are in no batch`);
console.log(`\nBackfill target: ${target.name}`);

// ---------------------------------------------------------------- 3. plan
console.log("\nRows with no batch, which would otherwise show to every cohort:");
const plan = [];
for (const t of CONTENT) {
  if (!tables.includes(t)) continue;
  if (t === "resources" && needsColumn) {
    const all = Number((await client.execute("select count(*) n from resources")).rows[0].n);
    if (all) plan.push([t, all]);
    console.log(`  ${t.padEnd(14)} ${String(all).padStart(4)}  (every row — the column is new)`);
    continue;
  }
  if (!(await columns(t)).includes("batch_id")) continue;
  const n = Number(
    (await client.execute(`select count(*) n from ${t} where batch_id is null`)).rows[0].n
  );
  if (n) plan.push([t, n]);
  console.log(`  ${t.padEnd(14)} ${String(n).padStart(4)}`);
}
if (includeStudents && unplaced) plan.push(["users (students)", unplaced]);

if (plan.length === 0 && !needsColumn) {
  console.log("\nNothing to do — every row already belongs to a batch.");
  process.exit(0);
}

if (!apply) {
  console.log(
    `\nNothing was changed. Re-run with --yes to apply.` +
      (unplaced && !includeStudents
        ? `\nNote: ${unplaced} student(s) have no batch and stay that way — add --include-students to place them in ${target.name}.`
        : "")
  );
  process.exit(0);
}

// ---------------------------------------------------------------- 4. apply
console.log("");
if (needsColumn) {
  await client.execute("ALTER TABLE resources ADD COLUMN batch_id text");
  console.log("  ✓ added resources.batch_id");
}

for (const t of CONTENT) {
  if (!tables.includes(t)) continue;
  if (!(await columns(t)).includes("batch_id")) continue;
  const res = await client.execute({
    sql: `update ${t} set batch_id = ? where batch_id is null`,
    args: [target.id],
  });
  console.log(`  ✓ ${t}: ${res.rowsAffected} row(s) → ${target.name}`);
}

if (includeStudents && unplaced) {
  const res = await client.execute({
    sql: "update users set batch_id = ? where role = 'student' and batch_id is null",
    args: [target.id],
  });
  console.log(`  ✓ users: ${res.rowsAffected} student(s) → ${target.name}`);
}

// ---------------------------------------------------------------- 5. verify
console.log("\nVerifying:");
let clean = true;
for (const t of CONTENT) {
  if (!tables.includes(t)) continue;
  if (!(await columns(t)).includes("batch_id")) continue;
  const left = Number(
    (await client.execute(`select count(*) n from ${t} where batch_id is null`)).rows[0].n
  );
  const total = Number((await client.execute(`select count(*) n from ${t}`)).rows[0].n);
  if (left) clean = false;
  console.log(`  ${t.padEnd(14)} ${total - left}/${total} placed${left ? `  ⚠ ${left} still unbatched` : ""}`);
}
console.log(clean ? "\n✓ every content row belongs to a batch" : "\n⚠ some rows are still unbatched");
