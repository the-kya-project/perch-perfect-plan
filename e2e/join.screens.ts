// Joining on the website (backlog 1.25): chapter and 18+, both cards, the
// confirmation, then in. With stand-ins for Stripe and Supabase. What must hold:
//   - nothing starts before the confirmation is tapped, and then once;
//   - it names the real plan, trial length, end date and price;
//   - leaving partway comes back to the same step;
//   - founders and adopters skip the cards and get what they were promised;
//   - someone who has a membership can never start or change one here.
// Set SHOTS=<folder> to save pictures.
import { test, expect, type Browser, type Page } from "@playwright/test";
import { calls, CLEAR, shot, STRIPE, visit, type Setup } from "./checkout-visit";

const web = (baseURL: string) => { const u = new URL(baseURL); u.port = String(Number(u.port) + 1); return u.origin; };
const REGION = [{ slug: "texas", name: "Texas", states: ["TX"], sort_order: 1 }];
const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
const made = async () => (await calls("/v1/subscriptions")).filter((c) => c.method === "POST").map((c) => c.body);
const day = (n: number) => new Date(n * 1000).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "America/New_York" });

/** A regular (non-admin) account whose access follows what it does. */
async function join(browser: Browser, baseURL: string, path: string, o: Setup & { agreed?: boolean; member?: boolean; opensAt?: string } = {}): Promise<{ page: Page; rpcs: string[] }> {
  const page = await visit(browser, baseURL, "/dashboard", { signedIn: true, noPass: true, ...o });
  const at = { agreed: !!o.agreed }, rpcs: string[] = [];
  const answer = (name: string, body: (() => unknown)) => page.route(`**/rest/v1/rpc/${name}`, async (r) => {
    if (r.request().method() === "OPTIONS") return r.fulfill({ status: 204, headers: cors });
    rpcs.push(name);
    return r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(await body()) });
  });
  await answer("is_admin", () => false);
  await answer("flock_my_access", async () => {
    const member = !!o.member || (await made()).length > 0;
    return [{ member_now: at.agreed && member, has_membership: member, agreed: at.agreed, is_admin: false, guidelines_version: "2026-12", opens_at: o.opensAt ?? null, season_ends_at: null }];
  });
  await answer("flock_agree", () => { at.agreed = true; return "2026-12"; });
  await answer("flock_join", () => [{ result: o.member ? "member" : "trial_needed" }]);
  await answer("flock_rescue_status", () => []);
  await page.route("**/rest/v1/regions**", (r) => r.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(REGION) }));
  await page.goto(path);
  return { page, rpcs };
}
async function chapter(page: Page) {
  await page.getByRole("button", { name: "Choose" }).click();
  await page.getByRole("dialog").getByText("Texas").click();
  await page.getByTestId("join-adult").check();
  await page.getByTestId("join-submit").click();
}

