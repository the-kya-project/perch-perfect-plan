// npm run test:staging-record — pins the rules of scripts/staging-record.mjs,
// with a made-up staging. The "#686" test uses the real migration files.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { madeBy, projectRef, readFiles, report, review, STAGING_REF } from "./staging-record.mjs";

let n = 0;
function test(name, fn) { fn(); n++; console.log(`ok - ${name}`); }
const md5 = (s) => createHash("md5").update(s).digest("hex");
const file = (version, name, sql) => ({ version, name, sql });
const fn = (name, body) => `create or replace function ${name}() returns int language sql as $$${body}$$;`;

/** A staging that ran `ran` (in order) and recorded `recorded`. */
function staging(ran, recorded = ran) {
  const s = { migrations: recorded.map(({ version, name }) => ({ version, name })), objects: {}, functions: {} };
  for (const f of ran) for (const o of madeBy(f.sql)) {
    if (o.kind === "function") s.functions[o.name] = [o.hash];
    else (s.objects[o.kind] ??= []).push(o.name);
  }
  return s;
}
const results = (r) => Object.fromEntries(r.unrecorded.map((u) => [u.name, u.result]));
const levels = (r) => report(r).map((l) => l.level);

const base = file("20260101000000", "base", `create table public.birds (id int); ${fn("private.rule", "select 1")}`);
const added = file("20260201000000", "added", "create table if not exists public.perches (id int);");
const data = file("20260202000000", "data", "update public.birds set id = 1;");
const rewrite = file("20260203000000", "rewrite", fn("private.rule", "select 2"));

test("reads what a file makes, and ignores comments and function bodies", () => {
  assert.deepEqual(madeBy(`-- create table public.no (id int);
    CREATE TABLE IF NOT EXISTS public.a (id int); create unique index a_idx on public.a (id);
    alter table public.a add column if not exists b int, add constraint a_ok check (b > 0);
    create policy "Read own" on public.a for select using (true);
    create trigger t_go after insert on public.a for each row execute function private.f();
    create or replace function private.f(p int default 1) returns trigger language plpgsql as $$ begin create table public.inner_one (id int); end $$;
    do $$ begin perform cron.schedule('Tidy-hourly', '1 * * * *', $c$select 1$c$); end $$;`).map((o) => `${o.kind} ${o.name}`).sort(),
  ["column public.a.b", "constraint a_ok", "function private.f", "index a_idx", "job tidy-hourly", "policy read own", "table public.a", "trigger t_go"]);
  assert.equal(madeBy(fn("x", "select 1"))[0].hash, md5("select 1"));
});

test("passes when everything is recorded", () => {
  const r = review([base, added, data, rewrite], staging([base, added, data, rewrite]));
  assert.ok(r.ok);
  assert.deepEqual(levels(r), ["info"]);
});

test("passes a new change that staging doesn't have yet, and lists it", () => {
  const r = review([base, added, rewrite], staging([base]));
  assert.ok(r.ok);
  assert.deepEqual(results(r), { added: "not_there", rewrite: "not_there" });
});

test("fails a change that was run but not recorded", () => {
  const r = review([base, added], staging([base, added], [base]));
  assert.ok(!r.ok);
  assert.deepEqual(r.unrecorded[0].found, ["table public.perches"]);
  assert.match(report(r)[0].text, /already run on staging, but not recorded.*20260201000000/s);
});

test("fails a rewritten function that is already live but not recorded", () => {
  const r = review([base, rewrite], staging([base, rewrite], [base]));
  assert.ok(!r.ok);
  assert.deepEqual(r.unrecorded[0].found, ["function private.rule"]);
});

test("warns, and passes, when a file only changes data", () => {
  const r = review([base, data], staging([base]));
  assert.ok(r.ok);
  assert.deepEqual(levels(r), ["warning"]);
});

test("fails when staging recorded the same change under another version", () => {
  const r = review([base, added], staging([base, { ...added, version: "20260201999999" }]));
  assert.ok(!r.ok);
  assert.equal(r.unrecorded[0].recordedAs, "20260201999999");
  assert.equal(r.missingFiles.length, 0, "said once");
});

test("mentions a recorded change whose file isn't in this branch", () => {
  const r = review([base], staging([base, added]));
  assert.ok(r.ok);
  assert.match(report(r).at(-1).text, /merge that one first/);
});

test("#686: catches the changes that were run by hand", () => {
  const files = readFiles(new URL("../supabase/migrations", import.meta.url).pathname);
  const four = ["20261228100000", "20261229120000", "20261229123000", "20261229175113"];
  const then = files.filter((f) => f.version <= "20261230210344");
  const r = review(then, staging(then, then.filter((f) => !four.includes(f.version))));
  assert.ok(!r.ok);
  assert.deepEqual(results(r), {
    web_signin_links: "already_there", gift_after_own_time: "already_there",
    gift_redeemer_can_delete_account: "cant_tell", founder_names_from_email_cleanup: "cant_tell",
  });
  assert.ok(review(then, staging(then)).ok, "and passes once they're recorded");
});

test("only ever reads staging", () => {
  assert.equal(projectRef(`postgresql://postgres.${STAGING_REF}:p%40ss@aws-0-us-east-1.pooler.supabase.com:5432/postgres`), STAGING_REF);
  assert.equal(projectRef("postgresql://postgres:pw@db.koyqdyamazuuwvqbttnj.supabase.co:5432/postgres"), "koyqdyamazuuwvqbttnj");
  assert.equal(projectRef(""), null);
});

console.log(`\n${n} passed`);
