// Your account (/your-account, backlog 1.25 step 4) and the membership cards in
// a browser, with stand-ins for Stripe and Supabase. What must hold:
//   - each kind of member sees their own true version, amounts from Stripe;
//   - a card, a plan change and a cancellation open the right Stripe page and
//     come back to an up-to-date one;
//   - nobody is offered a plan change that would end their free trial;
//   - nothing about iPhone Settings unless they joined with Apple;
//   - signing out ends the visit from the app.
// Set SHOTS=<folder> to save pictures.
import { test, expect, type Page } from "@playwright/test";
import { calls, CLEAR, CODE, shot, STRIPE, USER, visit } from "./checkout-visit";

const DAY = 86400;
const at = (iso: string) => Date.parse(iso) / 1000;
const sub = (o: Record<string, unknown> = {}, price = "price_annual") => {
  const end = at("2027-06-28T16:00:00Z");
  return {
    id: "sub_1", object: "subscription", customer: "cus_e2e", status: "trialing", created: end - 180 * DAY, metadata: {}, trial_end: end, default_payment_method: "pm_e2e",
    cancel_at_period_end: false, cancel_at: null, canceled_at: null, ended_at: null, items: { data: [{ price: { id: price, product: "prod_e2e" }, current_period_end: end }] }, ...o,
  };
};
const paid = (n: number, iso: string, cents: number) => ({ id: `in_${n}`, object: "invoice", amount_paid: cents, created: at(iso), status_transitions: { paid_at: at(iso) }, hosted_invoice_url: `https://invoice.stripe.com/i/e2e_${n}` });
const row = (source: string) => [{ user_id: USER, source, status: "active", plan: "annual", current_period_end: "2099-01-01T00:00:00Z", starts_at: "2026-01-01T00:00:00Z", created_at: "2026-01-01T00:00:00Z" }];
const page_ = (p: Page) => p.getByTestId("your-account");
const app = "/your-account?via=app";
/** A move to a cheaper plan that waits for the paid time to end. */
const waiting = (to: string) => ({ id: "sub_sched_1", status: "active", phases: [{ start_date: at("2026-06-28T16:00:00Z"), items: [{ price: "price_crew_annual" }] }, { start_date: at("2027-06-28T16:00:00Z"), items: [{ price: to }] }] });
const portal = async () => (await calls("/v1/billing_portal/sessions")).map((c) => c.body);

test("in a free trial: what's next, the card, and Stripe's page for each change", async ({ browser, baseURL }) => {
  const page = await visit(browser, baseURL!, app, { subs: [sub()] });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Your account");
  await expect(page.getByTestId("account-name")).toHaveText("Robin");
  await expect(page.getByTestId("account-plan")).toContainText("The Flock, yearly");
  await expect(page.getByTestId("account-next")).toContainText("First payment");
  await expect(page.getByTestId("account-next")).toContainText("$300.00 on Jun 28, 2027");
  await expect(page.getByTestId("account-card")).toContainText("Visa ending in 4242");
  await expect(page.getByTestId("account-no-receipts")).toBeVisible();
  await expect(page.getByTestId("back-to-app")).toBeVisible();
  expect(await page.locator("main").innerText()).not.toMatch(/apple|iphone settings/i);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await shot(page, "a1-phone-trial");
  for (const [button, type] of [["account-update-card", "payment_method_update"], ["account-change-plan", "subscription_update"], ["account-cancel", "subscription_cancel"]]) {
    await page.getByTestId(button).click();
    await page.waitForURL(/\/portal/);
    const asked = (await portal()).at(-1);
    expect(asked.flow_data.type).toBe(type);
    expect(asked.configuration).toBe("bpc_e2e");
    expect(new URL(asked.return_url).pathname + new URL(asked.return_url).search).toBe("/your-account?via=app&back=1");
    if (button === "account-cancel") {
      expect(asked.flow_data.subscription_cancel.subscription).toBe("sub_1");
      await fetch(`${STRIPE}/__sub`, { method: "POST", body: JSON.stringify({ id: "sub_1", cancel_at_period_end: true, cancel_at: at("2027-06-28T16:00:00Z") }) });
    }
    await page.locator("#back").click();
    await expect(page_(page)).toBeVisible();
    await expect(page).toHaveURL(/\/your-account\?via=app$/);
  }
  await expect(page.getByTestId("account-notice")).toContainText("Your membership ends on Jun 28, 2027. You won't be charged again.");
  for (const gone of ["account-cancel", "account-change-plan", "account-next", "account-no-receipts"]) await expect(page.getByTestId(gone)).toHaveCount(0);
  await shot(page, "a4-phone-canceled");
  // Kept on our own page: one change, on the same subscription.
  await page.getByTestId("account-notice-keep").click();
  await expect(page.getByRole("heading", { name: "Keep the Flock?" })).toBeVisible();
  await expect(page.getByTestId("keep-line")).toHaveText("Your free trial still ends June 28, 2027, and nothing is due today. After that, it's $300 a year.");
  await shot(page, "k1-phone-keep-card", false);
  await page.getByTestId("keep-not-now").click();
  await expect(page.getByTestId("keep-sheet")).toHaveCount(0);
  expect(await calls("/v1/subscriptions/sub_1"), "not now changes nothing").toHaveLength(0);
  await page.getByTestId("account-notice-keep").click();
  await page.getByTestId("keep-confirm").dblclick();
  await expect(page.getByTestId("keep-kept")).toHaveText("You're all set. Your membership will continue.");
  await shot(page, "k4-phone-kept", false);
  await page.getByTestId("keep-close").click();
  await expect(page.getByTestId("account-next")).toContainText("$300.00 on Jun 28, 2027");
  const changes = await calls("/v1/subscriptions/sub_1");
  expect(changes.map((c) => c.body)).toEqual([{ cancel_at_period_end: "false" }]);
  expect(await calls("/v1/subscriptions"), "no second subscription").toHaveLength(0);
});

