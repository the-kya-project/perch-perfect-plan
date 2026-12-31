/**
 * Flock membership bought in the iPhone and Android apps (backlog 1.22):
 * Apple and Google in-app purchase through RevenueCat, alongside Stripe on
 * the web. Only rules live here, with nothing that talks to RevenueCat or the
 * database, so `npm run test:store-billing` pins them.
 *
 * One membership per person: a store subscription becomes the same kind of
 * `entitlements` row the Stripe webhook writes (source 'apple' or 'google'),
 * so is_flock_member() treats them the same.
 *
 * Switched off: nothing runs unless IAP_ENABLED and BILLING_ENABLED are both
 * exactly "true". Sandbox only, in code: a subscription or webhook event that
 * isn't from the stores' sandbox is refused. Going live is a code change
 * Brittany approves (flip STORE_SANDBOX_ONLY).
 */
import { isCrewPlan, liveSubscription, type EntitlementStatus, type PaidPlan } from "./billing";

/** Going live means changing this to false, a reviewed code change. */
export const STORE_SANDBOX_ONLY = true;

export type StoreSource = "apple" | "google";

/** The plans the apps sell. Founding, gifts and rescue codes stay web-only. */
export const STORE_PLANS = ["annual", "monthly", "crew_annual", "crew_monthly"] as const;
export type StorePlan = (typeof STORE_PLANS)[number];

/**
 * Store product ids, the same in App Store Connect and Google Play Console
 * (on Google they're subscription ids; RevenueCat adds ":<base plan>").
 * One subscription group / set per store.
 */
export const STORE_PRODUCTS: Record<StorePlan, string> = {
  annual: "kya_flock_annual",
  monthly: "kya_flock_monthly",
  crew_annual: "kya_crew_annual",
  crew_monthly: "kya_crew_monthly",
};

/** RevenueCat entitlements: Flock plans grant "flock", Crew grants both. */
export const RC_ENTITLEMENTS = { flock: "flock", crew: "kyas_crew" } as const;

/** The prices aimed at (USD). Google takes any price; Apple only its price
 *  points, so the checklist picks the exact one if listed, else the nearest
 *  .99 below (the payments plan's rule for Apple prices). */
export const STORE_TARGET_PRICES_USD: Record<StorePlan, { target: string; apple: string; google: string }> = {
  annual: { target: "$300/yr", apple: "$300.00, else $299.99", google: "$300.00" },
  monthly: { target: "$30/mo", apple: "$30.00, else $29.99", google: "$30.00" },
  crew_annual: { target: "$439.99/yr", apple: "$439.99", google: "$439.99" },
  crew_monthly: { target: "$45/mo", apple: "$45.00, else $44.99", google: "$45.00" },
};

/** The switch: both must be exactly "true". */
export function storeBillingEnabled(env: { IAP_ENABLED?: string; BILLING_ENABLED?: string }): boolean {
  return env.IAP_ENABLED === "true" && env.BILLING_ENABLED === "true";
}

/** A store product id → our plan, or null. Google ids carry ":<base plan>". */
export function planForStoreProduct(productId: string | null | undefined): StorePlan | null {
  if (!productId) return null;
  const base = productId.split(":")[0];
  for (const plan of STORE_PLANS) if (STORE_PRODUCTS[plan] === base) return plan;
  return null;
}

export function storeSourceFor(store: string | null | undefined): StoreSource | null {
  if (store === "app_store" || store === "APP_STORE" || store === "mac_app_store" || store === "MAC_APP_STORE") return "apple";
  if (store === "play_store" || store === "PLAY_STORE") return "google";
  return null;
}

/** One subscription in RevenueCat's subscriber response (REST v1). */
export type RcSubscription = {
  expires_date: string | null;
  purchase_date?: string | null;
  original_purchase_date?: string | null;
  period_type?: "normal" | "trial" | "intro" | string | null;
  store?: string | null;
  is_sandbox?: boolean | null;
  unsubscribe_detected_at?: string | null;
  billing_issues_detected_at?: string | null;
  grace_period_expires_date?: string | null;
  refunded_at?: string | null;
  auto_resume_date?: string | null;
};
export type RcSubscriber = { subscriptions?: Record<string, RcSubscription> | null };

