// The side menu's badges and the menu tile's lime dot (backlog CR3): what's
// new in each space, Journeys and your chapter since you last opened it
// (20261129013000_flock_menu_counts.sql). Flock code only.
import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

const sb = supabase as any;

export type MenuArea = "start" | "learn" | "good" | "journeys" | "chapter";
export const MENU_AREAS: MenuArea[] = ["start", "learn", "good", "journeys", "chapter"];
export type MenuCounts = Record<MenuArea, number>;

export const MENU_COUNTS_QUERY = ["flock", "menu-counts"] as const;
const FIVE_MINUTES = 5 * 60_000;

const ZERO: MenuCounts = { start: 0, learn: 0, good: 0, journeys: 0, chapter: 0 };

/** The RPC's one row, or zeros for anything missing. */
export function toMenuCounts(v: unknown): MenuCounts {
  const row = (Array.isArray(v) ? v[0] : v) as Partial<Record<MenuArea, unknown>> | null | undefined;
  const out = { ...ZERO };
  if (!row || typeof row !== "object") return out;
  for (const a of MENU_AREAS) {
    const n = Number(row[a]);
    out[a] = Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  }
  return out;
}

/** A badge's text: nothing at zero, "9+" past nine. */
export function menuBadgeText(n: number): string | null {
  if (!(n > 0)) return null;
  return n > 9 ? "9+" : String(n);
}

/** The menu tile's dot: anything in the menu has a badge. (With no chapter,
 *  the database already counts the chapter as 0.) */
export function menuHasNews(c: MenuCounts | undefined): boolean {
  return !!c && MENU_AREAS.some((a) => c[a] > 0);
}

/** Cached five minutes; the drawer refreshes it when it opens. */
export function useMenuCounts() {
  return useQuery({
    queryKey: MENU_COUNTS_QUERY,
    staleTime: FIVE_MINUTES,
    queryFn: async (): Promise<MenuCounts> => {
      const r = await sb.rpc("flock_menu_counts");
      if (r.error) throw r.error;
      return toMenuCounts(r.data);
    },
  });
}

/** A screen that mounts twice as it opens marks its area once. */
const REMARK_AFTER_MS = 5_000;
const lastMarked = new Map<MenuArea, number>();

/** Marks an area seen when its screen opens (a space on the Feed, Journeys,
 *  the story viewer, your chapter), and clears its badge at once. A failure
 *  only leaves the badge until next time. */
export function useMarkFlockSeen(area: MenuArea | null | undefined) {
  const qc = useQueryClient();
  useEffect(() => {
    if (!area) return;
    const now = Date.now();
    if (now - (lastMarked.get(area) ?? 0) < REMARK_AFTER_MS) return;
    lastMarked.set(area, now);
    qc.setQueryData<MenuCounts>(MENU_COUNTS_QUERY, (old) => (old ? { ...old, [area]: 0 } : old));
    void (async () => {
      const r = await sb.rpc("flock_mark_seen", { p_area: area });
      if (!r.error) void qc.invalidateQueries({ queryKey: MENU_COUNTS_QUERY });
    })();
  }, [area, qc]);
}
