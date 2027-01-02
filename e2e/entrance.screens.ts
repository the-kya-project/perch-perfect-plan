// The first-time flow (Brittany, Jan 1, 2027) on a made-up phone and computer,
// with stand-ins for Stripe and Supabase and made-up codes:
//   - the front page's one line, only while someone could join;
//   - the invite page, the account screen, and never losing their place or
//     showing a code to a server or to analytics;
//   - a full, ended or wrong code; the Flock closed to them;
//   - gifts and founding spots; "I'm 18 or older"; the one welcome screen;
//   - no bird needed; the Feed's and Home's cards, closed for good.
// Set SHOTS=<folder> to save pictures.
import { test, expect, devices, type Browser, type Page } from "@playwright/test";
import { calls, CLEAR, shot, STRIPE, USER } from "./checkout-visit";
import { duoFixture } from "./duo-fixture";
import { mockDuo } from "./duo-mock";
import { MOCK } from "./helpers";

const { defaultBrowserType: _d, ...IPHONE } = devices["iPhone 13"];
const web = (baseURL: string) => { const u = new URL(baseURL); u.port = String(Number(u.port) + 1); return u.origin; };
const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
const SEASON = [{ trial_mode: "rolling", season_trial_months: 6, season_fixed_end: null, season_joins_until: "2099-01-01T00:00:00Z", standard_trial_days: 14, crew_in_season: true }];
const OPEN = { ui_enabled: true, members_open: true, flock_opens_at: "2026-01-01T00:00:00Z" };
const SAVED = { use_id: "00000000-0000-4000-8000-0000000b0b01", months: 12, problem: null };
const TRIAL = { id: "e1", user_id: USER, plan: "monthly", source: "stripe", external_ref: "sub_1", status: "trialing", starts_at: "2026-01-10T17:00:00Z", current_period_end: "2099-01-10T17:00:00Z", trial_end: "2099-01-10T17:00:00Z", will_renew: true, has_payment_method: false };

const WAITING_GIFT = { id: "g1", user_id: USER, plan: "annual", source: "gift", status: "active", starts_at: null, current_period_end: null, will_renew: null, gift_purchases: { plan: "flock_half_year", redeemed_at: "2026-02-01T00:00:00Z" } };