test("canceled in a free trial with no card: Membership says the same day as Your account, asks for no card, and can be kept", async ({ browser, baseURL }) => {
  const ends = "2027-06-28T16:00:00Z";
  const gone = { cancel_at_period_end: false, cancel_at: at(ends), default_payment_method: null };
  const mine = [{ ...row("stripe")[0], status: "trialing", plan: "crew_annual", current_period_end: ends, trial_end: ends, external_ref: "sub_1", will_renew: false, has_payment_method: false }];
  const o = { signedIn: true, noPass: true, subs: [sub(gone, "price_crew_annual")], entitlements: mine };
  const page = await visit(browser, baseURL!, "/flock/you/membership", o);
  const box = page.getByTestId("billing-ending");
  await expect(box).toContainText("Your membership ends on Jun 28, 2027. You won't be charged again.");
  await expect(box).toContainText("Kya's Crew");
  await expect(page.getByText(/add a card|no card yet|free trial/i)).toHaveCount(0);
  await shot(page, "a10-phone-membership-canceled");
  await box.getByRole("button", { name: "Keep my membership" }).click();
  await expect(page.getByRole("heading", { name: "Keep Kya's Crew?" })).toBeVisible();
  await expect(page.getByTestId("keep-line")).toHaveText("Your free trial still ends June 28, 2027, and nothing is due today. To continue after that at $439 a year, add a card before your trial ends. Without one, your membership will pause.");
  await shot(page, "k2-phone-keep-no-card", false);
  await fetch(`${STRIPE}/__sub`, { method: "POST", body: JSON.stringify({ id: "sub_1", refuses: true }) });
  await page.getByTestId("keep-confirm").click();
  await expect(page.getByTestId("keep-failed")).toHaveText("We couldn't do that just now. Your membership still ends on June 28, 2027, and nothing was charged. Try again in a moment.");
  await shot(page, "k3-phone-keep-failed", false);
  await fetch(`${STRIPE}/__sub`, { method: "POST", body: JSON.stringify({ id: "sub_1", refuses: false }) });
  await page.getByTestId("keep-confirm").click();
  await expect(page.getByTestId("keep-kept")).toBeVisible();
  expect((await calls("/v1/subscriptions/sub_1")).map((c) => c.body)).toEqual([{ cancel_at: "" }, { cancel_at: "" }]);
  await page.getByTestId("keep-close").click();
  expect(await calls("/v1/invoices/create_preview"), "Stripe isn't asked for a charge that won't happen").toHaveLength(0);
  await page.goto("/flock");
  await expect(page.getByTestId("billing-trial-banner")).toHaveCount(0);
});

// Nobody in a free trial has to add a card to be able to cancel.
const ENDS = "2027-06-28T16:00:00Z";
const mine = (plan: string, o: Record<string, unknown> = {}) => ({ ...row("stripe")[0], status: "trialing", plan, current_period_end: ENDS, trial_end: ENDS, external_ref: "sub_1", will_renew: true, has_payment_method: false, ...o });
const NO_CARD: { who: string; plan: string; price: string; amount: string; also?: Record<string, unknown>[]; rescuePending?: boolean }[] = [
  { who: "a founder", plan: "founding", price: "price_founding", amount: "$15 a month" },
  { who: "a Flock member", plan: "monthly", price: "price_monthly", amount: "$30 a month" },
  { who: "a Kya's Crew member", plan: "crew_annual", price: "price_crew_annual", amount: "$439 a year" },
  { who: "someone with a gift", plan: "monthly", price: "price_monthly", amount: "$30 a month", also: [{ ...row("gift")[0], current_period_end: ENDS }] },
  { who: "a rescue adopter", plan: "monthly", price: "price_monthly", amount: "$30 a month", rescuePending: true },
];
for (const m of NO_CARD) {
  test(`${m.who} in a free trial with no card: cancels from Membership, sees the day it ends, and keeps the same membership`, async ({ browser, baseURL }) => {
    const o = { signedIn: true, noPass: true, rescuePending: m.rescuePending, subs: [sub({ default_payment_method: null }, m.price)] };
    const page = await visit(browser, baseURL!, "/flock/you/membership", { ...o, entitlements: [mine(m.plan), ...(m.also ?? [])] });
    await expect(page.getByTestId("billing-trial")).toBeVisible();
    await shot(page, `n1-${m.plan}${m.also ? "-gift" : ""}-membership`);
    await page.getByRole("link", { name: "Your account" }).click();
    await expect(page.getByTestId("account-cancel")).toBeVisible();
    // Only a founder has a price to lose, and they're told before they cancel.
    const warning = page.getByTestId("account-founder-cancel");
    if (m.plan === "founding") {
      await expect(warning).toHaveText("If you cancel, you can change your mind until your membership ends. After that, your founding price is gone for good, even if you join again.");
      await shot(page, "n3-founding-account");
    } else await expect(warning).toHaveCount(0);
    await page.getByTestId("account-cancel").click();
    await page.waitForURL(/\/portal/);
    expect((await portal()).at(-1).flow_data).toMatchObject({ type: "subscription_cancel", subscription_cancel: { subscription: "sub_1" } });
    await fetch(`${STRIPE}/__sub`, { method: "POST", body: JSON.stringify({ id: "sub_1", cancel_at_period_end: true, cancel_at: at(ENDS) }) });
    await page.locator("#back").click();
    await expect(page.getByTestId("account-notice")).toContainText("Your membership ends on Jun 28, 2027. You won't be charged again.");
    await expect(page.getByTestId("account-cancel")).toHaveCount(0);
    await expect(warning).toHaveCount(0);

    // Membership says the same, and that's where they keep it.
    const after = await visit(browser, baseURL!, "/flock/you/membership", { ...o, subs: [sub({ default_payment_method: null, cancel_at_period_end: true, cancel_at: at(ENDS) }, m.price)], entitlements: [mine(m.plan, { will_renew: false }), ...(m.also ?? [])] });
    await expect(after.getByTestId("billing-ending")).toContainText("Your membership ends on Jun 28, 2027.");
    await shot(after, `n2-${m.plan}${m.also ? "-gift" : ""}-canceled`);
    await after.getByRole("button", { name: "Keep my membership" }).click();
    await expect(after.getByTestId("keep-line")).toContainText("Your free trial still ends June 28, 2027, and nothing is due today.");
    await expect(after.getByTestId("keep-line")).toContainText(m.amount);
    await after.getByTestId("keep-confirm").click();
    await expect(after.getByTestId("keep-kept")).toBeVisible();
    const { subs, calls: asked } = await (await fetch(`${STRIPE}/__state`)).json();
    expect(subs).toHaveLength(1);
    expect(subs[0]).toMatchObject({ id: "sub_1", status: "trialing", trial_end: at(ENDS), cancel_at: null, cancel_at_period_end: false, items: { data: [{ price: { id: m.price } }] } });
    expect(asked.map((c: { path: string; body: unknown }) => [c.path, c.body]), "one change, and nothing charged").toEqual([["/v1/subscriptions/sub_1", { cancel_at_period_end: "false" }]]);
  });
}

