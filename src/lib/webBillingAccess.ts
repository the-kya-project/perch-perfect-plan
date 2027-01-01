/**
 * Who may use website (Stripe) billing, and with which Stripe keys.
 *
 * On for everyone since Jan 1, 2027, after Brittany's own live test. Being on
 * here doesn't open the Flock: joining, prices on Membership and checkout also
 * need flock_enabled(), which is admins only until Brittany opens it. Someone
 * who already has a membership can always manage it on Your account.
 *
 *   BILLING_ENABLED     "true" turns billing on; anything else is off. This is
 *                       the switch that turns website billing off
 *   STRIPE_SECRET_KEY   live in Production, or website billing stays off
 *                       there; test everywhere else (getBillingStripe)
 *
 * WEB_BILLING_ACCOUNT_ID does nothing. It named the one account the live site
 * was limited to during that test, and is read again only if
 * WEB_BILLING_ONE_ACCOUNT goes back to true, a code change Brittany approves.
 *
 * Asked in every way in: each page's server functions, the scheduled jobs and
 * every row Stripe's messages would write.
 */
import { billingEnabled } from "./billing";

/** true limits the live site to the account in WEB_BILLING_ACCOUNT_ID. */
export const WEB_BILLING_ONE_ACCOUNT: boolean = false;

export type WebBillingEnv = { BILLING_ENABLED?: string; VERCEL_ENV?: string; WEB_BILLING_ACCOUNT_ID?: string; STRIPE_SECRET_KEY?: string };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Which Stripe a key belongs to, from its first letters; null when it isn't a
 *  secret, restricted or publishable key. */
export function stripeMode(key: string | null | undefined): "live" | "test" | null {
  const m = /^(?:sk|rk|pk)_(live|test)_/.exec(key ?? "");
  return m ? (m[1] as "live" | "test") : null;
}

/** The page's key (pk_…) and the server's belong to the same Stripe, both live
 *  or both test. Mixed, a card form would take a card the server can't use. */
export function stripeKeysMatch(publishable: string | null | undefined, secret: string | null | undefined): boolean {
  return !!publishable?.startsWith("pk_") && stripeMode(publishable) !== null && stripeMode(publishable) === stripeMode(secret);
}

const limited = (env: WebBillingEnv) => WEB_BILLING_ONE_ACCOUNT && env.VERCEL_ENV === "production";

/** The one account, while there's a limit to one (WEB_BILLING_ONE_ACCOUNT);
 *  otherwise always null. */
export function webBillingAccount(env: WebBillingEnv): string | null {
  const id = env.WEB_BILLING_ACCOUNT_ID?.trim().toLowerCase() ?? "";
  return limited(env) && UUID_RE.test(id) ? id : null;
}

/** Is website billing on in this deployment, for anyone at all? */
export function webBillingEnabled(env: WebBillingEnv): boolean {
  if (!billingEnabled(env.BILLING_ENABLED)) return false;
  if (env.VERCEL_ENV === "production" && stripeMode(env.STRIPE_SECRET_KEY) !== "live") return false;
  return !limited(env) || webBillingAccount(env) !== null;
}

/** Is it on for this person? Everything done for or by one person asks this. */
export function webBillingFor(env: WebBillingEnv, userId: string | null | undefined): boolean {
  if (!webBillingEnabled(env) || !userId) return false;
  return !limited(env) || userId.toLowerCase() === webBillingAccount(env);
}

/** Can anyone join on the website, not just the one test account? For the public
 *  pages, which don't know who's reading. */
export const webBillingForEveryone = (env: WebBillingEnv): boolean => webBillingEnabled(env) && !limited(env);

/** A Stripe Dashboard page, in the same mode as the server's key. For emails to
 *  Brittany; `path` is like "subscriptions/sub_1". */
export function stripeDashboardUrl(path: string, mode: "live" | "test" | null = stripeMode(process.env.STRIPE_SECRET_KEY)): string {
  return `https://dashboard.stripe.com/${mode === "live" ? "" : "test/"}${path}`;
}