export type StoreRow = {
  source: StoreSource;
  /** Keyed per account and product: "<user id>:<product>". */
  externalRef: string;
  plan: StorePlan;
  status: EntitlementStatus;
  productId: string;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  willRenew: boolean;
  trialEnd: string | null;
};

const t = (iso: string | null | undefined) => (iso ? new Date(iso).getTime() : NaN);

/**
 * A store subscription → its row, read fresh from RevenueCat each time:
 *   refunded              canceled, access ends when it was refunded
 *   expired, in grace     past_due until the grace period ends (Apple's billing
 *                         grace / Google's grace: the store is retrying)
 *   expired, on hold or paused by the member (Google)  paused (no access)
 *   expired               canceled
 *   running, trial        trialing to the trial's end (a store trial always
 *                         has the store's payment method behind it)
 *   running, billing issue  past_due (the store is retrying)
 *   running               active; auto-renew off → won't renew
 * Store members always have a payment method on file, so they never reach
 * the web's no-card "paused" state, and the card prompts skip them.
 */
export function storeRow(userId: string, productId: string, sub: RcSubscription, now: Date = new Date()):
  { ok: true; row: StoreRow } | { ok: false; why: string } {
  const plan = planForStoreProduct(productId);
  if (!plan) return { ok: false, why: `product ${productId} isn't a Flock plan` };
  const source = storeSourceFor(sub.store);
  if (!source) return { ok: false, why: `store ${sub.store ?? "unknown"} isn't Apple or Google` };
  if (STORE_SANDBOX_ONLY && sub.is_sandbox !== true) return { ok: false, why: "not a sandbox purchase (store billing is sandbox only)" };

  const n = now.getTime();
  const expires = t(sub.expires_date);
  const grace = t(sub.grace_period_expires_date);
  let status: EntitlementStatus;
  let end: string | null = sub.expires_date ?? null;
  if (sub.refunded_at) {
    status = "canceled";
    end = sub.refunded_at;
  } else if (!(expires > n)) {
    if (grace > n) { status = "past_due"; end = sub.grace_period_expires_date!; }
    else if (sub.auto_resume_date || (sub.billing_issues_detected_at && !sub.unsubscribe_detected_at)) status = "paused";
    else status = "canceled";
  } else if (sub.billing_issues_detected_at) {
    status = "past_due";
    end = grace > n ? sub.grace_period_expires_date! : sub.expires_date;
  } else {
    status = sub.period_type === "trial" ? "trialing" : "active";
  }
  const cancelAtPeriodEnd = !!sub.unsubscribe_detected_at;
  const willRenew = (status === "active" || status === "trialing" || status === "past_due") && !cancelAtPeriodEnd;
  return {
    ok: true,
    row: {
      source,
      externalRef: `${userId}:${productId.split(":")[0]}`,
      plan,
      status,
      productId: productId.split(":")[0],
      currentPeriodEnd: end,
      cancelAtPeriodEnd,
      willRenew,
      trialEnd: sub.period_type === "trial" ? sub.expires_date : null,
    },
  };
}

/** Every Flock subscription on a subscriber, as rows (the rest ignored with a reason). */
export function storeRowsFromSubscriber(userId: string, subscriber: RcSubscriber, now: Date = new Date()) {
  const rows: StoreRow[] = [];
  const ignored: string[] = [];
  for (const [productId, sub] of Object.entries(subscriber.subscriptions ?? {})) {
    const r = storeRow(userId, productId, sub, now);
    if (r.ok) rows.push(r.row); else ignored.push(r.why);
  }
  return { rows, ignored };
}

export type MembershipRow = { source: string; status: string; current_period_end: string | null };