test("with a card, paused and past due: Membership leads to Your account too", async ({ browser, baseURL }) => {
  for (const [o, seen] of [
    [{ has_payment_method: true }, "billing-on-file"], [{ status: "paused" }, "billing-paused"], [{ status: "past_due", has_payment_method: true, trial_end: null }, "billing-past-due"],
  ] as const) {
    const page = await visit(browser, baseURL!, "/flock/you/membership", { signedIn: true, noPass: true, subs: [sub({ status: "status" in o ? o.status : "trialing" })], entitlements: [mine("annual", o)] });
    await expect(page.getByTestId(seen)).toBeVisible();
    await expect(page.getByTestId("billing-your-account")).toHaveAttribute("href", "/your-account");
    await page.context().close();
  }
});

test("keeping a paid membership on a computer, and one that has just ended", async ({ browser, baseURL }) => {
  const page = await visit(browser, baseURL!, "/your-account", { desktop: true, signedIn: true, noPass: true, subs: [sub({ status: "active", trial_end: null, cancel_at_period_end: true }, "price_monthly")] });
  await page.getByTestId("account-notice-keep").click();
  await expect(page.getByTestId("keep-line")).toHaveText("Your membership will continue at $30 a month. Your next payment is on June 28, 2027, and nothing is due today.");
  await shot(page, "k5-computer-keep-paying", false);
  await fetch(`${STRIPE}/__sub`, { method: "POST", body: JSON.stringify({ id: "sub_1", status: "canceled", ended_at: at("2026-11-03T16:00:00Z") }) });
  await page.getByTestId("keep-confirm").click();
  await expect(page.getByTestId("keep-over")).toHaveText("Your membership has ended, so it can't be kept. You can join again any time.");
  expect(await calls("/v1/subscriptions/sub_1")).toHaveLength(0);
  await page.getByTestId("keep-close").click();
  await expect(page.getByTestId("account-none")).toContainText("Your membership ended on Nov 3, 2026.");
});

test("canceled with Apple or Google: where to keep it, and no button here", async ({ browser, baseURL }) => {
  for (const [source, words] of [["apple", "You joined with Apple, so you can keep it in Settings on your iPhone."], ["google", "You joined with Google Play, so you can keep it in the Play Store app on your phone."]]) {
    const gone = [{ ...row(source)[0], will_renew: false, current_period_end: "2099-06-28T16:00:00Z" }];
    const page = await visit(browser, baseURL!, "/your-account", { signedIn: true, noPass: true, entitlements: gone });
    await expect(page.getByTestId("account-store")).toHaveText(`Your membership ends on Jun 28, 2099. You won't be charged again. ${words}`);
    await page.goto("/flock/you/membership");
    await expect(page.getByTestId("billing-store-member")).toContainText(words);
    await expect(page.getByRole("button", { name: /keep/i })).toHaveCount(0);
    await page.context().close();
  }
});

test("a plan change that would end the free trial is never opened", async ({ browser, baseURL }) => {
  const page = await visit(browser, baseURL!, app, { subs: [sub()], keepsTrial: false });
  await page.getByTestId("account-change-plan").click();
  await expect(page.getByTestId("account-problem")).toContainText("Nothing has changed.");
  expect(await portal()).toHaveLength(0);
});

