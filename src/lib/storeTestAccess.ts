/**
 * Who may use in-app purchase while it's sandbox only (backlog 1.22).
 *
 * TestFlight copies of the app load the live site, so testing there means the
 * two switches are on in Production. Until going live (STORE_SANDBOX_ONLY),
 * that opens purchases to exactly one account, on an iPhone, and to nobody
 * else, admins included. Decided on the server, in three places: the purchase
 * screen's state, "sync my purchases", and every row the webhook would write.
 *
 *   IAP_TEST_ACCOUNT_ID   the one account's user id (Vercel, Production, server
 *                         only; not a secret). Missing or not an id: nobody.
 *
 * Only a Vercel preview, which runs on the staging database, is left open to
 * its admins as before. Any other deployment, or one that doesn't say what it
 * is, gets the limit.
 */
import { STORE_SANDBOX_ONLY, type StoreSource } from "./storeBilling";

export type StoreAccessEnv = { VERCEL_ENV?: string; IAP_TEST_ACCOUNT_ID?: string };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export function limitedToTestAccount(env: StoreAccessEnv): boolean {
  return STORE_SANDBOX_ONLY && env.VERCEL_ENV !== "preview";
}

export function isStoreTestAccount(env: StoreAccessEnv, userId: string | null | undefined): boolean {
  const id = env.IAP_TEST_ACCOUNT_ID?.trim().toLowerCase() ?? "";
  return UUID_RE.test(id) && userId?.toLowerCase() === id;
}

/** An iPhone. Not "the Kya & Co. app": builds up to 1.4.0 (16) never send the
 *  "KyaApp" label (it was set in the wrong place in capacitor.config.ts), so
 *  asking for it turned the test account away. Safari on an iPhone passes too,
 *  which opens nothing: only the native app draws the purchase screen, and
 *  buying needs its RevenueCat plugin. */
export function isIphone(userAgent: string | null | undefined): boolean {
  return !!userAgent && /\biPhone\b/.test(userAgent) && !/\bAndroid\b/.test(userAgent);
}

/** May this request see the purchase screen, or sync a purchase? */
export function mayUseStoreBilling(env: StoreAccessEnv, who: { userId: string; platform?: string; userAgent: string | null | undefined }): boolean {
  if (!limitedToTestAccount(env)) return true;
  if (who.platform !== undefined && who.platform !== "ios") return false;
  return isStoreTestAccount(env, who.userId) && isIphone(who.userAgent);
}

/** May a membership from this store be written for this account? */
export function mayRecordStorePurchase(env: StoreAccessEnv, userId: string, source: StoreSource): boolean {
  if (!limitedToTestAccount(env)) return true;
  return source === "apple" && isStoreTestAccount(env, userId);
}
