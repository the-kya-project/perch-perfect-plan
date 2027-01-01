// Beta invite codes (20270101170000_flock_beta_codes.sql) on a made-up phone and
// computer, with stand-ins for Stripe and Supabase and a made-up code. The
// database's own rules are in supabase/checks/flock_beta_codes_checks.sql. Here:
//   - a code is typed on the chapter step, on the cards, or on Membership;
//   - someone with one sees their free year, with no plan to choose and no card;
//   - a full, ended, paused or wrong code says so and offers the regular trial;
//   - nothing starts before the button, and then it's 12 months.
// Set SHOTS=<folder> to save pictures.
import { test, expect, type Browser, type Page } from "@playwright/test";
import { calls, CLEAR, shot, USER, visit, type Setup } from "./checkout-visit";
import { MOCK } from "./helpers";

const web = (baseURL: string) => { const u = new URL(baseURL); u.port = String(Number(u.port) + 1); return u.origin; };
const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
const made = async () => (await calls("/v1/subscriptions")).filter((c) => c.method === "POST").map((c) => c.body);
const SAVED = { use_id: "00000000-0000-4000-8000-0000000b0b01", months: 12, problem: null as string | null };
const SEASON = [{ trial_mode: "rolling", season_trial_months: 6, season_fixed_end: null, season_joins_until: "2099-01-01T00:00:00Z", standard_trial_days: 14, crew_in_season: true }];
const day = (d: Date) => d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "America/New_York" });
const inMonths = (n: number) => { const d = new Date(); d.setUTCMonth(d.getUTCMonth() + n); return d; };

/** What the app server hears from the database from now on. */
const server = (rpc: Record<string, unknown>, entitlements: Record<string, unknown>[] = []) => fetch(`${MOCK}/__override`, { method: "PUT", body: JSON.stringify({
  rpc: { flock_enabled: true, billing_trial_config: SEASON, billing_trial_context: CLEAR, billing_beta_hold: true, ...rpc },
  tables: { entitlements, billing_customers: [{ user_id: USER, stripe_customer_id: "cus_e2e" }], flock_profiles: [{ user_id: USER, display_name: "Robin", photo_path: null }] },
}) });

async function start(browser: Browser, baseURL: string, path: string, rpc: Record<string, unknown> = {}, o: Setup & { agreed?: boolean } = {}): Promise<Page> {
  const page = await visit(browser, baseURL, "/dashboard", { signedIn: true, noPass: true, ...o });
  await server(rpc, o.entitlements);
  const at = { agreed: !!o.agreed };
  const answer = (name: string, body: () => unknown) => page.route(`**/rest/v1/rpc/${name}`, async (r) => r.request().method() === "OPTIONS"
    ? r.fulfill({ status: 204, headers: cors })
    : r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(await body()) }));
  await answer("is_admin", () => false);
  await answer("flock_my_access", async () => {
    const member = !!o.entitlements || (await made()).length > 0;
    return [{ member_now: at.agreed && member, has_membership: member, agreed: at.agreed, is_admin: false, guidelines_version: "2026-12", opens_at: null, season_ends_at: null }];
  });
  await answer("flock_agree", () => { at.agreed = true; return "2026-12"; });
  await answer("flock_join", () => [{ result: o.entitlements ? "member" : "trial_needed" }]);
  await answer("flock_rescue_status", () => []);
  await page.route("**/rest/v1/regions**", (r) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify([{ slug: "texas", name: "Texas", states: ["TX"], sort_order: 1 }]) }));
  await page.goto(path);
  return page;
}
async function chapter(page: Page) {
  await page.getByRole("button", { name: "Choose" }).click();
  await page.getByRole("dialog").getByText("Texas").click();
  await page.getByTestId("join-adult").check();
  await page.getByTestId("join-submit").click();
}
async function type(page: Page) {
  await page.getByTestId("beta-open").click();
  await page.locator("input[data-testid=beta-code]").fill("made up 1");
  await page.getByRole("button", { name: "Use my code" }).click();
}

