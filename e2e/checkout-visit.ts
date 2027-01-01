// Opening checkout and Your account on a made-up phone or computer, shared by
// checkout.screens.ts and account.screens.ts.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { devices, type Browser, type Page } from "@playwright/test";
import { duoFixture } from "./duo-fixture";
import { mockDuo } from "./duo-mock";
import { MOCK } from "./helpers";

const { defaultBrowserType: _d, ...IPHONE } = devices["iPhone 13"];
const CHROME_IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/140.0.7339.101 Mobile/15E148 Safari/604.1";
const PORT = Number(process.env.MOCK_STRIPE_PORT || 54401);
export const STRIPE = `http://127.0.0.1:${PORT}`;
const STUB = readFileSync(join(import.meta.dirname, "stripe-js-stub.js"), "utf8");
export const CODE = "k".repeat(43);
const SEASON = [{ trial_mode: "rolling", season_trial_months: 6, season_fixed_end: null, season_joins_until: "2099-01-01T00:00:00Z", standard_trial_days: 14, crew_in_season: true }];
export const CLEAR = [{ founding_price_open: false, founding_taken: 0, rescue_redemption_id: null, rescue_months: null, covered_until: null }];
export const USER = duoFixture("http://x", Date.now(), "base").user.id;
const PAST = [{ id: "sub_old", object: "subscription", customer: "cus_e2e", status: "canceled", metadata: {}, trial_end: 1, items: { data: [] } }];

export type Setup = {
  subs?: Record<string, unknown>[]; invoices?: Record<string, unknown>[]; keepsTrial?: boolean; missingPrices?: string[];
  /** Stripe turns down its direct links to a card or a cancellation. */
  noShortcuts?: boolean;
  desktop?: boolean; chrome?: boolean; locale?: string; signedIn?: boolean;
  wallets?: ("apple" | "google")[];
  pick?: { membership: "flock" | "crew"; period: "yearly" | "monthly" };
  rescuePending?: boolean; dutch?: boolean; noPass?: boolean; past?: boolean; rpc?: Record<string, unknown>; entitlements?: Record<string, unknown>[];
  /** Their founding spot, as the public founding page reads it. */
  claim?: Record<string, unknown>;
};
export async function visit(browser: Browser, baseURL: string, path: string, o: Setup = {}): Promise<Page> {
  const pass = o.noPass ? [] : [{ user_id: USER, membership: o.pick?.membership ?? "flock", period: o.pick?.period ?? "monthly" }];
  await fetch(`${MOCK}/__override`, { method: "PUT", body: JSON.stringify({
    rpc: { flock_enabled: true, billing_trial_config: SEASON, billing_trial_context: CLEAR, web_signin_use: pass, web_signin_pass: pass, ...o.rpc },
    tables: { entitlements: o.entitlements ?? [], billing_customers: [{ user_id: USER, stripe_customer_id: "cus_e2e" }], ...(o.rescuePending ? { rescue_redemptions: [{ id: "r1", user_id: USER, status: "pending" }] } : {}), ...(o.dutch ? { profiles: [{ id: USER, locale: "nl" }] } : {}), flock_profiles: [{ user_id: USER, display_name: "Robin", photo_path: null }] },
  }) });
  await fetch(`${STRIPE}/__reset`, { method: "PUT", body: JSON.stringify({ subscriptions: o.subs ?? (o.past ? PAST : []), invoices: o.invoices ?? [], keepsTrial: o.keepsTrial ?? true, missingPrices: o.missingPrices ?? [], noShortcuts: !!o.noShortcuts }) });
  const context = await browser.newContext(o.desktop
    ? { baseURL, viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2, locale: o.locale ?? "en-US" }
    : { ...IPHONE, ...(o.chrome ? { userAgent: CHROME_IPHONE } : {}), baseURL, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: o.locale ?? "en-US" });
  if (o.signedIn) {
    const fx = duoFixture(baseURL, Date.now(), "base");
    if (o.entitlements) (fx.tables as Record<string, unknown[]>).entitlements = o.entitlements;
    if (o.claim) (fx.tables as Record<string, unknown[]>).founding_claims = [{ user_id: USER, ...o.claim }];
    // The switch is off for the browser too, and for someone who isn't an admin.
    if (o.rpc?.flock_enabled === false) Object.assign(fx.rpc, { flock_enabled: false, is_admin: false, flock_my_access: [] });
    await mockDuo(context, fx);
  }
  await context.addInitScript(([port, wallets]) => Object.assign(window, { __stripePort: port, __wallets: wallets }), [PORT, o.wallets ?? []] as const);
  await context.route("https://js.stripe.com/**", (r) => r.fulfill({ contentType: "text/javascript", body: STUB }));
  // Your account opened on its own: this phone already swapped its code.
  if (!o.noPass && path.startsWith("/your-account")) {
    await context.addCookies([{ name: "__Host-kya_checkout", value: "p".repeat(43), url: baseURL.replace("http:", "https:"), secure: true, httpOnly: true, sameSite: "Strict" }]);
  }
  const page = await context.newPage();
  await page.goto(path);
  return page;
}
export const calls = async (path: string) => ((await (await fetch(`${STRIPE}/__state`)).json()).calls as { path: string; method: string; body: any }[]).filter((c) => c.path === path);
export const shot = async (page: Page, name: string, fullPage = true) => {
  if (!process.env.SHOTS) return;
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(250);
  await page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage });
};
