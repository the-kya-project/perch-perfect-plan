// "Also share with the community" on the care app's Add a milestone sheet
// (backlog CR10; spec docs/specs/community-navigation-redesign.md §8).
//
// After a new custom moment saves, an owner who can use the Flock may post it
// to Flock talk: the moment's title as the post's title, "[Bird]'s [title]" as
// its text, the moment's photo copied into flock-posts (shareMomentToFlock,
// flockMomentShare.functions.ts) and the bird attached. Offered only while
// flock_enabled() is true, to a member or admin, for a bird they own and show
// in the Flock; never when editing, and never for the yearly anchors.
//
// Pure and dependency-free, so scripts/flock-shell.test.ts can run it. The
// moments page never imports this file: only the lazy-loaded switch does.

import { possessive } from "./journeys";

/** The space a shared moment posts to: Flock talk (slug `learn`). */
export const MOMENT_SHARE_SPACE = "learn" as const;

/** Whether the sheet shows the switch. `access` is flock_my_access(); it's
 *  asked for only after the gate says yes. */
export function offersMomentShare(p: {
  gateOn: boolean | undefined;
  access: { is_admin: boolean; member_now: boolean } | null | undefined;
  editing: boolean;
  birdId: string;
  ownBirdIds: Iterable<string>;
  shown: ReadonlyMap<string, boolean> | null | undefined;
}): boolean {
  if (p.gateOn !== true || p.editing || !p.access) return false;
  if (!p.access.is_admin && !p.access.member_now) return false;
  if (p.shown?.get(p.birdId) !== true) return false;
  for (const id of p.ownBirdIds) if (id === p.birdId) return true;
  return false;
}

/** The post's text: "Echo's First flight" ("Max' Eerste vlucht" in Dutch). */
export function momentShareBody(birdName: string, title: string, lang = "en"): string {
  return `${possessive(birdName, lang)} ${title.replace(/\s+/g, " ").trim()}`;
}