for (const desktop of [false, true]) {
  test(`${desktop ? "a computer" : "a phone"}: a code on the chapter step, then a free year with no plan to choose`, async ({ browser, baseURL }) => {
    const size = desktop ? "computer" : "phone";
    const page = await start(browser, web(baseURL!), "/flock/join", { flock_beta_save: [{ ok: true, state: "saved", reason: null, months: 12 }] }, { desktop });
    await expect(page.getByTestId("beta-open")).toContainText("Have an invite code?");
    await shot(page, `b1-${size}-chapter`);
    await page.getByTestId("beta-open").click();
    await shot(page, `b2-${size}-type-a-code`, false);
    await page.locator("input[data-testid=beta-code]").fill("made up 1");
    await server({ flock_beta_save: [{ ok: true, state: "saved", reason: null, months: 12 }], billing_beta_context: [SAVED] });
    await page.getByRole("button", { name: "Use my code" }).click();
    await expect(page.getByTestId("beta-saved")).toContainText("Your invite is saved");
    await shot(page, `b3-${size}-saved`);
    await chapter(page);

    const box = page.getByTestId("billing-beta");
    await expect(page.getByTestId("join-cards"), "no plan to choose").toHaveCount(0);
    await expect(box.getByTestId("join-confirm-line")).toContainText(`Your first year is free, until ${day(inMonths(12))}. You don't need a card`);
    await expect(box.getByTestId("join-confirm-line")).toContainText("To stay after that, it's $30 a month");
    await expect(box).toContainText("The Flock · 12 months free");
    await expect(box.getByRole("link", { name: "Terms of Use" })).toBeVisible();
    await shot(page, `b4-${size}-free-year`);
    expect(await made(), "nothing has started").toHaveLength(0);
    await box.getByRole("button", { name: "Start my free year" }).dblclick();
    await expect(page).toHaveURL(/\/flock(\/welcome)?$/);
    const subs = await made();
    expect(subs, "a double tap starts one").toHaveLength(1);
    expect(subs[0].items[0].price).toBe("price_monthly");
    expect(day(new Date(Number(subs[0].trial_end) * 1000))).toBe(day(inMonths(12)));
    expect(subs[0].trial_settings.end_behavior.missing_payment_method).toBe("pause");
  });
}

test("full, ended, paused or wrong: said kindly, with the free trial they can still have", async ({ browser, baseURL }) => {
  for (const [reason, says] of [["full", "Every spot for this invite has been taken."], ["ended", "This invite has ended."], ["paused", "This invite isn't open right now."], ["invalid", "We couldn't find that code. Check the spelling and try again."]] as const) {
    const page = await start(browser, web(baseURL!), "/flock/join", { flock_beta_save: [{ ok: false, state: null, reason, months: null }] }, { agreed: true });
    await expect(page.getByTestId("join-cards")).toBeVisible();
    if (reason === "full") await shot(page, "b5-phone-cards");
    await type(page);
    await expect(page.getByTestId("beta-problem")).toHaveText(`${says} You can still join with 6 months free. You don't need a card.`);
    await shot(page, `b6-phone-${reason}`, false);
    await page.getByRole("dialog").getByRole("button", { name: "Close" }).click();
    await expect(page.getByTestId("join-cards"), "the regular way in is still there").toBeVisible();
    await page.context().close();
  }
});

test("the last spot goes while they're reading: nothing starts, they're told, and the regular trial is offered", async ({ browser, baseURL }) => {
  const page = await start(browser, web(baseURL!), "/flock/join", { billing_beta_context: [SAVED] }, { agreed: true });
  await expect(page.getByRole("button", { name: "Start my free year" })).toBeVisible();
  await server({ billing_beta_context: [{ ...SAVED, problem: "full" }] });
  await page.getByRole("button", { name: "Start my free year" }).click();
  await expect(page.getByTestId("join-cards")).toBeVisible();
  await expect(page.getByTestId("beta-open")).toContainText("Every spot for this invite has been taken.");
  await expect(page.getByTestId("beta-open")).toContainText("You can still join with a free trial until");
  expect(await made()).toHaveLength(0);
  await shot(page, "b7-phone-just-missed");
});

test("a founder with a code: their $15 page, free for the year", async ({ browser, baseURL }) => {
  const page = await start(browser, web(baseURL!), "/flock/join", { billing_beta_context: [SAVED], billing_trial_context: [{ ...CLEAR[0], founding_price_open: true, founding_taken: 3 }] }, { agreed: true });
  await expect(page.getByTestId("beta-saved")).toBeVisible();
  await shot(page, "b8-phone-founder");
  await page.getByRole("button", { name: "Start my founding membership" }).click();
  await expect(page.getByTestId("join-confirm-line")).toContainText("at $15 a month");
  await expect(page.getByTestId("join-confirm-line")).toContainText(day(inMonths(12)));
  await page.getByTestId("join-confirm-start").click();
  await expect.poll(async () => (await made())[0]?.items[0].price).toBe("price_founding");
});

