// npm run test:vercel-ignore-build — pins the docs-only build skip
// (scripts/vercel-ignore-build.mjs) with git faked.
import assert from "node:assert/strict";
import { decide, isDocsOnly } from "./vercel-ignore-build.mjs";

const PREV = "a".repeat(40);
const HEAD = "b".repeat(40);
const env = { VERCEL_GIT_PREVIOUS_SHA: PREV, VERCEL_GIT_COMMIT_SHA: HEAD };
const quiet = () => {};

// A fake git: `changed` is the diff output; `missing` makes cat-file fail
// (commit not in the shallow clone); `fail` names a subcommand that throws.
function fakeGit({ changed = [], missing = false, fail = null } = {}) {
  const calls = [];
  const run = (args) => {
    calls.push(args.join(" "));
    if (fail && args[0] === fail) throw new Error(`fatal: ${fail} failed`);
    if (args[0] === "cat-file" && missing) throw new Error("fatal: Not a valid object name");
    if (args[0] === "diff") return changed.join("\n") + (changed.length ? "\n" : "");
    return "";
  };
  return { run, calls };
}

let n = 0;
function test(name, fn) {
  fn();
  n++;
  console.log(`ok - ${name}`);
}

test("isDocsOnly: docs/ and top-level Markdown only", () => {
  assert.equal(isDocsOnly([]), true);
  assert.equal(isDocsOnly(["docs/agent-log.md", "docs/flock/mockups/a.png", "CLAUDE.md", "README.md"]), true);
  assert.equal(isDocsOnly(["src/README.md"]), false);
  assert.equal(isDocsOnly(["docs/BACKLOG.md", "src/main.tsx"]), false);
  assert.equal(isDocsOnly(["notes.txt"]), false);
  assert.equal(isDocsOnly(["documents/x.md"]), false);
});

test("docs-only change skips", () => {
  const g = fakeGit({ changed: ["docs/agent-log.md", "docs/REVIEW_QUEUE.md", "docs/BACKLOG.md", "CLAUDE.md"] });
  assert.equal(decide(env, g.run, quiet), 0);
  assert.ok(g.calls.includes(`diff --name-only ${PREV} ${HEAD}`));
});

test("an empty commit skips", () => {
  assert.equal(decide(env, fakeGit({ changed: [] }).run, quiet), 0);
});

for (const f of [
  "src/routes/index.tsx",
  "supabase/migrations/20261202000000_x.sql",
  "package.json",
  "vercel.json",
  "public/kya_parrot_icon_teal.png",
  ".github/workflows/hydration.yml",
  "src/flock/README.md",
]) {
  test(`${f} builds (even alongside docs)`, () => {
    assert.equal(decide(env, fakeGit({ changed: ["docs/agent-log.md", f] }).run, quiet), 1);
    assert.equal(decide(env, fakeGit({ changed: [f] }).run, quiet), 1);
  });
}

test("a previous commit missing from the shallow clone is fetched first", () => {
  const g = fakeGit({ changed: ["docs/x.md"], missing: true });
  assert.equal(decide(env, g.run, quiet), 0);
  assert.ok(g.calls.includes(`fetch --depth=200 origin ${PREV}`));
});

test("deploying the same commit again builds (a setting changed)", () => {
  const sha = "a".repeat(40);
  const noGit = () => { throw new Error("git shouldn't be needed"); };
  assert.equal(decide({ VERCEL_GIT_PREVIOUS_SHA: sha, VERCEL_GIT_COMMIT_SHA: sha }, noGit, () => {}), 1);
});

test("a git error builds", () => {
  assert.equal(decide(env, fakeGit({ fail: "diff" }).run, quiet), 1);
  assert.equal(decide(env, fakeGit({ missing: true, fail: "fetch" }).run, quiet), 1);
});

test("no previous SHA builds", () => {
  const g = fakeGit({ changed: ["docs/x.md"] });
  assert.equal(decide({ VERCEL_GIT_COMMIT_SHA: HEAD }, g.run, quiet), 1);
  assert.equal(decide({ VERCEL_GIT_PREVIOUS_SHA: "", VERCEL_GIT_COMMIT_SHA: HEAD }, g.run, quiet), 1);
  assert.equal(g.calls.length, 0);
});

test("no commit SHA compares with HEAD", () => {
  const g = fakeGit({ changed: ["docs/x.md"] });
  assert.equal(decide({ VERCEL_GIT_PREVIOUS_SHA: PREV }, g.run, quiet), 0);
  assert.ok(g.calls.includes(`diff --name-only ${PREV} HEAD`));
});

console.log(`\n${n} passed`);