type Opts = {
  desktop?: boolean; signedIn?: boolean; closed?: boolean; member?: boolean; agreed?: boolean; locale?: string; native?: boolean;
  birds?: boolean; setupDone?: boolean; meta?: Record<string, unknown>; rpc?: Record<string, unknown>; server?: Record<string, unknown>;
  entitlements?: Record<string, unknown>[]; customer?: boolean; closedCards?: string[];
};
async function go(browser: Browser, baseURL: string, path: string, o: Opts = {}) {
  await fetch(`${STRIPE}/__reset`, { method: "PUT", body: JSON.stringify({ subscriptions: [], invoices: [] }) });
  await fetch(`${MOCK}/__override`, { method: "PUT", body: JSON.stringify({
    rpc: { flock_enabled: !o.closed, billing_trial_config: SEASON, billing_trial_context: CLEAR, billing_beta_hold: true, ...o.server },
    tables: { flock_settings: [o.closed ? { ...OPEN, members_open: false } : OPEN], entitlements: o.entitlements ?? [], billing_customers: o.customer ? [{ user_id: USER, stripe_customer_id: "cus_e2e" }] : [], flock_profiles: [] },
  }) });
  const context = await browser.newContext(o.desktop
    ? { baseURL, viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2, locale: o.locale ?? "en-US" }
    : { ...IPHONE, baseURL, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: o.locale ?? "en-US" });
  const fx = duoFixture(baseURL, Date.now(), "base");
  const state = { saved: [] as any[], shown: [] as any[], closed: [...(o.closedCards ?? [])], rpcs: [] as { fn: string; args: any }[], signups: [] as any[], sent: [] as string[], userUpdates: [] as any[], agreed: !!o.agreed };
  Object.assign(fx.user as any, { user_metadata: { ...(fx.user as any).user_metadata, ...o.meta } });
  Object.assign(fx.rpc, {
    flock_enabled: !o.closed, is_admin: false, flock_open_in_apps: false, flock_my_standing: { state: "ok" }, flock_name_needed: false,
    flock_my_setup: [{ suggested_region: "texas", founding_spot: null, setup_completed_at: o.setupDone ? "2026-01-01T00:00:00Z" : null }],
    flock_rescue_status: [], ...o.rpc,
  });
  if (o.birds === false) fx.tables.birds = [];
  fx.tables.entitlements = o.entitlements ?? [];
  fx.tables.flock_profiles = o.member ? [{ user_id: USER, display_name: "Robin", region_slug: "texas", bio: null, photo_path: null, setup_completed_at: o.setupDone ? "2026-01-01T00:00:00Z" : null }] : [];
  fx.tables.regions = [{ slug: "texas", name: "Texas", states: ["TX"], sort_order: 1 }];
  await mockDuo(context, fx, !!o.signedIn);
  const json = (body: unknown, status = 200) => ({ status, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
  const made = async () => (await calls("/v1/subscriptions")).some((c) => c.method === "POST");
  await context.route(`${MOCK}/rest/v1/rpc/**`, async (r) => {
    const fn = new URL(r.request().url()).pathname.split("/").pop()!;
    if (r.request().method() !== "POST") return r.fallback();
    state.rpcs.push({ fn, args: r.request().postDataJSON() });
    if (fn === "flock_my_access") {
      const has = !!o.member || await made();
      return r.fulfill(json([{ member_now: state.agreed && has, has_membership: has, agreed: state.agreed, is_admin: false, guidelines_version: "2026-12", opens_at: null, season_ends_at: null }]));
    }
    if (fn === "flock_my_setup") return r.fulfill(json([{ suggested_region: "texas", founding_spot: null, setup_completed_at: o.setupDone || state.saved.length ? "2026-01-01T00:00:00Z" : null }]));
    if (fn === "flock_agree") { state.agreed = true; return r.fulfill(json("2026-12")); }
    if (fn === "flock_join") return r.fulfill(json([{ result: o.member ? "member" : "trial_needed" }]));
    return r.fallback();
  });
  await context.route(`${MOCK}/rest/v1/closed_cards**`, (r) => {
    if (r.request().method() === "GET") return r.fulfill(json(state.closed.map((card) => ({ card }))));
    if (r.request().method() === "POST") { state.closed.push(r.request().postDataJSON().card); return r.fulfill(json([], 201)); }
    return r.fallback();
  });
  for (const [table, list] of [["flock_profiles", state.saved], ["flock_shown_birds", state.shown]] as const) {
    await context.route(`${MOCK}/rest/v1/${table}**`, (r) => {
      if (r.request().method() === "POST") list.push(r.request().postDataJSON());
      return r.fallback();
    });
  }
  await context.route(`${MOCK}/auth/v1/signup**`, (r) => {
    if (r.request().method() !== "POST") return r.fallback();
    state.signups.push({ ...r.request().postDataJSON(), redirect: new URL(r.request().url()).searchParams.get("redirect_to") });
    return r.fulfill(json({ id: USER, aud: "authenticated", role: "authenticated", email: "robin@example.com", identities: [{ id: USER }], user_metadata: {}, app_metadata: {}, created_at: new Date().toISOString() }));
  });
  await context.route(`${MOCK}/auth/v1/user**`, (r) => {
    if (r.request().method() === "PUT") state.userUpdates.push(r.request().postDataJSON());
    return r.fallback();
  });
  if (o.native) await context.addInitScript(() => { (window as any).androidBridge = { postMessage() {} }; });
  const page = await context.newPage();
  // Everything that leaves the page, to show that no code is in an address.
  page.on("request", (r) => state.sent.push(r.url()));
  await page.goto(path);
  return { page, context, state };
}
const noCode = (state: { sent: string[] }, code: string) => expect(state.sent.filter((u) => u.includes(code)), "the code is in no address a server sees").toEqual([]);

for (const desktop of [false, true]) {
  const size = desktop ? "computer" : "phone";
  test(`${size}: the front page's line, the invite page, and the account screen`, async ({ browser, baseURL }) => {
    const front = await go(browser, web(baseURL!), "/", { desktop });
    await expect(front.page.getByTestId("landing-flock")).toHaveText("Have a Flock invite or gift? Start here");
    await shot(front.page, `f1-${size}-front-page`, false);
    await front.page.getByRole("link", { name: "Start here" }).click();
    await expect(front.page).toHaveURL(/\/join$/);
    await expect(front.page.locator("#invite-code")).toBeVisible();
    await shot(front.page, `f2-${size}-invite-type-a-code`);
    await front.page.getByRole("button", { name: "Accept your invite" }).click();
    await expect(front.page.getByTestId("entrance-error")).toHaveText("Enter the code from your invite.");

    const { page, state } = await go(browser, web(baseURL!), "/join#madeup1", { desktop });
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("You're invited to the Flock");
    await expect(page).toHaveURL(/\/join$/);
    await expect(page.locator("#invite-code"), "the link's code isn't asked for").toHaveCount(0);
    await shot(page, `f3-${size}-invite-link`);
    await page.getByRole("button", { name: "Accept your invite" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Create your free Kya & Co. account");
    await expect(page.getByTestId("arrival-note")).toHaveText("Your invite is saved. Your free year is waiting for you.");
    await shot(page, `f4-${size}-account`);
    // To sign-in and back, with the invite kept.
    await page.getByRole("link", { name: "Sign in", exact: true }).click();
    await expect(page.getByTestId("arrival-note")).toBeVisible();
    await expect(page).toHaveURL(/redirect=%2Fjoin%3Fgo%3D1/);
    await shot(page, `f5-${size}-sign-in`);
    await page.getByRole("link", { name: "Create an account" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Create your free Kya & Co. account");
    noCode(state, "MADEUP1");
    noCode(state, "madeup1");
  });
}

test("signing up by email: the confirmation link carries the place, and the account carries the code", async ({ browser, baseURL }) => {
  const { page, state } = await go(browser, web(baseURL!), "/join#MADEUP1");
  await page.getByRole("button", { name: "Accept your invite" }).click();
  await expect(page.getByTestId("arrival-note")).toBeVisible();
  const boxes = page.locator("form input:not([type=checkbox])");
  for (const box of await boxes.all()) {
    const type = await box.getAttribute("type");
    await box.fill(type === "email" ? "robin@example.com" : type === "password" ? "a-long-password-1" : "Robin");
  }
  for (const c of await page.locator("form input[type=checkbox]").all()) await c.check();
  await page.locator("form button[type=submit]").click();
  await expect(page).toHaveURL(/\/confirm-email\?next=%2Fjoin%3Fgo%3D1$/);
  expect(state.signups).toHaveLength(1);
  expect(new URL(state.signups[0].redirect).pathname + new URL(state.signups[0].redirect).search).toBe("/welcome?next=%2Fjoin%3Fgo%3D1");
  expect(state.signups[0].data.flock_invite).toBe("MADEUP1");
  noCode(state, "MADEUP1");
});

test("confirmed on another device: the code on the account is used, then forgotten, and they go on to join", async ({ browser, baseURL }) => {
  const { page, state } = await go(browser, web(baseURL!), "/welcome?next=%2Fjoin%3Fgo%3D1", {
    signedIn: true, meta: { flock_invite: "MADEUP1" }, server: { flock_beta_save: [{ ok: true, state: "saved", reason: null, months: 12 }] },
  });
  await expect(page).toHaveURL(/\/flock\/join\?source=website$/);
  await expect(page.getByTestId("join-adult")).toBeVisible();
  expect(state.userUpdates.map((u) => u.data)).toContainEqual({ flock_invite: null });
  noCode(state, "MADEUP1");
});

test("only our own pages: anywhere else in ?next= is dropped", async ({ browser, baseURL }) => {
  for (const next of ["https://example.com/join", "//example.com/join", "/\\example.com", "/dashboard?x=1"]) {
    const { page, context } = await go(browser, web(baseURL!), `/confirm-email?next=${encodeURIComponent(next)}`);
    // With no email waiting, this page sends them to sign up: with no place to return to.
    await expect(page).toHaveURL(/\/auth\?mode=signup$/);
    await context.close();
    const signedIn = await go(browser, web(baseURL!), `/welcome?next=${encodeURIComponent(next)}`, { signedIn: true });
    await expect(signedIn.page).toHaveURL(/^http:\/\/127\.0\.0\.1:\d+\/(dashboard|welcome)/);
    await signedIn.context.close();
  }
});

test("a full, an ended and a wrong code, already signed in", async ({ browser, baseURL }) => {
  for (const [reason, says] of [["full", "Every spot for this invite has been taken."], ["ended", "This invite has ended."], ["invalid", "We couldn't find that code. Check the spelling and try again."]] as const) {
    const { page, context } = await go(browser, web(baseURL!), "/join#MADEUP1", { signedIn: true, server: { flock_beta_save: [{ ok: false, state: null, reason, months: null }] } });
    await expect(page.getByText("Next, you'll sign in"), "signed in already").toHaveCount(0);
    await page.getByRole("button", { name: "Accept your invite" }).click();
    await expect(page.getByTestId("entrance-result")).toHaveText(`${says} You can still join with 6 months free. You don't need a card.`);
    await shot(page, `f6-phone-${reason}`, false);
    await page.getByRole("button", { name: "Join the Flock" }).click();
    await expect(page).toHaveURL(/\/flock\/join/);
    await context.close();
  }
});

test("closed to them: no line on the front page or card on Home, and the invite page says to keep it", async ({ browser, baseURL }) => {
  const front = await go(browser, web(baseURL!), "/", { closed: true });
  await expect(front.page.getByRole("heading", { level: 1 })).toBeVisible();
  await front.page.waitForTimeout(800);
  await expect(front.page.getByTestId("landing-flock")).toHaveCount(0);
  const { page } = await go(browser, web(baseURL!), "/join#MADEUP1", { closed: true });
  await expect(page.getByTestId("entrance-closed")).toBeVisible();
  await expect(page.getByText("first year is free")).toHaveCount(0);
  await shot(page, "f7-phone-closed", false);
  const home = await go(browser, web(baseURL!), "/dashboard", { closed: true, signedIn: true });
  await expect(home.page.getByText("Echo").first()).toBeVisible();
  await home.page.waitForTimeout(800);
  await expect(home.page.getByTestId("home-flock-card")).toHaveCount(0);
  expect(home.state.rpcs.map((r) => r.fn).filter((f) => f.startsWith("flock_") && f !== "flock_enabled"), "nothing new is asked").toEqual([]);
});

test("the live site with billing limited to one account: no line for visitors", async ({ browser, baseURL }) => {
  const u = new URL(baseURL!); u.port = String(Number(u.port) + 2);
  const { page } = await go(browser, u.origin, "/join#MADEUP1");
  await expect(page.getByTestId("entrance-closed").or(page.getByTestId("invite-page"))).toBeVisible();
});

test("a gift: accept, sign up, and back; then what's next, open or closed", async ({ browser, baseURL }) => {
  const out = await go(browser, web(baseURL!), "/redeem#KYA-TEST-CODE");
  await expect(out.page).toHaveURL(/\/redeem$/);
  await expect(out.page.locator("#redeem-code")).toHaveValue("KYA-TEST-CODE");
  await expect(out.page.getByRole("heading", { level: 1 })).toHaveText("Someone sent you a gift");
  await expect(out.page.getByText("It's a membership to the Flock, our community for people who love parrots.")).toBeVisible();
  await shot(out.page, "g1-phone-gift-link");
  await out.page.getByRole("button", { name: "Accept your gift" }).click();
  await expect(out.page.getByTestId("arrival-note")).toHaveText("Your gift is saved. Your membership is waiting for you.");
  await expect(out.page).toHaveURL(/redirect=%2Fredeem%3Fgo%3D1/);
  await shot(out.page, "g2-phone-gift-account");
  noCode(out.state, "KYA-TEST-CODE");

  const gift = { redeem_gift: [{ ok: true, reason: null, plan: "flock_half_year" }] };
  const entitlements = [WAITING_GIFT];
  const open = await go(browser, web(baseURL!), "/redeem?go=1", { signedIn: true, meta: { flock_gift: "KYA-TEST-CODE" }, rpc: gift, entitlements });
  await expect(open.page.getByTestId("redeem-next")).toHaveText("Next, join the Flock. You'll read our guidelines and choose your chapter.");
  expect(open.state.rpcs.filter((r) => r.fn === "redeem_gift"), "redeemed once").toHaveLength(1);
  await expect(open.page.getByTestId("redeem-when")).toHaveText("When you join the Flock, you'll get your full free trial first, then your full gift.");
  await expect(open.page.getByTestId("redeem-nothing")).toHaveText("There's nothing to buy and no card to add.");
  await shot(open.page, "g3-phone-gift-open");
  await open.page.getByRole("button", { name: "Join the Flock" }).click();
  await expect(open.page).toHaveURL(/\/flock\/join\?source=gift/);

  const closed = await go(browser, web(baseURL!), "/redeem#KYA-TEST-CODE", { signedIn: true, closed: true, rpc: gift, entitlements });
  await closed.page.getByRole("button", { name: "Accept your gift" }).click();
  await expect(closed.page.getByTestId("redeem-next")).toContainText("The Flock isn't open yet.");
  await shot(closed.page, "g4-phone-gift-closed");

  // An older email's link, and a gift code typed on the invite page.
  const old = await go(browser, web(baseURL!), "/redeem?code=KYA-TEST-CODE");
  await expect(old.page).toHaveURL(/\/redeem$/);
  await expect(old.page.locator("#redeem-code")).toHaveValue("KYA-TEST-CODE");
  const typed = await go(browser, web(baseURL!), "/join");
  await typed.page.locator("#invite-code").fill("kya-test-code");
  await typed.page.getByRole("button", { name: "Accept your invite" }).click();
  await expect(typed.page).toHaveURL(/\/redeem$/);
  await expect(typed.page.locator("#redeem-code")).toHaveValue("KYA-TEST-CODE");
});

test("a founding spot: the account screen brings them back to claim it", async ({ browser, baseURL }) => {
  const { page } = await go(browser, web(baseURL!), `/auth?mode=signup&redirect=${encodeURIComponent("/founding?src=email&claim=1")}`);
  await expect(page.getByTestId("arrival-note")).toHaveText("Next, we'll bring you right back to claim your founding spot.");
  await shot(page, "h1-phone-founding-account");
});

test("no invite: the account screen is the one we have", async ({ browser, baseURL }) => {
  const { page } = await go(browser, web(baseURL!), "/auth?mode=signup");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Create your account");
  await expect(page.getByTestId("arrival-note")).toHaveCount(0);
});

test("continuing without 'I'm 18 or older': our message, and nothing saved or sent", async ({ browser, baseURL }) => {
  const { page, state } = await go(browser, web(baseURL!), "/flock/join", { signedIn: true });
  await page.getByRole("button", { name: "Choose" }).click();
  await page.getByRole("dialog").getByText("Texas").click();
  const before = state.sent.length;
  await page.getByTestId("join-submit").click();
  await expect(page.getByTestId("join-not-adult")).toContainText("The Flock is for adults right now, but we're working on a way for teens to join.");
  await shot(page, "j1-phone-under-18");
  await page.waitForTimeout(400);
  expect(state.sent.slice(before), "no request at all").toEqual([]);
  expect(state.rpcs.some((r) => r.fn === "flock_agree" || r.fn === "flock_join")).toBe(false);
  await page.getByTestId("join-adult").check();
  await expect(page.getByTestId("join-not-adult")).toHaveCount(0);
  await page.getByTestId("join-adult").uncheck();
  await page.getByTestId("join-submit").click();
  await page.getByRole("button", { name: "Go to Kya & Co." }).click();
  await expect(page).toHaveURL(/\/dashboard/);
});

for (const desktop of [false, true]) {
  const size = desktop ? "computer" : "phone";
  test(`${size}: one welcome screen, with birds and without`, async ({ browser, baseURL }) => {
    const has = await go(browser, web(baseURL!), "/flock", { desktop, signedIn: true, member: true, agreed: true, entitlements: [TRIAL] });
    await expect(has.page).toHaveURL(/\/flock\/welcome$/);
    await expect(has.page.getByRole("heading", { level: 1 })).toContainText("Welcome to the Flock, ");
    await expect(has.page.getByTestId("welcome-line")).toHaveText("Your membership is free until January 10, 2099. There's nothing to pay, and we'll email you before then.");
    await expect(has.page.locator("[data-bird-chip]").first()).toBeVisible();
    await expect(has.page.getByTestId("welcome-no-bird")).toHaveCount(0);
    await expect(has.page.getByTestId("setup-region"), "the chapter was chosen already").toHaveCount(0);
    await shot(has.page, `w1-${size}-welcome-birds`);
    await has.page.getByRole("button", { name: "Go to the community" }).click();
    await expect.poll(() => has.state.saved.length).toBe(1);
    expect(has.state.saved[0]).toMatchObject({ region_slug: "texas" });
    expect(typeof has.state.saved[0].setup_completed_at).toBe("string");

    const none = await go(browser, web(baseURL!), "/flock/setup", { desktop, signedIn: true, member: true, agreed: true, birds: false, entitlements: [TRIAL] });
    await expect(none.page, "the old setup address").toHaveURL(/\/flock\/welcome$/);
    await expect(none.page.getByTestId("welcome-no-bird")).toBeVisible();
    await expect(none.page.getByText("Which birds should members meet?")).toHaveCount(0);
    await expect(none.page.getByText("You can add a bird any time.")).toBeVisible();
    await shot(none.page, `w2-${size}-welcome-no-bird`);
    await none.page.getByRole("button", { name: "Add my bird" }).click();
    await expect(none.page).toHaveURL(/\/birds\/new/);
    expect(none.state.saved, "welcome is done either way").toHaveLength(1);
  });
}

test("a gift member's welcome says it's a gift", async ({ browser, baseURL }) => {
  const { page } = await go(browser, web(baseURL!), "/flock/welcome", { signedIn: true, member: true, agreed: true, server: { billing_trial_context: [{ ...CLEAR[0], covered_until: "2099-07-10T17:00:00Z" }] } });
  await expect(page.getByTestId("welcome-line")).toHaveText("Your membership is a gift, and it runs until July 10, 2099. There's nothing to pay.");
  await shot(page, "w3-phone-welcome-gift");
});

for (const desktop of [false, true]) {
  test(`${desktop ? "computer" : "phone"}: joining with a gift, the whole trial and then the whole gift, both dates shown first`, async ({ browser, baseURL }) => {
    const size = desktop ? "computer" : "phone";
    const inMonths = (n: number) => { const d = new Date(); d.setUTCMonth(d.getUTCMonth() + n); return d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "America/New_York" }); };
    const { page } = await go(browser, web(baseURL!), "/flock/join", { desktop, signedIn: true, agreed: true, customer: true, entitlements: [WAITING_GIFT] });
    const box = page.getByTestId("billing-gift");
    await expect(page.getByRole("heading", { name: "Your free trial first, then your gift" })).toBeVisible();
    await expect(box.getByTestId("join-confirm-line")).toContainText(`Your free trial runs until ${inMonths(6)}, and nothing is due today. Your gift starts that day and runs until ${inMonths(12)}. To stay after that, it's $30 a month`);
    await expect(page.getByTestId("join-cards"), "nothing to choose").toHaveCount(0);
    expect((await calls("/v1/subscriptions")).filter((c) => c.method === "POST"), "nothing has started").toHaveLength(0);
    await shot(page, `w4-${size}-join-with-gift`);
    await box.getByRole("button").last().click();
    await expect(page).toHaveURL(/\/flock(\/welcome)?$/);
    const made = (await calls("/v1/subscriptions")).filter((c) => c.method === "POST");
    expect(made).toHaveLength(1);
    expect(made[0].body.trial_settings.end_behavior.missing_payment_method).toBe("pause");
  });
}

test("the welcome after joining with a gift: the trial's date and the gift's", async ({ browser, baseURL }) => {
  const trial = { ...TRIAL, trial_end: "2099-07-10T17:00:00Z", current_period_end: "2099-07-10T17:00:00Z" };
  const gift = { ...WAITING_GIFT, starts_at: "2099-01-10T17:00:00Z", current_period_end: "2099-07-10T17:00:00Z" };
  const { page } = await go(browser, web(baseURL!), "/flock/welcome", { signedIn: true, member: true, agreed: true, entitlements: [trial, gift] });
  await expect(page.getByTestId("welcome-line")).toHaveText("Your free trial runs until January 10, 2099. Your gift starts that day and runs until July 10, 2099. There's nothing to pay, and we'll email you before then.");
  await shot(page, "w5-phone-welcome-trial-then-gift");
});

test("the Feed with no bird: one card, closed for good, and posting still works", async ({ browser, baseURL }) => {
  const o: Opts = { signedIn: true, member: true, agreed: true, setupDone: true, birds: false, entitlements: [TRIAL] };
  const { page, state } = await go(browser, web(baseURL!), "/flock", o);
  await expect(page.getByTestId("feed-add-bird")).toContainText("Set up their free care plan, and introduce them to the Flock if you'd like.");
  await shot(page, "c1-phone-feed-card", false);
  await page.getByTestId("feed-add-bird").getByRole("button", { name: "Close" }).click();
  await expect(page.getByTestId("feed-add-bird")).toHaveCount(0);
  await expect.poll(() => state.closed).toEqual(["feed_add_bird"]);
  await page.reload();
  await expect(page.getByTestId("feed-journeys")).toBeVisible();
  await page.waitForTimeout(600);
  await expect(page.getByTestId("feed-add-bird")).toHaveCount(0);
  await page.goto("/flock/post/new");
  await expect(page.locator("textarea").first()).toBeVisible();
  await page.goto("/flock/you/edit");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByText("Which birds should members meet?")).toHaveCount(0);

  const birds = await go(browser, web(baseURL!), "/flock", { ...o, birds: true });
  await expect(birds.page.getByTestId("feed-journeys")).toBeVisible();
  await birds.page.waitForTimeout(600);
  await expect(birds.page.getByTestId("feed-add-bird")).toHaveCount(0);
});

for (const desktop of [false, true]) {
  const size = desktop ? "computer" : "phone";
  test(`${size}: Home's card for someone with a bird who isn't a member, closed for good`, async ({ browser, baseURL }) => {
    const { page, state } = await go(browser, web(baseURL!), "/dashboard", { desktop, signedIn: true });
    const card = page.getByTestId("home-flock-card");
    await expect(card).toContainText(/You can try it free, and \w+'s care plan stays free either way\./);
    await card.scrollIntoViewIfNeeded();
    await shot(page, `c2-${size}-home-card`);
    await card.getByRole("button", { name: "Close" }).click();
    await expect(card).toHaveCount(0);
    await expect.poll(() => state.closed).toEqual(["home_flock"]);
    await page.reload();
    await expect(page.getByText("Echo").first()).toBeVisible();
    await page.waitForTimeout(800);
    await expect(card).toHaveCount(0);
  });
}

test("Home's card isn't for a member, someone with no bird, or someone who's had their free trial", async ({ browser, baseURL }) => {
  for (const o of [{ member: true, agreed: true, entitlements: [TRIAL] }, { birds: false }, { entitlements: [{ ...TRIAL, status: "canceled" }] }] as Opts[]) {
    const { page, context } = await go(browser, web(baseURL!), "/dashboard", { signedIn: true, ...o });
    await expect(page.getByText(/health issue|Not a substitute|first bird|Echo/i).first()).toBeVisible();
    await page.waitForTimeout(1000);
    await expect(page.getByTestId("home-flock-card")).toHaveCount(0);
    await context.close();
  }
});

test("in the phone app: no line on the front page", async ({ browser, baseURL }) => {
  const { page } = await go(browser, web(baseURL!), "/", { native: true });
  await page.waitForTimeout(1000);
  await expect(page.getByTestId("landing-flock")).toHaveCount(0);
});

test("in Dutch", async ({ browser, baseURL }) => {
  const { page } = await go(browser, web(baseURL!), "/join#MADEUP1", { locale: "nl-NL" });
  await expect(page.getByRole("button", { name: "Neem je uitnodiging aan" })).toBeVisible();
  await shot(page, "n1-phone-dutch-invite");
});

for (const desktop of [false, true]) {
  const size = desktop ? "computer" : "phone";
  test(`${size}: the terms, the privacy policy and the account deletion page`, async ({ browser, baseURL }) => {
    for (const [path, title, heading] of [["/terms", "Terms of service", "Governing law"], ["/privacy", "Privacy policy", "Services that help us run Kya & Co."], ["/delete-account", "Delete your account", "What gets deleted"]]) {
      const { page, context } = await go(browser, web(baseURL!), path, { desktop });
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
      await expect(page.getByRole("heading", { level: 2, name: heading })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), "nothing to scroll sideways").toBe(true);
      await shot(page, `l1-${size}-${path.slice(1)}`);
      await context.close();
    }
  });
  test(`${size}: Home says the terms and privacy policy changed, once`, async ({ browser, baseURL }) => {
    const { page, state } = await go(browser, web(baseURL!), "/dashboard", { desktop, signedIn: true, closed: true });
    const notice = page.getByTestId("legal-notice");
    await expect(notice.locator("p")).toHaveText("We've updated our terms of service and privacy policy.");
    await expect(notice.getByRole("link", { name: "terms of service" })).toHaveAttribute("href", "/terms");
    await expect(notice.getByRole("link", { name: "privacy policy" })).toHaveAttribute("href", "/privacy");
    await shot(page, `l2-${size}-notice`, false);
    await notice.getByRole("button", { name: "Close" }).click();
    await expect(notice).toHaveCount(0);
    await expect.poll(() => state.closed).toEqual(["legal_2027"]);
    await page.reload();
    await expect(page.getByText("Echo").first()).toBeVisible();
    await page.waitForTimeout(800);
    await expect(notice).toHaveCount(0);
  });
}
test("the join step leads to both", async ({ browser, baseURL }) => {
  const { page } = await go(browser, web(baseURL!), "/flock/join", { signedIn: true });
  const links = page.getByTestId("join-legal");
  await expect(links.getByRole("link", { name: "Terms of Use" })).toHaveAttribute("href", "/terms");
  await expect(links.getByRole("link", { name: "Privacy Policy" })).toHaveAttribute("href", "/privacy");
  await shot(page, "l3-phone-join");
});