test("already on the 6-month trial: the code makes it a year, with nothing charged", async ({ browser, baseURL }) => {
  const at = (iso: string) => Math.floor(new Date(iso).getTime() / 1000);
  const END = "2099-07-10T17:00:00Z", YEAR = "2100-01-10T17:00:00Z";
  const row = (trialEnd: string) => ({ id: "e1", user_id: USER, plan: "monthly", source: "stripe", external_ref: "sub_1", status: "trialing", starts_at: "2026-01-10T17:00:00Z", current_period_end: trialEnd, trial_end: trialEnd, will_renew: true, has_payment_method: false });
  const sub = { id: "sub_1", object: "subscription", customer: "cus_e2e", status: "trialing", metadata: { supabase_user_id: USER }, trial_end: at(END), cancel_at_period_end: false, cancel_at: null, default_payment_method: null,
    items: { data: [{ id: "si_1", price: { id: "price_monthly", product: "prod_e2e" }, current_period_end: at(END) }] } };
  const due = [{ user_id: USER, use_id: SAVED.use_id, subscription_id: "sub_1", period_end: END, move_to: YEAR, held: false, own_end: END, added: "00:00:00", new_own_end: YEAR, new_added: "00:00:00" }];
  const page = await start(browser, baseURL!, "/flock/you/membership", { flock_beta_save: [{ ok: true, state: "used", reason: null, months: 12 }], billing_beta_time_due: due, billing_rescue_time_due: [], billing_gift_holds_due: [] }, { agreed: true, subs: [sub], entitlements: [row(END)] });
  await expect(page.getByTestId("beta-open")).toBeVisible();
  await shot(page, "b9-phone-trial-membership");
  await type(page);
  await expect(page.getByTestId("beta-done")).toBeVisible();
  await shot(page, "b10-phone-trial-done", false);
  expect((await calls("/v1/subscriptions/sub_1")).filter((c) => c.method === "POST").map((c) => c.body)).toEqual([{ trial_end: String(at(YEAR)), proration_behavior: "none", metadata: { beta_use: SAVED.use_id } }]);
});

test("the admin page: what's used and left, the last day, who used it, and editing", async ({ browser, baseURL }) => {
  const page = await visit(browser, baseURL!, "/dashboard", { signedIn: true, noPass: true });
  const saves: unknown[] = [];
  const answer = (name: string, body: unknown) => page.route(`**/rest/v1/rpc/${name}`, (r) => {
    if (r.request().method() === "POST" && name === "admin_beta_code_save") saves.push(r.request().postDataJSON());
    return r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
  });
  const code = { code_id: "c1", code: "MADEUP1", use_limit: 100, last_day: "2027-01-31", paused: false, months: 12, used: 2, ended: false, created_at: "2027-01-01T00:00:00Z" };
  await answer("is_admin", true);
  await answer("admin_beta_codes", [code, { ...code, code_id: "c2", code: "MADEUP2", paused: true, used: 0, use_limit: null, last_day: null }]);
  await answer("admin_beta_code_uses", [
    { use_id: "u1", account_name: "Robin Example", account_email: "robin@example.com", used_at: "2027-01-05T17:00:00Z", added_to: "join", free_until: "2028-01-05T17:00:00Z", founder: false, deleted: false },
    { use_id: "u2", account_name: null, account_email: null, used_at: "2027-01-06T17:00:00Z", added_to: "trial", free_until: null, founder: false, deleted: true },
  ]);
  await answer("admin_beta_code_save", "c1");
  await page.goto("/admin/codes");
  const card = page.getByTestId("code-card").first();
  await expect(card.getByTestId("code-spots")).toHaveText("2 of 100 used · 98 left");
  await expect(card).toContainText("Works through January 31, 2027, 11:59 pm Eastern");
  await card.getByTestId("code-people").click();
  await expect(card.getByTestId("code-uses")).toContainText("Joined Jan 5, 2027 · free until Jan 5, 2028");
  await expect(card.getByTestId("code-uses")).toContainText("Deleted account");
  await shot(page, "b11-phone-admin");
  await page.getByTestId("code-add").click();
  await page.locator("#code-code").fill("made up 3");
  await page.locator("#code-limit").fill("100");
  await page.locator("#code-last").fill("2027-01-31");
  await shot(page, "b12-phone-admin-add", false);
  await page.getByRole("button", { name: "Add code" }).click();
  await expect(page.getByTestId("code-sheet")).toHaveCount(0);
  expect(saves).toEqual([{ p_id: null, p_code: "MADEUP3", p_use_limit: 100, p_last_day: "2027-01-31", p_paused: false }]);
});
