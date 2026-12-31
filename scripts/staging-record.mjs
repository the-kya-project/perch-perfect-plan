// Is staging's record of database changes true? Run on every pull request that
// touches supabase/migrations (.github/workflows/staging-record.yml).
//
// Staging gets each migration file from `supabase db push` after a merge, which
// runs every file staging hasn't recorded. If someone already ran one there as
// plain SQL, to try it out, staging has the change but not the record, and the
// push runs it a second time. In Dec 2026 that would have put old rescue rules
// back over newer ones (#686).
//
// For each file staging hasn't recorded, this looks for what the file makes:
//   * already there  → fail: it was run without being recorded
//   * not there      → fine: staging gets it after the merge
//   * can't tell     → a warning: the file only changes data, or changes things
//                      that were already there
// It also fails when staging recorded this change under another version number,
// and mentions any recorded change whose file isn't in this branch.
//
// Reads only, in a READ ONLY transaction, and only from staging. The rules are
// pure functions, pinned by `npm run test:staging-record`.
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export const STAGING_REF = "upygspynanvuxthgnaph";

/** The project a connection string points at, or null. Same rule as staging-migrations.yml. */
export function projectRef(url) {
  const rest = String(url ?? "").replace(/^[^:]*:\/\//, "");
  const user = rest.split("@")[0].split(":")[0];
  if (user.startsWith("postgres.")) return user.slice("postgres.".length) || null;
  const host = rest.slice(rest.lastIndexOf("@") + 1).split(/[:/?]/)[0];
  return /^db\.([a-z0-9]+)\.supabase\.co$/.exec(host)?.[1] ?? null;
}

const md5 = (s) => createHash("md5").update(s).digest("hex");
const bare = (s) => s.replaceAll('"', "").toLowerCase();
/** "public.x" for "x"; any other schema is kept. */
const full = (s) => (bare(s).includes(".") ? bare(s) : `public.${bare(s)}`);

/** Comments out, and quoted bodies swapped for a marker, so words inside a
 *  function are never read as statements. */
function split(sql) {
  const bodies = [];
  const text = sql.replace(/--[^\n]*|\/\*[\s\S]*?\*\/|(\$\w*\$)([\s\S]*?)\1|'(?:[^']|'')*'/g, (m, tag, body) => {
    if (tag) { bodies.push(body); return ` $${bodies.length - 1}$ `; }
    return m.startsWith("'") ? m : " ";
  });
  return { text, bodies };
}