test("a paying Crew member, on a computer: next payment, receipts, and the keyboard", async ({ browser, baseURL }) => {
  const page = await visit(browser, baseURL!, "/your-account", {
    desktop: true, signedIn: true, noPass: true, subs: [sub({ status: "active", trial_end: null, next: 41999 }, "price_crew_annual")],
    invoices: [paid(2, "2026-06-28T16:00:00Z", 43900), paid(1, "2025-06-28T16:00:00Z", 43900), paid(0, "2024-12-28T16:00:00Z", 0)],
  });
  await expect(page.getByTestId("account-plan")).toContainText("Kya's Crew, yearly");
  await expect(page.getByTestId("account-next")).toContainText("Next payment");
  await expect(page.getByTestId("account-next"), "Stripe's amount, discounts included").toContainText("$419.99 on Jun 28, 2027");
  const receipts = page.getByTestId("account-receipts").locator("li");
  await expect(receipts, "a free trial's $0 isn't a receipt").toHaveCount(2);
  await expect(receipts.first()).toContainText("Jun 28, 2026");
  await expect(receipts.first().getByRole("link")).toHaveAttribute("href", "https://invoice.stripe.com/i/e2e_2");
  await expect(page.getByTestId("go-to-flock")).toHaveText("Go to the Flock");
  await shot(page, "a5-computer", false);
  const order: (string | null)[] = [];
  for (let i = 0; i < 7; i++) { await page.keyboard.press("Tab"); order.push(await page.evaluate(() => document.activeElement!.getAttribute("data-testid") ?? document.activeElement!.textContent)); }
  expect(order).toEqual(["account-change-plan", "account-update-card", "View", "View", "account-cancel", "go-to-flock", "account-sign-out"]);
});

test("a payment that failed, a paused membership and a trial with no card each say what to do", async ({ browser, baseURL }) => {
  for (const [o, words, button] of [
    [{ status: "past_due" }, "Your last payment didn't go through", "Update my card"],
    [{ status: "paused", default_payment_method: null }, "Your membership is paused", "Add a card and resume"],
    [{ default_payment_method: null }, "Your free trial ends on Jun 28, 2027. Add a card", "Add a card"],
  ] as const) {
    const page = await visit(browser, baseURL!, app, { subs: [sub(o)] });
    await expect(page.getByTestId("account-notice")).toContainText(words);
    await expect(page.getByTestId("account-next")).toHaveCount(0);
    await expect(page.getByTestId("account-notice-card")).toHaveText(button);
    if (!("status" in o)) expect(await calls("/v1/invoices/create_preview")).toHaveLength(0);
    if ("status" in o && o.status === "past_due") await shot(page, "a6-phone-failed-payment", false);
    await page.context().close();
  }
});

test("no membership, one that ended, Apple, Google, and a gift", async ({ browser, baseURL }) => {
  const none = await visit(browser, baseURL!, app, {});
  await expect(none.getByTestId("account-none")).toContainText("You don't have a paid membership yet. The care app is always free.");
  await expect(none.getByTestId("account-join")).toHaveText("Finish joining");
  await shot(none, "a2-phone-none", false);
  await none.getByTestId("account-join").click();
  await expect(none.getByTestId("plan-monthly")).toBeVisible();

  const ended = await visit(browser, baseURL!, app, { subs: [sub({ status: "canceled", ended_at: at("2026-11-03T16:00:00Z") }), { ...sub({ status: "incomplete" }), id: "sub_2" }] });
  await expect(ended.getByTestId("account-none")).toContainText("Your membership ended on Nov 3, 2026. The care app is always free.");
  await expect(ended.getByTestId("account-join")).toHaveText("Join again");
  await shot(ended, "a7-phone-ended", false);

  const apple = await visit(browser, baseURL!, app, { entitlements: row("apple") });
  await expect(apple.getByTestId("account-store")).toHaveText("You joined with Apple, so you can change or cancel your membership in iPhone Settings.");
  await expect(apple.getByTestId("account-join")).toHaveCount(0);
  await expect(apple.getByTestId("account-cancel")).toHaveCount(0);
  await shot(apple, "a3-phone-apple", false);
  const google = await visit(browser, baseURL!, app, { entitlements: row("google") });
  await expect(google.getByTestId("account-store")).toContainText("Google Play");

  const gift = await visit(browser, baseURL!, app, { entitlements: row("gift") });
  await expect(gift.getByTestId("account-held")).toBeVisible();
  await expect(gift.getByTestId("account-join")).toHaveCount(0);
});

// Stripe's general page switches plans, and a founder who switched there would
// have no way back to the founding price.
const withCard = (plan: string, o: Record<string, unknown> = {}) => mine(plan, { status: "active", has_payment_method: true, trial_end: null, ...o });
test("a founder with a card: Manage billing opens Your account, never a page that switches plans", async ({ browser, baseURL }) => {
  const o = { signedIn: true, noPass: true, subs: [sub({ status: "active", trial_end: null }, "price_founding")], entitlements: [withCard("founding")] };
  const page = await visit(browser, baseURL!, "/flock/you/membership", o);
  const manage = page.getByRole("button", { name: "Manage billing" });
  await expect(manage).toBeVisible();
  await expect(page.getByText("Cancel your membership, or see your card and receipts.")).toHaveCount(1);
  await expect(page.getByText(/Change your card or plan/)).toHaveCount(0);
  await shot(page, "f1-founder-membership");
  await manage.click();
  await page.waitForURL(/\/your-account$/);
  await expect(page.getByTestId("account-plan")).toContainText("Founding member");
  await expect(page.getByTestId("account-update-card")).toBeVisible();
  await expect(page.getByTestId("account-cancel")).toBeVisible();
  await expect(page.getByTestId("account-change-plan")).toHaveCount(0);
  await shot(page, "f2-founder-account");
  expect(await portal(), "Stripe's page never opened").toHaveLength(0);
});

