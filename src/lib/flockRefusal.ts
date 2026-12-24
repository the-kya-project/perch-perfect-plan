// The database's answer to a paused or removed member (backlog 2.14,
// private.require_good_standing): every Flock write can be refused with
// flock_paused, flock_removed or flock_email_blocked. The Flock's data modules
// pass their errors through here, so the layout (StandingParts) hears about it
// and shows the pause message or the removed screen, whatever was tapped and
// however old the page is. The error itself is unchanged.

export const FLOCK_REFUSED_EVENT = "kya:flock-refused";
export type FlockRefusal = "paused" | "removed" | "email_blocked";

export function refusalKind(error: unknown): FlockRefusal | null {
  const m = String((error as { message?: string } | null)?.message ?? "").match(/\bflock_(paused|removed|email_blocked)\b/);
  return (m?.[1] as FlockRefusal | undefined) ?? null;
}

export function flockRefused<T>(error: T): T {
  const kind = refusalKind(error);
  if (kind && typeof window !== "undefined") window.dispatchEvent(new CustomEvent(FLOCK_REFUSED_EVENT, { detail: kind }));
  return error;
}
