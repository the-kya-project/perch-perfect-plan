/**
 * The one-time code that takes someone from the iPhone app to checkout in
 * their own browser, and the pass it becomes (backlog 1.25 step 3; table
 * public.web_signin_links, 20261228100000).
 *
 * Both are 32 random bytes, and only their SHA-256 is stored. The pass is an
 * httpOnly cookie, so no script on the page can read it, and it's understood
 * only by checkout.functions.ts: it isn't a sign-in to the app. A pass that
 * has ended, or belongs to someone the Flock is off for, finds nobody.
 */
import { createHash, randomBytes } from "node:crypto";
import type { Membership, Period } from "./joinSettings";

const COOKIE = "__Host-kya_checkout";
const HOUR = 60 * 60;
const COOKIE_OPTIONS = { httpOnly: true, secure: true, sameSite: "strict", path: "/" } as const;

const secret = () => randomBytes(32).toString("base64url");
const scramble = (value: string) => createHash("sha256").update(value).digest("hex");

async function rpc<T>(name: string, args: Record<string, unknown>): Promise<T> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await (supabaseAdmin as any).rpc(name, args);
  if (error) throw new Error(`${name} failed: ${error.message}`);
  return data as T;
}

export type PassHolder = { userId: string; membership: Membership; period: Period };
type Row = { user_id: string; membership: Membership; period: Period };
const holder = (rows: Row[] | null): PassHolder | null =>
  rows?.[0] ? { userId: rows[0].user_id, membership: rows[0].membership, period: rows[0].period } : null;

export async function createCode(userId: string, membership: Membership, period: Period): Promise<{ code: string } | { refused: "rate_limited" | "off" }> {
  const code = secret();
  const answer = await rpc<"ok" | "rate_limited" | "off">("web_signin_create", { p_user_id: userId, p_code_hash: scramble(code), p_membership: membership, p_period: period });
  return answer === "ok" ? { code } : { refused: answer };
}

/** Swaps a code for a pass, kept in this browser's cookie. */
export async function openPass(code: string): Promise<PassHolder | null> {
  const pass = secret();
  const who = holder(await rpc<Row[] | null>("web_signin_use", { p_code_hash: scramble(code), p_pass_hash: scramble(pass) }));
  if (who) {
    const { setCookie } = await import("@tanstack/react-start/server");
    setCookie(COOKIE, pass, { ...COOKIE_OPTIONS, maxAge: HOUR });
  }
  return who;
}

/** Sign out: the pass stops working everywhere, then leaves this browser. */
export async function endPass(): Promise<void> {
  const { deleteCookie, getCookie } = await import("@tanstack/react-start/server");
  const pass = getCookie(COOKIE);
  if (!pass) return;
  await rpc<null>("web_signin_end", { p_pass_hash: scramble(pass) });
  deleteCookie(COOKIE, COOKIE_OPTIONS);
}

export async function readPass(): Promise<PassHolder | null> {
  const { getCookie } = await import("@tanstack/react-start/server");
  const pass = getCookie(COOKIE);
  return pass ? holder(await rpc<Row[] | null>("web_signin_pass", { p_pass_hash: scramble(pass) })) : null;
}
