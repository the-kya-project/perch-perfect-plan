// The ways into the Flock from outside it: an invite (/join), a gift (/redeem),
// a founding spot (/founding), or a link straight to the community. Someone
// arriving by one of these must come back to it after signing in or up, even
// when they confirm their email hours later on another device (Brittany, Jan 1,
// 2027).
//
// - The PLACE is a path on our own site. It rides in /auth?redirect=, in
//   localStorage across Google and Apple (returnTo.ts), and in the
//   confirmation email's link (emailPlace), which opens in a browser and never
//   in the app, because these pages are on the website only.
// - The CODE never goes in a query string, which servers log. It arrives after
//   the # of a link, is kept on this device, and on sign-up rides with the
//   account (user metadata) for when the email is confirmed somewhere else. It
//   is forgotten once used.
//
// Small on purpose: sign-in, the front page and the confirmation email's server
// code import it.

export type Arrival = "invite" | "gift" | "founding";
export type CodeKind = "invite" | "gift";

const ARRIVALS: Record<string, Arrival> = { "/join": "invite", "/redeem": "gift", "/founding": "founding" };

/** The path when it's one of the ways in, cleaned: our own site only, and never
 *  a code. Anything else is null. */
export function entrancePath(raw: string | null | undefined): string | null {
  if (!raw || raw.length > 300 || !/^\/[a-z]/i.test(raw)) return null;
  let u: URL;
  try { u = new URL(raw, "https://place.invalid"); } catch { return null; }
  if (u.origin !== "https://place.invalid") return null;
  if (!(u.pathname in ARRIVALS) && !/^\/flock(\/[\w/-]*)?$/.test(u.pathname)) return null;
  for (const k of ["code", "token", "access_token"]) u.searchParams.delete(k);
  return `${u.pathname}${u.search}`;
}

export function arrivalFor(raw: string | null | undefined): Arrival | null {
  const path = entrancePath(raw);
  return path ? ARRIVALS[path.split("?")[0]] ?? null : null;
}

/** Where the link in a sign-up or "reset your password" email goes, with the
 *  place on it when there is one: "/welcome?next=%2Fjoin". */
export function emailPlace(base: "/welcome" | "/reset-password", place: string | null | undefined): string {
  const path = entrancePath(place);
  return path ? `${base}?${new URLSearchParams({ next: path })}` : base;
}

/** The place carried inside an address made by emailPlace, or the address itself. */
export function placeInside(raw: string | null | undefined): string | null {
  const own = entrancePath(raw);
  if (own || !raw?.startsWith("/")) return own;
  const q = raw.indexOf("?");
  return q < 0 ? null : entrancePath(new URLSearchParams(raw.slice(q + 1)).get("next"));
}

// ── Codes ───────────────────────────────────────────────────────────────────

const KEY: Record<CodeKind, string> = { invite: "kya:invite-code", gift: "kya:gift-code" };
/** What the sign-up puts on the account, and what's taken off once it's used. */
export const CODE_META: Record<CodeKind, string> = { invite: "flock_invite", gift: "flock_gift" };
const KEEP_MS = 30 * 24 * 60 * 60 * 1000;

/** Capitals, letters, digits and hyphens; null when it can't be a code. */
export function cleanEntranceCode(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const code = raw.trim().replace(/\s+/g, "").toUpperCase();
  return /^[A-Z0-9-]{4,40}$/.test(code) ? code : null;
}

/** Gift codes all look like KYA-7H3Q-PX2M, so one typed on the invite page is
 *  sent to the gift page. */
export const isGiftShaped = (code: string) => /^KYA-?[A-Z0-9]{4}-?[A-Z0-9]{4}$/.test(code);

/** The code after the # of a link. */
export function codeFromLink(hash: string): string | null {
  let raw = hash.replace(/^#/, "");
  try { raw = decodeURIComponent(raw); } catch { /* as it is */ }
  return cleanEntranceCode(raw);
}

export const inviteLink = (code: string) => `https://app.thekyaproject.com/join#${code}`;

export function keepCode(kind: CodeKind, raw: string): void {
  const code = cleanEntranceCode(raw);
  if (!code) return;
  try { window.localStorage.setItem(KEY[kind], JSON.stringify({ code, at: Date.now() })); } catch { /* storage blocked: they type it again */ }
}
export function keptCode(kind: CodeKind): string | null {
  try {
    const { code, at } = JSON.parse(window.localStorage.getItem(KEY[kind]) ?? "{}") as { code?: string; at?: number };
    return typeof at === "number" && Date.now() - at < KEEP_MS ? cleanEntranceCode(code) : null;
  } catch { return null; }
}
export function dropCode(kind: CodeKind): void {
  try { window.localStorage.removeItem(KEY[kind]); } catch { /* storage blocked */ }
}

/** What a sign-up started from `place` carries with the account. */
export function signupCode(place: string | null | undefined): Record<string, string> {
  const a = arrivalFor(place);
  const code = a === "invite" || a === "gift" ? keptCode(a) : null;
  return code ? { [CODE_META[a as CodeKind]]: code } : {};
}

/** The code on the signed-in account, from a sign-up on another device. */
export function accountCode(kind: CodeKind, user: { user_metadata?: Record<string, unknown> } | null | undefined): string | null {
  return cleanEntranceCode(user?.user_metadata?.[CODE_META[kind]]);
}