/** Where a person's live membership is paid: the web (Stripe), Apple, Google,
 *  or nowhere. "Live" is the same as for Stripe: anything but ended. */
export function membershipChannel(rows: MembershipRow[], now: Date = new Date()): "stripe" | StoreSource | null {
  const paid = rows.filter((r) => r.source === "stripe" || r.source === "apple" || r.source === "google");
  const live = liveSubscription(paid, now);
  return (live?.source as "stripe" | StoreSource | undefined) ?? null;
}

/** The stores still billing this person, for the delete-account note: we can't
 *  cancel an Apple or Google membership for them. Each store at most once. */
export function storesStillBilling(rows: MembershipRow[], now: Date = new Date()): StoreSource[] {
  return (["apple", "google"] as const).filter((s) => liveSubscription(rows.filter((r) => r.source === s), now) !== null);
}

/** Why the apps don't offer this account a membership to buy: it already has
 *  one coming, or we couldn't find out. */
export type PurchaseHold =
  | { kind: "unchecked" }
  | { kind: "founder" }
  | { kind: "gift_running"; until: string }
  | { kind: "rescue" }
  /** A rescue code is being checked: they wait, so none of its free months are lost. */
  | { kind: "rescue_pending" }
  /** startsAt is null until opening day is set. */
  | { kind: "gift_coming"; startsAt: string | null };

type Lookup<T> = { data: T | null; error: unknown };
export type GiftRow = { plan: string; status: string; starts_at: string | null; current_period_end: string | null };
export type PurchaseContext = { founding_price_open?: boolean | null; founding_taken?: number | null; rescue_redemption_id?: string | null };

/**
 * Whether to hold back the purchase screen, from billing_trial_context() and
 * the account's gift rows. Any failed or empty lookup holds it: we never show
 * prices to someone we couldn't check. In order: a founder whose price is
 * open, a gift that's running (to the end of the last one, since gifts queue),
 * an approved rescue adoption not started yet, one still being checked, a gift
 * still to come.
 */
export function purchaseHold(input: {
  rowsFailed: boolean;
  context: Lookup<PurchaseContext | PurchaseContext[]>;
  gifts: Lookup<GiftRow[]>;
  /** Their rescue codes waiting for review. */
  rescues: Lookup<unknown[]>;
}, now: Date = new Date()): PurchaseHold | null {
  const x = Array.isArray(input.context.data) ? input.context.data[0] : input.context.data;
  if (input.rowsFailed || input.context.error || input.gifts.error || !input.gifts.data || input.rescues.error || !input.rescues.data || typeof x?.founding_price_open !== "boolean") {
    return { kind: "unchecked" };
  }
  if (x.founding_price_open && Number(x.founding_taken ?? 0) < 50) return { kind: "founder" };

  const n = now.getTime();
  const gifts = input.gifts.data.filter((g) => g.plan !== "app_premium" && g.status === "active" && !(t(g.current_period_end) <= n));
  const running = gifts.some((g) => t(g.starts_at) <= n);
  const lastEnd = gifts.map((g) => g.current_period_end).filter((d): d is string => !!d).sort((a, b) => t(b) - t(a))[0];
  if (running && lastEnd) return { kind: "gift_running", until: lastEnd };
  if (x.rescue_redemption_id) return { kind: "rescue" };
  if (input.rescues.data.length > 0) return { kind: "rescue_pending" };
  if (gifts.length > 0) {
    const first = gifts.map((g) => g.starts_at).filter((d): d is string => !!d).sort((a, b) => t(a) - t(b))[0];
    return { kind: "gift_coming", startsAt: first ?? null };
  }
  return null;
}

/** What the app's Membership screen offers (never a link to web checkout). */
export type AppMembershipScreen =
  | { kind: "off" }
  | { kind: "update_app" }
  | { kind: "held"; hold: PurchaseHold }
  | { kind: "web_member" }
  | { kind: "store_member"; source: StoreSource; mismatched: boolean }
  | { kind: "buy" };