for (const desktop of [false, true]) {
  test(`${desktop ? "a computer" : "a phone"}: chapter, both cards, the confirmation, then in`, async ({ browser, baseURL }) => {
    const size = desktop ? "computer" : "phone";
    const { page } = await join(browser, web(baseURL!), "/flock/join", { desktop });
    await expect(page.getByTestId("flock-join")).toBeVisible();
    await expect(page.getByRole("dialog"), "no pop-up").toHaveCount(0);
    await expect(page.getByTestId("join-rescue")).toContainText("Have a rescue code?");
    await expect(page.getByTestId("join-submit")).toHaveText("Continue");
    await shot(page, `j1-${size}-chapter`, false);
    await chapter(page);
    const flock = page.getByTestId("join-card-flock"), crew = page.getByTestId("join-card-crew");
    await expect(flock.getByTestId("join-price")).toHaveText("$25 a month");
    await expect(flock.getByTestId("join-trial")).toHaveText("Starts with a free trial");
    await expect(flock.getByTestId("join-billed")).toHaveText("$300 billed yearly after your trial");
    await expect(crew.getByTestId("join-billed")).toHaveText("$439.99 billed yearly after your trial");
    await expect(page.getByTestId("join-rescue"), "still here for an adopter").toBeVisible();
    await shot(page, `j2-${size}-cards`, desktop);
    await flock.getByTestId("join-yearly").click();
    await expect(flock.getByTestId("join-price")).toHaveText("$30 a month");
    await shot(page, `j3-${size}-cards-monthly`, false);
    // Leaving partway: the Community brings them back to the cards.
    await page.goto("/dashboard");
    await page.goto("/flock");
    await expect(page).toHaveURL(/\/flock\/join/);
    await expect(flock.getByTestId("join-price")).toHaveText("$25 a month");
    expect(await made(), "nothing has started").toHaveLength(0);

    await flock.getByTestId("join-yearly").click();
    await flock.getByTestId("join-button").click();
    const sheet = page.getByTestId("join-confirm");
    await expect(page.getByRole("dialog").getByRole("heading")).toHaveText("Start your free trial?");
    await expect(page.getByTestId("join-confirm-line")).toContainText("To continue after that at $30 a month, add a card before your trial ends. Without one, your membership will pause.");
    await expect(page.getByTestId("join-confirm-plan")).toHaveText("The Flock, monthly · 6 months free");
    await shot(page, `j4-${size}-confirm`, false);
    await page.getByTestId("join-confirm-not-now").click();
    await expect(sheet).toHaveCount(0);
    expect(await made(), "still nothing").toHaveLength(0);

    await flock.getByTestId("join-button").click();
    const line = await page.getByTestId("join-confirm-line").innerText();
    await page.getByTestId("join-confirm-start").dblclick();
    await expect(page).toHaveURL(/\/flock(\/welcome)?$/);
    const subs = await made();
    expect(subs, "a double tap starts one").toHaveLength(1);
    expect(subs[0].items[0].price).toBe("price_monthly");
    expect(subs[0].default_payment_method, "no card is asked for").toBeUndefined();
    expect(line).toContain(`The Flock is free until ${day(Number(subs[0].trial_end))}, and nothing is due today.`);
  });
}

test("Kya's Crew, yearly, with 14 days: the confirmation says so", async ({ browser, baseURL }) => {
  const config = [{ trial_mode: "rolling", season_trial_months: 6, season_fixed_end: null, season_joins_until: null, standard_trial_days: 14, crew_in_season: true }];
  const { page } = await join(browser, web(baseURL!), "/flock/join", { agreed: true, rpc: { billing_trial_config: config } });
  await page.getByTestId("join-card-crew").getByTestId("join-button").click();
  await expect(page.getByTestId("join-confirm-plan")).toHaveText("Kya's Crew, yearly · 14 days free");
  await expect(page.getByTestId("join-confirm-line")).toContainText("Kya's Crew is free until ");
  await expect(page.getByTestId("join-confirm-line")).toContainText("at $439.99 a year");
  await shot(page, "j5-phone-confirm-crew-14-days", false);
});

test("a founder and an approved adopter skip the cards and get what they were promised", async ({ browser, baseURL }) => {
  const founder = (await join(browser, web(baseURL!), "/flock/join", { rpc: { billing_trial_context: [{ ...CLEAR[0], founding_price_open: true, founding_taken: 3 }] } })).page;
  await chapter(founder);
  await founder.getByRole("button", { name: "Start my founding membership" }).click();
  await expect(founder.getByRole("dialog").getByRole("heading")).toHaveText("Start your founding membership?");
  await expect(founder.getByTestId("join-confirm-line")).toContainText("at $15 a month");
  await expect(founder.getByTestId("join-cards")).toHaveCount(0);
  expect(await made()).toHaveLength(0);
  await shot(founder, "j6-phone-founder", false);
  await founder.getByTestId("join-confirm-start").click();
  await expect.poll(async () => (await made())[0]?.items[0].price).toBe("price_founding");

  const adopter = (await join(browser, web(baseURL!), "/flock/join", { rpc: { billing_trial_context: [{ ...CLEAR[0], rescue_redemption_id: "00000000-0000-4000-8000-00000000a1b1", rescue_months: 6 }] } })).page;
  await chapter(adopter);
  await adopter.getByRole("button", { name: "Start my free trial" }).click();
  await expect(adopter.getByRole("dialog").getByRole("heading")).toHaveText("Start your free trial?");
  await expect(adopter.getByTestId("join-confirm-plan")).toContainText("12 months free");
  await expect(adopter.getByTestId("join-confirm-rescue")).toHaveText("This is your free trial of 6 months, with 6 months added for your rescue adoption.");
  await expect(adopter.getByTestId("join-cards")).toHaveCount(0);
  expect(await made()).toHaveLength(0);
  await shot(adopter, "j7-phone-adopter", false);
});