test("a founder whose payment failed goes straight to changing the card", async ({ browser, baseURL }) => {
  const page = await visit(browser, baseURL!, "/flock/you/membership", { signedIn: true, noPass: true, subs: [sub({ status: "past_due", trial_end: null }, "price_founding")], entitlements: [withCard("founding", { status: "past_due" })] });
  await expect(page.getByTestId("billing-past-due")).toBeVisible();
  await page.getByRole("button", { name: "Update my card" }).click();
  await page.waitForURL(/\/portal/);
  expect((await portal()).map((p) => p.flow_data?.type)).toEqual(["payment_method_update"]);
});

test("when Stripe turns down its direct link, a founder gets a page without plan switching", async ({ browser, baseURL }) => {
  const page = await visit(browser, baseURL!, app, { noShortcuts: true, subs: [sub({ status: "active", trial_end: null }, "price_founding")] });
  await page.getByTestId("account-cancel").click();
  await page.waitForURL(/\/portal/);
  expect((await portal()).map((p) => [!!p.flow_data, p.configuration])).toEqual([[true, "bpc_e2e"], [false, "bpc_founders"]]);
  const made = (await calls("/v1/billing_portal/configurations")).map((c) => c.body);
  expect(made).toHaveLength(1);
  expect(made[0].features.subscription_update.enabled).toBe("false");
});

test("everyone else still opens Stripe's page from Manage billing", async ({ browser, baseURL }) => {
  const page = await visit(browser, baseURL!, "/flock/you/membership", { signedIn: true, noPass: true, subs: [sub({ status: "active", trial_end: null }, "price_monthly")], entitlements: [withCard("monthly")] });
  await expect(page.getByText("Change your card or plan, or cancel, any time.")).toBeVisible();
  await expect(page.getByTestId("billing-your-account")).toBeVisible();
  await page.getByRole("button", { name: "Manage billing" }).click();
  await page.waitForURL(/\/portal/);
  const [asked] = await portal();
  expect([asked.flow_data, asked.configuration]).toEqual([undefined, undefined]);
});

test("the photo on checkout and the welcome page's link both open it", async ({ browser, baseURL }) => {
  const page = await visit(browser, baseURL!, `/checkout#${CODE}`, { pick: { membership: "flock", period: "yearly" } });
  await page.getByTestId("checkout-avatar").click();
  await expect(page.getByTestId("account-none")).toBeVisible();
  await page.getByTestId("account-join").click();
  await page.locator("[data-stub=number]").fill("4242 4242 4242 4242");
  await page.getByTestId("subscribe").click();
  await expect(page.getByTestId("checkout-done")).toContainText("You can change your plan or cancel any time in Manage your account.");
  await page.getByTestId("manage-account").click();
  await expect(page.getByTestId("account-plan")).toContainText("The Flock, yearly");
  await expect(page.getByTestId("account-next")).toContainText("$300.00 on ");
});

test("signing out ends the visit, and an old visit asks for a sign-in", async ({ browser, baseURL }) => {
  const page = await visit(browser, baseURL!, app, { subs: [sub()], rpc: { web_signin_end: null } });
  await page.getByTestId("account-sign-out").click();
  await expect(page.getByTestId("account-left")).toContainText("You're still signed in to the app on your phone.");
  const old = await visit(browser, baseURL!, app, { noPass: true });
  await expect(old.getByTestId("account-ended")).toContainText("Sign in to open it again.");
  await shot(old, "a8-phone-timed-out", false);
  await old.getByTestId("account-sign-in").click();
  await old.waitForURL(/\/auth\?/);
  expect(new URL(old.url()).searchParams.get("redirect")).toBe("/your-account");
});

test("signed out goes to sign in; with the Flock closed, someone with no membership goes Home", async ({ browser, baseURL }) => {
  const out = await visit(browser, baseURL!, "/your-account", { desktop: true, noPass: true });
  await out.waitForURL(/\/auth\?/);
  const ended = [sub({ status: "canceled", ended_at: at("2026-12-01T00:00:00Z") })];
  for (const path of ["/your-account", "/flock/you/membership", "/flock"]) for (const subs of [[], ended]) {
    const closed = await visit(browser, baseURL!, path, { ...CLOSED, subs });
    await closed.waitForURL(/\/dashboard/);
    await closed.context().close();
  }
});

// The members switch closes the community and joining, never someone's billing.
const CLOSED = { signedIn: true, noPass: true, rpc: { flock_enabled: false } };
const MEMBERS = [["a founder in a free trial, no card", "price_founding", { default_payment_method: null }], ["a founder with a card", "price_founding", {}], ["a Flock member", "price_monthly", {}],
  ["a Kya's Crew member whose payment failed", "price_crew_annual", { status: "past_due", trial_end: null }]] as const;