/**
 * One membership per person:
 *   - store billing off → the ordinary Membership page;
 *   - already paying on the web → "manage on the web" (plain text, no link);
 *   - already paying through Apple or Google → "manage in your phone's
 *     subscription settings" (mismatched when it was the other store);
 *   - a founder, gift holder or approved rescue adopter, or a failed check
 *     (purchaseHold) → a message, with no plans and nothing to buy;
 *   - an app build without the RevenueCat plugin → "update the app";
 *   - otherwise → the purchase screen.
 */
export function appMembershipScreen(input: {
  enabled: boolean;
  pluginAvailable: boolean;
  platform: string;
  channel: "stripe" | StoreSource | null;
  hold: PurchaseHold | null;
}): AppMembershipScreen {
  if (!input.enabled) return { kind: "off" };
  if (input.channel === "stripe") return { kind: "web_member" };
  if (input.channel === "apple" || input.channel === "google") {
    const here: StoreSource = input.platform === "android" ? "google" : "apple";
    return { kind: "store_member", source: input.channel, mismatched: input.channel !== here };
  }
  if (input.hold) return { kind: "held", hold: input.hold };
  if (!input.pluginAvailable) return { kind: "update_app" };
  return { kind: "buy" };
}

/** The web side of the same rule: a store member never starts a Stripe membership. */
export function webBlockedByStore(channel: "stripe" | StoreSource | null): StoreSource | null {
  return channel === "apple" || channel === "google" ? channel : null;
}

/** RevenueCat's webhook body (the parts we read). */
export type RcWebhookEvent = {
  id: string;
  type: string;
  app_user_id?: string | null;
  original_app_user_id?: string | null;
  aliases?: string[] | null;
  product_id?: string | null;
  environment?: "SANDBOX" | "PRODUCTION" | string | null;
  store?: string | null;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Which of our accounts an event is about: app_user_id is the Supabase user
 *  id (RevenueCat is configured only after sign-in). Anonymous ids ignored. */
export function accountForEvent(e: RcWebhookEvent): string | null {
  for (const id of [e.app_user_id, e.original_app_user_id, ...(e.aliases ?? [])]) {
    if (id && UUID.test(id)) return id.toLowerCase();
  }
  return null;
}

/** Events that change a membership; everything else is acknowledged. */
export const RC_MEMBERSHIP_EVENTS = new Set([
  "INITIAL_PURCHASE", "RENEWAL", "CANCELLATION", "UNCANCELLATION", "EXPIRATION",
  "BILLING_ISSUE", "PRODUCT_CHANGE", "SUBSCRIPTION_PAUSED", "SUBSCRIPTION_EXTENDED",
  "TRANSFER", "REFUND_REVERSED", "TEMPORARY_ENTITLEMENT_GRANT",
]);

export function storeGivingRate(plan: StorePlan): number {
  return isCrewPlan(plan) ? 0.25 : 0.2;
}

/** The trial the store will give, from the product's introductory offer, for
 *  the purchase screen. Stores count trials from the purchase day only, so
 *  app members always get a rolling trial (never the web's fixed date). */
export function introTrialDays(product: {
  introPrice?: { price?: number; periodUnit?: string; periodNumberOfUnits?: number } | null;
  defaultOption?: { freePhase?: { billingPeriod?: { unit?: string; value?: number } } | null } | null;
}): number | null {
  const ip = product.introPrice;
  if (ip && (ip.price ?? 1) === 0 && ip.periodNumberOfUnits) return unitDays(ip.periodUnit) * ip.periodNumberOfUnits;
  const fp = product.defaultOption?.freePhase?.billingPeriod;
  if (fp?.value) return unitDays(fp.unit) * fp.value;
  return null;
}
function unitDays(unit: string | undefined): number {
  switch ((unit ?? "").toUpperCase()) {
    case "DAY": return 1;
    case "WEEK": return 7;
    case "MONTH": return 30;
    case "YEAR": return 365;
    default: return 0;
  }
}

export type { PaidPlan };
