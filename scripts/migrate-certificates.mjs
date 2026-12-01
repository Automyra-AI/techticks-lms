// Adds the certificate approval gate to the live database.
//
// Purely additive: the certificates table (if it is missing), four nullable
// columns — approved_by, period_start, period_end, display_name — and the
// app_settings key/value table that holds the signatures and the printed
// course name. No existing row is read, changed or deleted, and no certificate
// is created: a student only gets one once an admin approves it in the portal.
//
// Dry run:  node --env-file=.env.local scripts/migrate-certificates.mjs
// Apply:    node --env-file=.env.local scripts/migrate-certificates.mjs --yes
import { createClient } from "@libsql/client";

const apply = process.argv.includes("--yes");
const url = process.env.TURSO_DATABASE_URL ?? "file:local.db";
const client = createClient({ url, authToken: process.env.TURSO_AUTH_TOKEN });
console.log(`${apply ? "Migrating" : "DRY RUN against"} ${url}\n`);

const tables = (await client.execute("select name from sqlite_master where type='table'")).rows.map(
  (r) => r.name
);
const hasTable = tables.includes("certificates");
const cols = hasTable
  ? (await client.execute("PRAGMA table_info(certificates)")).rows.map((r) => r.name)
  : [];
const before = hasTable
  ? Number((await client.execute("select count(*) n from certificates")).rows[0].n)
  : 0;

const newColumns = [
  ["approved_by", "text"],
  ["period_start", "text"],
  ["period_end", "text"],
  ["display_name", "text"],
];

const hasSettings = tables.includes("app_settings");

const plan = [];
if (!hasTable) plan.push("create table certificates");
else for (const [name] of newColumns) {
  if (!cols.includes(name)) plan.push(`add certificates.${name}`);
}

if (!hasSettings) plan.push("create table app_settings");

console.log(`certificates table: ${hasTable ? `present, ${before} row(s)` : "missing"}`);
console.log(`app_settings table: ${hasSettings ? "present" : "missing"}`);
if (hasTable) console.log(`existing columns:   ${cols.join(", ")}`);
console.log("\nPlanned changes:");
if (plan.length === 0) console.log("  (nothing to do — already up to date)");
for (const p of plan) console.log(`  - ${p}`);

if (!apply) {
  console.log("\nNothing was changed. Re-run with --yes to apply.");
  process.exit(0);
}
console.log("");

if (!hasTable) {
  await client.execute(`CREATE TABLE IF NOT EXISTS certificates (
    id text PRIMARY KEY,
    user_id text NOT NULL REFERENCES users(id),
    course_id text NOT NULL REFERENCES courses(id),
    issued_at text NOT NULL,
    approved_by text,
    period_start text,
    period_end text,
    display_name text,
    pdf_url text
  )`);
  console.log("  ✓ created certificates");
} else {
  for (const [name, type] of newColumns) {
    if (cols.includes(name)) {
      console.log(`  · certificates.${name} already there, skipped`);
      continue;
    }
    await client.execute(`ALTER TABLE certificates ADD COLUMN ${name} ${type}`);
    console.log(`  ✓ added certificates.${name}`);
  }
}

await client.execute(`CREATE TABLE IF NOT EXISTS app_settings (
  key text PRIMARY KEY,
  value text NOT NULL,
  updated_at text
)`);
console.log(`  ${hasSettings ? "·" : "✓"} app_settings ${hasSettings ? "already there" : "created"}`);

const after = (await client.execute("PRAGMA table_info(certificates)")).rows.map((r) => r.name);
const rows = Number((await client.execute("select count(*) n from certificates")).rows[0].n);
const missing = [
  "id", "user_id", "course_id", "issued_at", "approved_by", "period_start", "period_end", "display_name",
].filter((c) => !after.includes(c));
const settingsOk = (
  await client.execute("select count(*) n from sqlite_master where type='table' and name='app_settings'")
).rows[0].n;

console.log(`\nColumns now: ${after.join(", ")}`);
console.log(`Rows: ${before} before → ${rows} after${rows === before ? " (unchanged, as expected)" : "  ⚠ CHANGED"}`);
console.log(`app_settings: ${Number(settingsOk) === 1 ? "present" : "MISSING"}`);
console.log(missing.length ? `✗ still missing: ${missing.join(", ")}` : "✓ schema complete");