test("a founder on their confirmation page, opening day still ahead: Join the Flock leads to their founding membership", async ({ browser, baseURL }) => {
  const { page } = await join(browser, web(baseURL!), "/dashboard", { opensAt: "2099-01-31T05:00:00Z", rpc: { billing_trial_context: [{ ...CLEAR[0], founding_price_open: true, founding_taken: 3 }] } });
  await page.route("**/rest/v1/founding_claims**", (r) => r.fulfill({ status: 200, contentType: "application/json", headers: cors,
    body: JSON.stringify((r.request().headers().accept ?? "").includes("vnd.pgrst.object") ? { spot_number: 7, region_slug: "texas" } : [{ spot_number: 7, region_slug: "texas" }]) }));
  await page.goto("/founding");
  await expect(page.getByTestId("founding-next")).toContainText("so you can join now");
  await shot(page, "j10-phone-founding-confirmation");
  await page.getByRole("button", { name: "Join the Flock" }).click();
  await expect(page).toHaveURL(/\/flock\/join\?source=founding/);
  await page.getByTestId("join-adult").check();
  await page.getByTestId("join-submit").click();
  await expect(page.getByRole("button", { name: "Start my founding membership" })).toBeVisible();
  expect(await made(), "nothing has started").toHaveLength(0);
});

test("a founder whose price can't be read: a clear message, never a blank price, and nothing starts", async ({ browser, baseURL }) => {
  const founding = { billing_trial_context: [{ ...CLEAR[0], founding_price_open: true, founding_taken: 3 }] };
  // A link that names a plan must not open the confirmation over it either.
  for (const path of ["/flock/join", "/flock/join?plan=monthly", "/flock/you/membership"]) {
    const { page } = await join(browser, web(baseURL!), path, { agreed: true, rpc: founding, missingPrices: ["price_founding"] });
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("We can't show your founding price right now");
    await expect(page.getByTestId("billing-founding-missing")).toContainText("Try again in a moment.");
    await expect(page.getByTestId("billing-screen")).not.toContainText(/Keep your|\/mo|first charge/);
    await expect(page.getByRole("button", { name: "Start my founding membership" })).toHaveCount(0);
    await expect(page.getByTestId("join-confirm")).toHaveCount(0);
    expect(await made()).toHaveLength(0);
    if (path === "/flock/join") {
      await shot(page, "j8-phone-founder-no-price", false);
      // The price is back: Try again brings up the founding screen.
      await fetch(`${STRIPE}/__reset`, { method: "PUT", body: "{}" });
      await page.getByRole("button", { name: "Try again" }).click();
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("You helped start this. Keep your $15.");
      await expect(page.getByTestId("billing-founding")).toContainText("$15/mo");
      await expect(page.getByTestId("billing-screen")).toContainText("your first charge of $15, then monthly");
    }
    await page.context().close();
  }
  // Everyone else's prices are unaffected.
  const { page } = await join(browser, web(baseURL!), "/flock/join", { agreed: true, missingPrices: ["price_founding"] });
  await expect(page.getByTestId("join-card-flock").getByTestId("join-price")).toHaveText("$25 a month");
});