for (const [who, price, over] of MEMBERS) {
  test(`the members switch off: ${who} still sees their billing, changes their card and cancels`, async ({ browser, baseURL }) => {
    for (const path of ["/your-account", "/flock/you/membership"]) {
      const page = await visit(browser, baseURL!, path, { ...CLOSED, subs: [sub(over, price)] });
      await expect(page_(page)).toBeVisible();
      await expect(page).toHaveURL(/\/your-account$/);
      await expect(page.getByTestId("account-plan")).toBeVisible();
      await expect(page.getByTestId("go-home")).toHaveText("Go to Home");
      await expect(page.getByTestId("go-to-flock")).toHaveCount(0);
      if (price === "price_founding") await expect(page.getByTestId("account-change-plan")).toHaveCount(0);
      if (path === "/your-account") await shot(page, `c1-closed-${price}-${Object.keys(over).length}`);
      const card = page.getByTestId("account-notice-card").or(page.getByTestId("account-update-card")).first();
      for (const [button, type] of [[card, "payment_method_update"], [page.getByTestId("account-cancel"), "subscription_cancel"]] as const) {
        await button.click();
        await page.waitForURL(/\/portal/);
        expect((await portal()).at(-1).flow_data.type).toBe(type);
        await page.locator("#back").click();
        await expect(page_(page)).toBeVisible();
      }
      await page.context().close();
    }
  });
}

test("the members switch off: a canceled membership can still be kept, an Apple member sees where to manage it, and nobody can join", async ({ browser, baseURL }) => {
  const page = await visit(browser, baseURL!, "/your-account", { ...CLOSED, subs: [sub({ cancel_at_period_end: true, cancel_at: at(ENDS) })] });
  await page.getByTestId("account-notice-keep").click();
  await page.getByTestId("keep-confirm").click();
  await expect(page.getByTestId("keep-kept")).toBeVisible();

  const apple = await visit(browser, baseURL!, "/your-account", { ...CLOSED, entitlements: row("apple") });
  await expect(apple.getByTestId("account-store")).toContainText("iPhone Settings");

  for (const path of ["/checkout", "/flock/join"]) {
    const out = await visit(browser, baseURL!, path, { ...CLOSED });
    await out.waitForURL(/\/dashboard/);
    expect((await calls("/v1/subscriptions")).concat(await calls("/v1/setup_intents"))).toHaveLength(0);
  }
});

test("a Dutch account, a Dutch page", async ({ browser, baseURL }) => {
  const page = await visit(browser, baseURL!, app, { dutch: true, subs: [sub()] });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Je account");
  await expect(page.getByTestId("account-card")).toContainText("Visa eindigend op 4242");
  expect(await page.locator("main").innerText()).not.toMatch(/cancel|payment|membership|receipt/i);
  await shot(page, "a9-phone-dutch");
});

