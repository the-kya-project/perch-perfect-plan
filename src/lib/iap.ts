/**
 * Apple and Google in-app purchase through RevenueCat's Capacitor SDK, for
 * Flock membership in the apps (backlog 1.22). Flock code only: imported by
 * the native Membership screen, never by shared code.
 *
 * The apps load app.thekyaproject.com in remote-URL mode, so this web code
 * reaches every installed build at once, including builds without the
 * RevenueCat plugin. Everything checks nativePluginAvailable("Purchases")
 * first, and the plugin is loaded with a dynamic import so the web bundle
 * carries none of it.
 *
 * RevenueCat is configured only after sign-in, with the Supabase user id as
 * its app user id, so every purchase belongs to that account.
 */
import { nativePlatform, nativePluginAvailable } from "./nativeApp";
import { introTrialDays, planForStoreProduct, RC_ENTITLEMENTS, type StorePlan } from "./storeBilling";

export function iapPluginAvailable(): boolean {
  return nativePluginAvailable("Purchases");
}

let configuredFor: string | null = null;

async function sdk() {
  return import("@revenuecat/purchases-capacitor");
}

export async function configureStore(apiKey: string, appUserId: string): Promise<void> {
  if (!iapPluginAvailable()) throw new Error("Purchases plugin not in this build");
  if (configuredFor === appUserId) return;
  const { Purchases } = await sdk();
  const { isConfigured } = await Purchases.isConfigured();
  if (!isConfigured) await Purchases.configure({ apiKey, appUserID: appUserId });
  else await Purchases.logIn({ appUserID: appUserId });
  configuredFor = appUserId;
}

export type StorePackage = {
  plan: StorePlan;
  /** The store's own price text, in the member's currency ("$299.99"). */
  priceString: string;
  price: number;
  currencyCode: string;
  /** The free trial the store will give this person, in days; null when none
   *  (they've used their introductory offer, or none is set). */
  trialDays: number | null;
  /** Whether the store will give it: "free", "none" (used, or not offered), or
   *  "unknown" when Apple couldn't say. */
  trial: "free" | "none" | "unknown";
  /** Opaque: handed back to buyPackage. */
  raw: unknown;
};

/** RevenueCat's INTRO_ELIGIBILITY_STATUS: 0 unknown, 1 ineligible, 2 eligible,
 *  3 no introductory offer. */
const TRIAL_STATUS: Record<number, StorePackage["trial"]> = { 1: "none", 2: "free", 3: "none" };

/** Which of these products Apple would give this person a free trial on. Apple
 *  lists the trial on a product even for someone who has already used it, so
 *  it has to be asked. No clear answer is "unknown", which never promises one. */
async function appleTrialEligible(productIds: string[]): Promise<Map<string, StorePackage["trial"]>> {
  try {
    const { Purchases } = await sdk();
    const answer = await Purchases.checkTrialOrIntroductoryPriceEligibility({ productIdentifiers: productIds });
    return new Map(productIds.map((id) => [id, TRIAL_STATUS[Number(answer[id]?.status)] ?? "unknown"]));
  } catch {
    return new Map();
  }
}

/** The App Store country of this phone's Apple Account ("USA"), or null when
 *  it can't be read: an older build, an error, or no answer in four seconds.
 *  Needs configureStore first. */
export async function readStorefront(): Promise<string | null> {
  try {
    const { Purchases } = await sdk();
    const answer = await Promise.race([
      Purchases.getStorefront(),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 4000)),
    ]);
    return answer?.countryCode || null;
  } catch {
    return null;
  }
}

/** The current offering's packages that are Flock plans, in our order. */
export async function loadStorePackages(): Promise<StorePackage[]> {
  const { Purchases } = await sdk();
  const offerings = await Purchases.getOfferings();
  const pkgs = (offerings.current?.availablePackages ?? []) as unknown as {
    product: { identifier: string; priceString: string; price: number; currencyCode: string; introPrice?: never; defaultOption?: never };
  }[];
  const out: StorePackage[] = [];
  const eligible = nativePlatform() === "ios"
    ? await appleTrialEligible(pkgs.map((p) => p.product.identifier).filter((id) => planForStoreProduct(id)))
    : null;
  for (const p of pkgs) {
    const plan = planForStoreProduct(p.product.identifier);
    if (!plan) continue;
    const days = introTrialDays(p.product);
    const apple = eligible ? eligible.get(p.product.identifier) ?? "unknown" : null;
    // Eligible for an offer that isn't a free trial we can read: don't guess.
    const trial = apple === "free" && !days ? "unknown" : apple ?? (days ? "free" : "none");
    out.push({ plan, priceString: p.product.priceString, price: p.product.price, currencyCode: p.product.currencyCode, trialDays: trial === "free" ? days : null, trial, raw: p });
  }
  const order: StorePlan[] = ["annual", "monthly", "crew_annual", "crew_monthly"];
  return out.sort((a, b) => order.indexOf(a.plan) - order.indexOf(b.plan));
}

export type BuyResult = "purchased" | "cancelled" | "pending" | "failed";

export async function buyPackage(pkg: StorePackage): Promise<BuyResult> {
  const { Purchases } = await sdk();
  try {
    await Purchases.purchasePackage({ aPackage: pkg.raw as never });
    return "purchased";
  } catch (err) {
    const e = err as { userCancelled?: boolean; code?: string | number };
    // RevenueCat's PURCHASES_ERROR_CODE: "1" PURCHASE_CANCELLED_ERROR,
    // "20" PAYMENT_PENDING_ERROR (Ask to Buy, or a deferred payment).
    if (e?.userCancelled || String(e?.code) === "1") return "cancelled";
    if (String(e?.code) === "20") return "pending";
    return "failed";
  }
}

/** Restore purchases: true when this Apple ID / Google account has a Flock membership. */
export async function restoreStorePurchases(): Promise<boolean> {
  const { Purchases } = await sdk();
  const { customerInfo } = await Purchases.restorePurchases();
  const active = (customerInfo as { entitlements?: { active?: Record<string, unknown> } }).entitlements?.active ?? {};
  return !!active[RC_ENTITLEMENTS.flock] || !!active[RC_ENTITLEMENTS.crew];
}

/** Opens the phone's own subscription settings: RevenueCat's management link
 *  for this member when it has one, else the store's subscriptions page. Opened
 *  in a sheet over the app (the App Store or Play Store takes it from there),
 *  never by navigating the app away. Never a link to our web checkout. */
export async function openStoreSubscriptions(): Promise<void> {
  let url: string | null = null;
  try {
    const { Purchases } = await sdk();
    const { customerInfo } = await Purchases.getCustomerInfo();
    url = (customerInfo as { managementURL?: string | null }).managementURL ?? null;
  } catch {
    /* use the store's page */
  }
  url ??= nativePlatform() === "ios" ? "https://apps.apple.com/account/subscriptions" : "https://play.google.com/store/account/subscriptions";
  const { Browser } = await import("@capacitor/browser");
  await Browser.open({ url });
}