test("someone in Kya's Crew who hasn't chosen a chapter: Go to the community, and nothing about their membership changes", async ({ browser, baseURL }) => {
  const { page, rpcs } = await join(browser, web(baseURL!), "/flock/join", { member: true });
  await expect(page.getByRole("heading", { name: "Before you go in" })).toBeVisible();
  await expect(page.getByTestId("join-submit")).toHaveText("Go to the community");
  await shot(page, "j8-phone-go-to-community", false);
  await chapter(page);
  await expect(page).toHaveURL(/\/flock(\/welcome)?$/);
  expect(rpcs).toContain("flock_agree");
  expect((await calls("/v1/subscriptions")).filter((c) => c.method !== "GET")).toHaveLength(0);
  await expect(page.getByTestId("join-cards")).toHaveCount(0);
});

test("the cards on Membership send someone with no chapter to choose one first, then back to their choice", async ({ browser, baseURL }) => {
  const { page } = await join(browser, web(baseURL!), "/flock/you/membership");
  await page.getByTestId("join-card-crew").getByTestId("join-button").click();
  await expect(page).toHaveURL(/\/flock\/join\?plan=crew_annual/);
  expect(await made()).toHaveLength(0);
  await chapter(page);
  await expect(page.getByTestId("join-confirm-line")).toContainText("at $439.99 a year");
});

test("the chapter check won't load: a message with Try again, and no trial can start", async ({ browser, baseURL }) => {
  for (const [origin, cards] of [[web(baseURL!), true], [baseURL!, false]] as const) {
    const { page } = await join(browser, origin, "/dashboard");
    let down = false;
    await page.route("**/rest/v1/rpc/flock_my_access", (r) => (down && r.request().method() !== "OPTIONS"
      ? r.fulfill({ status: 500, contentType: "application/json", headers: cors, body: "{}" }) : r.fallback()));
    await page.goto("/flock/you/membership");
    const start = cards ? page.getByTestId("join-card-flock").getByTestId("join-button") : page.getByRole("button", { name: "Start my free trial" });
    await expect(start).toBeVisible();
    down = true;
    await start.click();
    await expect(page.getByRole("dialog").getByRole("heading")).toHaveText("We couldn't check your chapter");
    await expect(page.getByTestId("chapter-unread")).toContainText("Nothing has started.");
    if (cards) await shot(page, "j9-phone-chapter-unread", false);
    // Still down: it says so again, and never goes on to the confirmation.
    await page.getByTestId("chapter-retry").click();
    await expect(page.getByTestId("chapter-retry")).toBeEnabled();
    await expect(page.getByTestId("join-confirm")).toHaveCount(0);
    expect(await made()).toHaveLength(0);
    // Back: they're asked for a chapter first.
    down = false;
    await page.getByTestId("chapter-retry").click();
    await expect(page).toHaveURL(/\/flock\/join\?plan=/);
    await expect(page.getByTestId("join-submit")).toBeVisible();
    expect(await made()).toHaveLength(0);
    await page.context().close();
  }
});

test("a link with a code: said when it works, and when it doesn't", async ({ browser, baseURL }) => {
  const { page } = await join(browser, web(baseURL!), "/flock/join?plan=monthly&promo=KIWI", { agreed: true });
  await expect(page.getByTestId("join-confirm-promo")).toHaveText("Your code KIWI comes off that price.");
  await page.goto("/flock/join?plan=monthly&promo=NOPE");
  await expect(page.getByTestId("join-confirm-promo")).toHaveText("The code NOPE isn't working, so it won't be used.");
});

test("the cards switched off, as they are now: the older plan screen, with the same confirmation", async ({ browser, baseURL }) => {
  const { page } = await join(browser, baseURL!, "/flock/join", { agreed: true });
  await page.getByRole("button", { name: "Start my free trial" }).click();
  await expect(page.getByTestId("join-confirm-line")).toContainText("nothing is due today");
  expect(await made()).toHaveLength(0);
});