test.describe("the membership cards in a browser", () => {
  const web = (baseURL: string) => { const u = new URL(baseURL); u.port = String(Number(u.port) + 1); return u.origin; };

  test("switched on: both side by side on a computer, nothing about Apple, and Join confirms, then starts the free trial with no card", async ({ browser, baseURL }) => {
    const page = await visit(browser, web(baseURL!), "/flock/you/membership", { desktop: true, signedIn: true, noPass: true });
    const [flock, crew] = [page.getByTestId("join-card-flock"), page.getByTestId("join-card-crew")];
    await expect(flock.getByTestId("join-price")).toHaveText("$25 a month");
    await expect(crew.getByTestId("join-price")).toHaveText("$36.58 a month");
    const [a, b] = [(await flock.boundingBox())!, (await crew.boundingBox())!];
    expect(Math.abs(a.y - b.y)).toBeLessThan(1);
    expect(Math.abs(a.width - b.width)).toBeLessThan(1);
    expect(b.x).toBeGreaterThan(a.x + a.width);
    expect(await page.getByTestId("join-cards").evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    await expect(page.getByTestId("join-dots")).toBeHidden();
    for (const gone of ["join-apple", "store-restore"]) await expect(page.getByTestId(gone)).toHaveCount(0);
    expect(await page.locator("main").last().innerText()).not.toMatch(/apple|iphone|restore/i);
    await shot(page, "b1-computer-cards", false);
    await crew.getByTestId("join-button").click();
    await expect(page.getByTestId("join-confirm-line")).toContainText("Kya's Crew is free until ");
    expect((await calls("/v1/subscriptions")).filter((c) => c.method === "POST"), "nothing starts before they confirm").toHaveLength(0);
    await page.getByTestId("join-confirm-start").click();
    await expect.poll(async () => (await calls("/v1/subscriptions")).filter((c) => c.method === "POST").length).toBe(1);
    const made = (await calls("/v1/subscriptions")).find((c) => c.method === "POST")!.body;
    expect(JSON.stringify(made)).toContain("price_crew_annual");
    expect(JSON.stringify(made)).toContain("trial_end");
    expect(made.default_payment_method, "no card is asked for").toBeUndefined();
    expect(new URL(page.url()).pathname, "and no checkout page").toBe("/flock/you/membership");
  });

  test("someone who has had their free trial goes to checkout, where they pay today", async ({ browser, baseURL }) => {
    const past = [{ ...row("stripe")[0], status: "canceled", external_ref: "sub_old", current_period_end: "2026-06-01T00:00:00Z", will_renew: false }];
    const page = await visit(browser, web(baseURL!), "/flock/you/membership", { desktop: true, signedIn: true, noPass: true, past: true, entitlements: past });
    const card = page.getByTestId("join-card-flock");
    await expect(card.getByTestId("join-billed")).toHaveText("$300 billed yearly");
    await expect(page.getByTestId("join-trial"), "never promised a trial").toHaveCount(0);
    await card.getByTestId("join-yearly").click();
    await card.getByTestId("join-button").click();
    await page.waitForURL(/\/checkout\?membership=flock&plan=monthly/);
    await expect(page.locator("main")).toContainText("$30.00");
    expect((await calls("/v1/subscriptions")).filter((c) => c.method === "POST")).toHaveLength(0);
  });

  test("Finish joining on the website goes to Membership, never to a page that asks for a card", async ({ browser, baseURL }) => {
    const page = await visit(browser, web(baseURL!), "/your-account", { desktop: true, signedIn: true, noPass: true });
    await expect(page.getByTestId("account-join")).toHaveAttribute("href", "/flock/you/membership");
  });

  test("switched on, on a phone: the same cards to swipe", async ({ browser, baseURL }) => {
    const page = await visit(browser, web(baseURL!), "/flock/you/membership", { signedIn: true, noPass: true });
    await expect(page.getByTestId("join-dots").locator("span")).toHaveCount(2);
    expect(await page.getByTestId("join-cards").evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
    await expect(page.getByTestId("join-apple")).toHaveCount(0);
    await shot(page, "b2-phone-browser-cards", false);
  });

  test("off, as it is now, or for a founder: the screens people had before", async ({ browser, baseURL }) => {
    const off = await visit(browser, baseURL!, "/flock/you/membership", { desktop: true, signedIn: true, noPass: true });
    await expect(off.getByRole("button", { name: /free trial|Join the Flock/i }).first()).toBeVisible();
    await expect(off.getByTestId("join-cards")).toHaveCount(0);
    const founder = await visit(browser, web(baseURL!), "/flock/you/membership", { desktop: true, signedIn: true, noPass: true, rpc: { billing_trial_context: [{ ...CLEAR[0], founding_price_open: true, founding_taken: 3 }] } });
    await expect(founder.locator("main").last()).toBeVisible();
    await expect(founder.getByTestId("join-cards")).toHaveCount(0);
  });
});

// ── A gift besides a membership (freeTime.ts) ───────────────────────────────
const START = "2099-01-10T17:00:00Z", END = "2099-07-10T16:00:00Z";
const giftRow = (starts: string | null, ends: string | null) => ({ user_id: USER, source: "gift", status: "active", plan: "annual", starts_at: starts, current_period_end: ends, will_renew: null, created_at: "2026-02-01T00:00:00Z" });
const memberRow = (o: Record<string, unknown> = {}) => ({ ...row("stripe")[0], plan: "monthly", status: "trialing", external_ref: "sub_1", will_renew: true, has_payment_method: true, trial_end: END, current_period_end: END, ...o });

test("a gift besides a website membership: when it starts, and no charge during it", async ({ browser, baseURL }) => {
  const moved = sub({ trial_end: at(END), items: { data: [{ price: { id: "price_monthly", product: "prod_e2e" }, current_period_end: at(END) }] } });
  const next = "Your gift starts on January 10, 2099, when the time you already have ends, and runs until July 10, 2099. You won't be charged during it.";
  for (const [name, member, gift, words] of [
    ["g1-phone-paying", memberRow(), giftRow(START, END), next],
    ["g2-phone-no-card", memberRow({ has_payment_method: false }), giftRow(START, END), next],
    ["g3-phone-running", memberRow(), giftRow("2026-01-10T17:00:00Z", END), "Your gift covers your membership until July 10, 2099. You won't be charged before then."],
    ["g4-phone-retrying", memberRow({ status: "past_due", trial_end: null, current_period_end: START }), giftRow(null, null), "Your gift is saved, and none of it has been used. Once your payment goes through, it starts after the time you've paid for."],
  ] as const) {
    const page = await visit(browser, baseURL!, "/flock/you/membership", { signedIn: true, noPass: true, subs: [moved], entitlements: [member, gift] });
    await expect(page.getByTestId("gift-note")).toHaveText(words);
    if (name !== "g4-phone-retrying") await expect(page.getByText("Jul 10, 2099")).toBeVisible();
    if (name === "g2-phone-no-card") await expect(page.getByText(/free trial/i)).toHaveCount(0);
    await shot(page, name);
    await page.context().close();
  }
  const page = await visit(browser, baseURL!, "/your-account", { desktop: true, signedIn: true, noPass: true, subs: [moved], entitlements: [memberRow(), giftRow(START, END)] });
  await expect(page.getByTestId("gift-note")).toHaveText(next);
  await expect(page.getByTestId("account-next")).toContainText("Next payment");
  await expect(page.getByTestId("account-next")).toContainText("$30.00 on Jul 10, 2099");
  await shot(page, "g5-computer-your-account");
});

test("a paused membership during a gift: nothing asks for a card", async ({ browser, baseURL }) => {
  const page = await visit(browser, baseURL!, "/flock/you/membership", {
    signedIn: true, noPass: true, entitlements: [memberRow({ status: "paused", has_payment_method: false }), giftRow("2026-01-10T17:00:00Z", END)],
    rpc: { billing_trial_context: [{ ...CLEAR[0], covered_until: END }] },
  });
  await expect(page.getByTestId("membership-line")).toHaveText("Covered by your gift until Jul 10, 2099");
  await expect(page.getByText(/add a card/i)).toHaveCount(0);
});

test("Apple still renews: the gift waits, and says why", async ({ browser, baseURL }) => {
  const page = await visit(browser, baseURL!, "/flock/you/membership", { signedIn: true, noPass: true, entitlements: [{ ...row("apple")[0], will_renew: true }, giftRow(null, null)] });
  await expect(page.getByTestId("gift-note")).toContainText("so your gift starts the day that one ends. To start it sooner, cancel that membership in Settings on your iPhone.");
  await shot(page, "g6-phone-apple");
});

test("redeeming while paying on the website: the next charge moves at once, with nothing charged", async ({ browser, baseURL }) => {
  const now = { ...sub({ status: "active", trial_end: null }), items: { data: [{ price: { id: "price_monthly", product: "prod_e2e" }, current_period_end: at(START) }] } };
  const entitlements = [giftRow(START, END), memberRow({ status: "active", trial_end: null, current_period_end: START })];
  const page = await visit(browser, baseURL!, "/dashboard", {
    signedIn: true, noPass: true, subs: [now], entitlements,
    rpc: { billing_rescue_time_due: [], billing_gift_holds_due: [{ user_id: USER, subscription_id: "sub_1", own_end: START, period_end: START, move_to: END, added: "00:00:00", kind: "later" }] },
  });
  await page.route("**/rest/v1/rpc/redeem_gift", (r) => r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify([{ ok: true, reason: null, plan: "flock_half_year" }]) }));
  await page.goto("/redeem?code=KYA-TEST-CODE");
  await page.getByRole("button", { name: "Accept your gift" }).click();
  await expect(page.getByTestId("redeem-when")).toHaveText("It starts on January 10, 2099, when the time you've already paid for ends. Your next payment moves to July 10, 2099.");
  await expect(page.getByTestId("redeem-nothing"), "they do pay, later").toHaveCount(0);
  await expect(page.getByText(/if you're on a free trial/i)).toHaveCount(0);
  expect((await calls("/v1/subscriptions/sub_1")).filter((c) => c.method === "POST").map((c) => c.body)).toEqual([{ trial_end: String(at(END)), proration_behavior: "none" }]);
  await shot(page, "g7-phone-redeemed");
});

test("a rescue adopter: Membership says to wait, then to join, and never asks for a card", async ({ browser, baseURL }) => {
  const waiting = await visit(browser, baseURL!, "/flock/you/membership", { signedIn: true, noPass: true, rescuePending: true });
  await expect(waiting.getByTestId("rescue-wait")).toContainText("you can start your free trial with your adoption's free months added to it. We wait so you get all of them.");
  await expect(waiting.getByText(/\$|add a card/i)).toHaveCount(0);
  await shot(waiting, "r1-phone-waiting", false);
  await waiting.goto("/checkout?membership=flock&plan=yearly");
  await expect(waiting.getByTestId("checkout-held")).toBeVisible();
  const ready = await visit(browser, baseURL!, "/flock/you/membership", { signedIn: true, noPass: true, rpc: { billing_trial_context: [{ ...CLEAR[0], rescue_redemption_id: "00000000-0000-4000-8000-00000000a1b1", rescue_months: 6 }] } });
  await expect(ready.getByTestId("rescue-wait")).toContainText("Your adoption adds 6 months to your free trial. It all starts the day you join.");
  await expect(ready.getByRole("button", { name: "Start my free trial" })).toBeVisible();
  await shot(ready, "r2-phone-approved", false);
});

test("a move to a cheaper plan that's waiting: the plan they have, what it changes to, and when", async ({ browser, baseURL }) => {
  for (const desktop of [false, true]) {
    const page = await visit(browser, baseURL!, "/your-account", { desktop, signedIn: true, noPass: true, subs: [sub({ status: "active", trial_end: null, schedule: waiting("price_annual") }, "price_crew_annual")], invoices: [paid(1, "2026-06-28T16:00:00Z", 43900)] });
    await expect(page.getByTestId("account-plan")).toContainText("Kya's Crew, yearly");
    await expect(page.getByTestId("account-switch")).toHaveText("Switches to the Flock, yearly, on Jun 28, 2027");
    await expect(page.getByTestId("account-change-plan")).toBeVisible();
    await shot(page, `w1-${desktop ? "computer" : "phone"}-switch-waiting`);
    await page.context().close();
  }
});

test("settings: Membership and billing for members, going to where they can cancel; nobody else sees it", async ({ browser, baseURL }) => {
  const link = (page: Page) => page.getByRole("button", { name: "Membership and billing" });
  for (const desktop of [false, true]) {
    const page = await visit(browser, baseURL!, "/account", { desktop, signedIn: true, noPass: true, subs: [sub()], entitlements: [memberRow()] });
    await expect(link(page)).toBeVisible();
    await shot(page, `m1-${desktop ? "computer" : "phone"}-settings`);
    await link(page).click();
    await expect(page).toHaveURL(/\/your-account$/);
    await expect(page.getByTestId("account-cancel")).toBeVisible();
    await page.context().close();
  }
  const gift = await visit(browser, baseURL!, "/account", { signedIn: true, noPass: true, entitlements: [giftRow("2026-01-10T17:00:00Z", END)] });
  await link(gift).click();
  await expect(gift).toHaveURL(/\/flock\/you\/membership$/);
  const none = await visit(browser, baseURL!, "/account", { signedIn: true, noPass: true });
  await expect(none.getByRole("button", { name: "Delete account" })).toBeVisible();
  await none.waitForTimeout(800);
  await expect(link(none)).toHaveCount(0);
});