/** What a migration file makes: [{ kind, name, hash? }]. */
export function madeBy(sql) {
  const { text, bodies } = split(sql);
  const out = [];
  const each = (re, fn) => { for (const m of text.matchAll(re)) out.push(fn(m)); };
  const id = String.raw`("?\w+"?(?:\."?\w+"?)?)`;
  each(new RegExp(String.raw`\bcreate\s+(?:unlogged\s+)?table\s+(?:if\s+not\s+exists\s+)?${id}`, "gi"), (m) => ({ kind: "table", name: full(m[1]) }));
  each(new RegExp(String.raw`\bcreate\s+(?:or\s+replace\s+)?(?:materialized\s+)?view\s+(?:if\s+not\s+exists\s+)?${id}`, "gi"), (m) => ({ kind: "view", name: full(m[1]) }));
  each(new RegExp(String.raw`\bcreate\s+(?:unique\s+)?index\s+(?:concurrently\s+)?(?:if\s+not\s+exists\s+)?("?\w+"?)\s+on\s+`, "gi"), (m) => ({ kind: "index", name: bare(m[1]) }));
  each(new RegExp(String.raw`\bcreate\s+(?:or\s+replace\s+)?(?:constraint\s+)?trigger\s+("?\w+"?)`, "gi"), (m) => ({ kind: "trigger", name: bare(m[1]) }));
  each(new RegExp(String.raw`\bcreate\s+policy\s+("[^"]+"|\w+)\s+on\s+`, "gi"), (m) => ({ kind: "policy", name: bare(m[1]) }));
  for (const a of text.matchAll(new RegExp(String.raw`\balter\s+table\s+(?:if\s+exists\s+)?(?:only\s+)?${id}([^;]*)`, "gi"))) {
    for (const c of a[2].matchAll(/\badd\s+column\s+(?:if\s+not\s+exists\s+)?("?\w+"?)/gi)) out.push({ kind: "column", name: `${full(a[1])}.${bare(c[1])}` });
    for (const c of a[2].matchAll(/\badd\s+constraint\s+("?\w+"?)/gi)) out.push({ kind: "constraint", name: bare(c[1]) });
  }
  // The header runs to the first quoted body: "as $0$".
  for (const m of text.matchAll(new RegExp(String.raw`\bcreate\s+(?:or\s+replace\s+)?function\s+${id}\s*\([^;]*?\bas\s+\$(\d+)\$`, "gi"))) {
    out.push({ kind: "function", name: full(m[1]), hash: md5(bodies[Number(m[2])]) });
  }
  // Jobs are scheduled inside do-blocks, so look in the whole file.
  for (const m of sql.replace(/--[^\n]*/g, " ").matchAll(/cron\.schedule\(\s*'([^']+)'/gi)) out.push({ kind: "job", name: m[1].toLowerCase() });
  return out;
}

/** files: [{ version, name, sql }]; staging: { migrations: [{version,name}], objects: { kind: [name] }, functions: { name: [hash] } } */
export function review(files, staging) {
  const recorded = new Set(staging.migrations.map((m) => m.version));
  const known = files.filter((f) => recorded.has(f.version));
  const knownWords = new Set(known.flatMap((f) => f.sql.toLowerCase().match(/[\w-]+/g) ?? []));
  // The newest recorded text of each function. A later file may have rewritten
  // it, so a match only counts when it differs from what was there before.
  const before = new Map();
  for (const f of [...known].sort((a, b) => a.version.localeCompare(b.version))) {
    for (const o of madeBy(f.sql)) if (o.kind === "function") before.set(o.name, o.hash);
  }
  const has = (o) => (o.kind === "function" ? staging.functions[o.name] : staging.objects[o.kind]?.includes(o.name));
  const last = (n) => n.split(".").pop();
  const seen = (o) => knownWords.has(last(o.name)) || (o.kind === "policy" && known.some((f) => f.sql.toLowerCase().includes(o.name)));

  const unrecorded = files.filter((f) => !recorded.has(f.version)).map((f) => {
    const other = staging.migrations.find((m) => m.name === f.name && !files.some((x) => x.version === m.version));
    if (other) return { ...f, result: "renamed", recordedAs: other.version, found: [] };
    const made = madeBy(f.sql);
    // Something no recorded file mentions can only have come from this one.
    const fresh = made.filter((o) => !seen(o));
    const rewritten = made.filter((o) => o.kind === "function" && before.has(o.name) && before.get(o.name) !== o.hash);
    const found = [
      ...fresh.filter(has),
      ...rewritten.filter((o) => staging.functions[o.name]?.includes(o.hash)),
    ].map((o) => `${o.kind} ${o.name}`);
    const result = found.length ? "already_there" : fresh.length + rewritten.length ? "not_there" : "cant_tell";
    return { ...f, result, found: [...new Set(found)] };
  });
  const missingFiles = staging.migrations.filter((m) => !files.some((f) => f.version === m.version) && !unrecorded.some((u) => u.recordedAs === m.version));
  return { unrecorded, missingFiles, ok: !unrecorded.some((u) => u.result === "already_there" || u.result === "renamed") };
}

/** Plain words for the run's log and summary. */
export function report({ unrecorded, missingFiles }) {
  const lines = [];
  const add = (level, text) => lines.push({ level, text });
  if (!unrecorded.length) add("info", "Staging has recorded every database change in this branch.");
  for (const u of unrecorded) {
    const file = `${u.version}_${u.name}.sql`;
    if (u.result === "already_there") {
      add("error", `${file} was already run on staging, but not recorded. Found there: ${u.found.slice(0, 6).join(", ")}${u.found.length > 6 ? ` and ${u.found.length - 6} more` : ""}. The next staging update would run it again. Compare it with staging, and if it matches, record it: supabase migration repair --linked --status applied ${u.version} (from a folder linked to staging, never the main one). See "Trying a database change on staging" in CLAUDE.md.`);
    } else if (u.result === "renamed") {
      add("error", `${file}: staging recorded this change as ${u.recordedAs}. Rename the file to ${u.recordedAs}_${u.name}.sql so the two match.`);
    } else if (u.result === "cant_tell") {
      add("warning", `${file} isn't recorded on staging, and this check can't tell whether it was run there: it only changes data, or things that already existed. If you ran it (or did the same by hand), record it before merging.`);
    } else {
      add("info", `${file} isn't on staging yet. That's expected: staging gets it after the merge.`);
    }
  }
  for (const m of missingFiles) {
    add("warning", `Staging has recorded ${m.version}_${m.name ?? ""}, which isn't in this branch. If it belongs to another open pull request, merge that one first: until its file is on main, the staging update stops with "Remote migration versions not found". If it's already on main, update this branch.`);
  }
  return lines;
}

const SNAPSHOT = `
begin read only;
select json_build_object(
  'migrations', (select json_agg(json_build_object('version', version, 'name', name) order by version) from supabase_migrations.schema_migrations),
  'objects', json_build_object(
    'table', (select json_agg(schemaname || '.' || tablename) from pg_tables where schemaname in ('public', 'private')),
    'view', (select json_agg(n.nspname || '.' || c.relname) from pg_class c join pg_namespace n on n.oid = c.relnamespace where c.relkind in ('v', 'm') and n.nspname in ('public', 'private')),
    'index', (select json_agg(indexname) from pg_indexes where schemaname in ('public', 'private')),
    'trigger', (select json_agg(tgname) from pg_trigger where not tgisinternal),
    'policy', (select json_agg(lower(policyname)) from pg_policies),
    'constraint', (select json_agg(conname) from pg_constraint),
    'column', (select json_agg(n.nspname || '.' || c.relname || '.' || a.attname) from pg_attribute a join pg_class c on c.oid = a.attrelid join pg_namespace n on n.oid = c.relnamespace where c.relkind in ('r', 'p') and n.nspname in ('public', 'private') and a.attnum > 0 and not a.attisdropped),
    'job', (select json_agg(lower(jobname)) from cron.job)
  ),
  'functions', (select json_object_agg(f.name, f.hashes) from (
    select n.nspname || '.' || p.proname as name, json_agg(md5(p.prosrc)) as hashes
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname in ('public', 'private') group by 1) f)
);
rollback;`;

export function readFiles(dir) {
  return readdirSync(dir).filter((f) => /^\d+_.+\.sql$/.test(f)).sort().map((f) => ({
    version: f.split("_")[0], name: f.slice(f.indexOf("_") + 1, -4), sql: readFileSync(`${dir}/${f}`, "utf8"),
  }));
}

function main() {
  const url = process.env.STAGING_DB_URL;
  if (!url) { console.log("::error::Repository secret STAGING_DB_URL is not set."); return 1; }
  if (projectRef(url) !== STAGING_REF) { console.log(`::error::STAGING_DB_URL is not the staging project (${STAGING_REF}). Refusing to run.`); return 1; }
  let staging;
  try {
    staging = JSON.parse(execFileSync("psql", [url, "-X", "-q", "-At", "-v", "ON_ERROR_STOP=1", "-c", SNAPSHOT], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, stdio: ["ignore", "pipe", "pipe"] }));
  } catch (e) {
    // Never print the error itself: it can repeat the connection string.
    const why = String(e?.stderr ?? "").split("\n").find((l) => /^(psql: )?(error|fatal)/i.test(l) && !l.includes("postgres")) ?? "";
    console.log(`::error::Couldn't read staging. ${why}`);
    return 1;
  }
  const result = review(readFiles("supabase/migrations"), staging);
  for (const l of report(result)) console.log(l.level === "info" ? l.text : `::${l.level}::${l.text}`);
  return result.ok ? 0 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exit(main());
