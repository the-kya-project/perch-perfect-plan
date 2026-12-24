// Vercel's "Ignored Build Step" (vercel.json → ignoreCommand).
// Exit 0 tells Vercel to skip the build; exit 1 tells it to build.
//
// We skip only when every file changed since the last deployed commit is
// documentation: anything under docs/, or a Markdown file at the top level
// (README.md, CLAUDE.md, …). An empty commit changes nothing, so it skips too.
// Anything else, or any doubt (no previous commit, a git error), builds.
// Deploying the same commit again builds too: someone pressed Redeploy, usually
// because a Vercel setting changed, and settings only take effect in a new build.
//
// The Free-user regression workflow imports isDocsOnly so its fallback to an
// earlier preview follows the same rule. See "Deploy" in CLAUDE.md.
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";

export function isDocsOnly(files) {
  return files.every((f) => f.startsWith("docs/") || (!f.includes("/") && f.toLowerCase().endsWith(".md")));
}

export function git(args) {
  return execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
}

const BUILD = 1;
const SKIP = 0;

export function decide(env = process.env, run = git, log = console.log) {
  const prev = env.VERCEL_GIT_PREVIOUS_SHA;
  const head = env.VERCEL_GIT_COMMIT_SHA || "HEAD";
  if (!prev) {
    log("Building: Vercel didn't say which commit was deployed before, so we can't tell what changed.");
    return BUILD;
  }
  if (prev === env.VERCEL_GIT_COMMIT_SHA) {
    log(`Building: ${prev.slice(0, 7)} is being deployed again, so a setting may have changed.`);
    return BUILD;
  }
  try {
    try {
      run(["cat-file", "-e", `${prev}^{commit}`]);
    } catch {
      log(`The previous deployed commit ${prev} isn't in this shallow clone; fetching it.`);
      run(["fetch", "--depth=200", "origin", prev]);
    }
    const files = run(["diff", "--name-only", prev, head])
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);
    if (isDocsOnly(files)) {
      log(
        files.length
          ? `Skipping the build: only documentation changed since ${prev.slice(0, 7)} (${files.length} file(s): ${files.slice(0, 10).join(", ")}${files.length > 10 ? ", …" : ""}).`
          : `Skipping the build: nothing changed since ${prev.slice(0, 7)} (an empty commit).`,
      );
      return SKIP;
    }
    const app = files.filter((f) => !isDocsOnly([f]));
    log(`Building: app files changed since ${prev.slice(0, 7)} (${app.slice(0, 10).join(", ")}${app.length > 10 ? ", …" : ""}).`);
    return BUILD;
  } catch (e) {
    log(`Building: git couldn't compare with ${prev} (${String(e?.message || e).split("\n")[0]}), so we build to be safe.`);
    return BUILD;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exit(decide());
}
