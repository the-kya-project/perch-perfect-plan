// Opening day and the free season's end, as the public founding, gift and
// redeem pages see them. Both are empty until Brittany sets them when she
// opens the Flock (flock_settings; read through getFlockPublicDates). Pure, so
// scripts/flock-shell.test.ts pins it.

export type FlockPublicDates = { opensAt: string | null; freeSeasonEndsAt: string | null };

export const NO_FLOCK_DATES: FlockPublicDates = { opensAt: null, freeSeasonEndsAt: null };

/** "Month Day, Year" (the month written out), on the Flock's day in Eastern time. */
export function formatFlockDay(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "America/New_York" });
}
