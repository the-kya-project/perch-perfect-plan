// "Save to [bird]'s moments too" (backlog CR8; spec
// docs/specs/community-navigation-redesign.md §6 "Saving to moments").
//
// When an owner posts with one of their birds attached and leaves the box
// checked, the post is also kept as a custom moment on that bird: title = the
// post's title, or the opening words of the body; date = today on the owner's
// device; photo = the post's first photo, copied into the bird's own photo
// storage (saveFlockPostToMoments, flockPostMoments.functions.ts). The moment
// is linked by `moments.flock_post_id`, so a post is saved at most once.
// Not on edits, challenge entries or pod posts.
//
// Pure and dependency-free, so scripts/flock-shell.test.ts can run it.

/** How much of the body a moment's title takes when the post has no title. */
export const MOMENT_TITLE_FROM_BODY = 60;

/** The moment's title: the post's title, or the first 60 characters of the
 *  body with line breaks and runs of spaces made single spaces. Counted in
 *  code points, so an emoji is never cut in half; a word cut in the middle is
 *  dropped back to the last space (when that leaves at least half). */
export function momentTitleFor(title: string | null | undefined, body: string): string {
  const t = (title ?? "").replace(/\s+/g, " ").trim();
  if (t) return t;
  const chars = Array.from(body.replace(/\s+/g, " ").trim());
  if (chars.length <= MOMENT_TITLE_FROM_BODY) return chars.join("");
  const cut = chars.slice(0, MOMENT_TITLE_FROM_BODY);
  if (chars[MOMENT_TITLE_FROM_BODY] !== " ") {
    const space = cut.lastIndexOf(" ");
    if (space >= MOMENT_TITLE_FROM_BODY / 2) return cut.slice(0, space).join("");
  }
  return cut.join("").trim();
}

/** Spaces a post saved to moments may be in: never a challenge entry or a pod
 *  check-in. A Do good post waiting for review counts: the moment is the
 *  owner's own keepsake and shows nowhere in the Flock. */
export const MOMENT_POST_SPACES: ReadonlySet<string> = new Set(["learn", "start", "good", "chapter"]);

/** Whether the composer shows the checkbox: a new post (not an edit, a pod
 *  check-in or a challenge entry) with a bird the person owns. */
export function offersSaveToMoments(p: { editing: boolean; pod: boolean; challenge: boolean; birdId: string | null; ownedBirdIds: Iterable<string> }): boolean {
  if (p.editing || p.pod || p.challenge || !p.birdId) return false;
  for (const id of p.ownedBirdIds) if (id === p.birdId) return true;
  return false;
}
