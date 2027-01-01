/**
 * Our own checkout page (backlog 1.25 step 3): what's due and when, discount
 * codes, declined cards, and starting and finishing a membership with a
 * stand-in Stripe. Nothing here reaches Stripe or a database; the one-time
 * code's table is pinned by supabase/checks/web_signin_links_checks.sql.
 *
 *   npm run test:checkout
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { applePayRecurring, checkoutLink, checkoutMode, codeFromHash, payProblem, planFor, promoFits, termsFor, type Discount, type PromoLike } from "@/lib/checkout";
import { finishCheckout, hasBeenMember, prepareCheckout, quote, type CheckoutDeps, type FoundPromo, type SetupLike, type StripeSub } from "@/lib/checkoutStart";
import { DEFAULT_TRIAL_SETTINGS } from "@/lib/billingTrials";
import { buildJoinedEmail } from "@/lib/billingEmails";
import { keepsFoundingPrice } from "@/lib/billing";
import { founderPortal, trialPortal } from "@/lib/founderPortal";
import { webJoinCards } from "@/lib/joinCards";
import { keepChange, keepMembership, lookToKeep, type KeepDeps } from "@/lib/keepMembership";
import { cardBrand, currentSub, describeSub, endedOn, openPortal, type AccountSub, type PortalDeps } from "@/lib/yourAccount";

let passed = 0;
async function check(name: string, fn: () => void | Promise<void>) {
  try { await fn(); passed++; console.log(`  ok  ${name}`); } catch (e) { process.exitCode = 1; console.error(`FAIL  ${name}\n      ${(e as Error).message}`); }
}

const NOW = new Date("2027-01-15T12:00:00Z");
const TRIAL = { trial: { kind: "months", count: 6 } as const, trialEnd: "2027-07-15T12:00:00Z" };
const NONE = { trial: null, trialEnd: null };
const off = (over: Partial<Discount>): Discount => ({ code: "KIWI", percentOff: null, amountOffCents: null, duration: "once", months: null, ...over });
const code = (discount: Discount, over: Partial<PromoLike> = {}): FoundPromo => ({ id: "promo_1", code: discount.code, firstTimeOnly: false, minimumCents: null, customer: null, products: null, currency: null, discount, ...over });

console.log("the address");
await check("the code rides after the #, and nothing else reads as one", () => {
  const c = "a".repeat(43);
  assert.equal(checkoutLink("https://app.example", c), `https://app.example/checkout#${c}`);
  assert.equal(codeFromHash(`#${c}`), c);
  for (const bad of ["", "#", `#${c}x`, "#access_token=x", `#${"a".repeat(42)}!`]) assert.equal(codeFromHash(bad), null, bad);
});

console.log("what's due");
await check("a free trial: nothing today, the full price after", () => {
  const t = termsFor({ priceCents: 30000, discount: null, ...TRIAL, now: NOW });
  assert.deepEqual([t.dueTodayCents, t.firstCents, t.offCents, t.stays], [0, 30000, 0, true]);
  assert.equal(checkoutMode(t.dueTodayCents), "setup");
});
await check("no trial: the price is due today", () => {
  const t = termsFor({ priceCents: 4500, discount: null, ...NONE, now: NOW });
  assert.deepEqual([t.dueTodayCents, t.firstCents], [4500, 4500]);
  assert.equal(checkoutMode(t.dueTodayCents), "payment");
});
await check("discounts: percent and amount, once and forever, never below zero", () => {
  const at = (d: Discount, t: typeof TRIAL | typeof NONE = NONE) => termsFor({ priceCents: 30000, discount: d, ...t, now: NOW });
  assert.deepEqual([at(off({ percentOff: 20 })).dueTodayCents, at(off({ percentOff: 20 })).stays], [24000, false]);
  assert.deepEqual([at(off({ percentOff: 20, duration: "forever" })).firstCents, at(off({ percentOff: 20, duration: "forever" })).stays], [24000, true]);
  assert.equal(at(off({ amountOffCents: 50000 })).dueTodayCents, 0);
  assert.deepEqual([at(off({ percentOff: 20 }), TRIAL).dueTodayCents, at(off({ percentOff: 20 }), TRIAL).firstCents], [0, 24000]);
  assert.equal(termsFor({ priceCents: 43900, discount: off({ percentOff: 15 }), ...NONE }).firstCents, 37315);
});
await check("a code that runs out during the free months takes nothing off, so it's turned down", () => {
  const three = off({ percentOff: 50, duration: "repeating", months: 3 });
  assert.equal(termsFor({ priceCents: 3000, discount: three, ...TRIAL, now: NOW }).offCents, 0);
  assert.equal(termsFor({ priceCents: 3000, discount: { ...three, months: 9 }, ...TRIAL, now: NOW }).offCents, 1500);
  assert.equal(promoFits(code(three), { priceCents: 3000, product: "p", customer: null, returning: false, ...TRIAL, now: NOW }), false);
});
await check("a code's own limits", () => {
  const ctx = { priceCents: 3000, product: "prod_flock", customer: "cus_1", returning: true, ...NONE, now: NOW };
  const d = off({ percentOff: 10 });
  assert.equal(promoFits(code(d), ctx), true);
  assert.equal(promoFits(code(d, { firstTimeOnly: true }), ctx), false);
  assert.equal(promoFits(code(d, { minimumCents: 10000 }), ctx), false);
  assert.equal(promoFits(code(d, { customer: "cus_2" }), ctx), false);
  assert.equal(promoFits(code(d, { products: ["prod_crew"] }), ctx), false);
  assert.equal(promoFits(code(d, { products: ["prod_flock"] }), ctx), true);
  assert.equal(promoFits(code(off({ amountOffCents: 500 }), { currency: "eur" }), ctx), false);
});
await check("Apple Pay's own sheet says what the page says", () => {
  const base = { period: "yearly" as const, label: "x", trialLabel: "Free trial", managementURL: "https://a.example" };
  const free = applePayRecurring({ ...base, terms: termsFor({ priceCents: 30000, discount: null, ...TRIAL, now: NOW }), trialEnd: TRIAL.trialEnd });
  assert.equal(free.trialBilling?.amount, 0);
  assert.deepEqual([free.regularBilling.amount, free.regularBilling.recurringPaymentIntervalUnit], [30000, "year"]);
  assert.equal(free.regularBilling.recurringPaymentStartDate?.toISOString(), "2027-07-15T12:00:00.000Z");
  const paid = applePayRecurring({ ...base, period: "monthly", terms: termsFor({ priceCents: 3000, discount: null, ...NONE }), trialEnd: null });
  assert.equal("trialBilling" in paid, false);
  assert.equal(paid.regularBilling.recurringPaymentIntervalUnit, "month");
});

console.log("a payment that didn't go through");
await check("each reason has its words; a lost, stolen or suspicious card reads as an ordinary decline", () => {
  const card = (decline_code: string) => payProblem({ type: "card_error", code: "card_declined", decline_code });
  assert.equal(card("insufficient_funds"), "funds");
  for (const c of ["lost_card", "stolen_card", "fraudulent", "pickup_card", "merchant_blacklist", "generic_decline"]) assert.equal(card(c), "declined", c);
  assert.equal(payProblem({ type: "card_error", code: "expired_card" }), "expired");
  assert.equal(payProblem({ type: "card_error", code: "incorrect_cvc" }), "cvc");
  assert.equal(payProblem({ type: "card_error", code: "incorrect_zip" }), "postcode");
  assert.equal(payProblem({ type: "invalid_request_error", code: "setup_intent_authentication_failure" }), "bank_check");
  assert.equal(payProblem({ type: "validation_error", code: "incomplete_number" }), "check_fields");
  assert.equal(payProblem({ type: "api_connection_error" }), "try_again");
  assert.equal(payProblem(null), "try_again");
});

// ── A stand-in Stripe ───────────────────────────────────────────────────────
type World = {
  subs: StripeSub[]; setups: SetupLike[]; rows: { status: string; current_period_end: string | null }[]; recorded: string[]; canceled: string[];
  created: { params: any; key: string }[]; customer: string | null; blocked: "store_member" | "held" | null; barred: boolean; promo: FoundPromo | null; prices: Record<string, number | undefined>;
};
function world(over: Partial<World> = {}): World & { deps: CheckoutDeps } {
  const w: World = {
    subs: [], setups: [], rows: [], recorded: [], canceled: [], created: [], customer: null, blocked: null, barred: false, promo: null,
    prices: { annual: 30000, monthly: 3000, crew_annual: 43900, crew_monthly: 4500 }, ...over,
  };
  const byKey = new Map<string, StripeSub>();
  const deps: CheckoutDeps = {
    barred: async () => w.barred, blocked: async () => w.blocked, stripeRows: async () => w.rows as any,
    trialContext: async () => ({ settings: { ...DEFAULT_TRIAL_SETTINGS, seasonJoinsUntil: "2099-01-01T00:00:00Z" }, rescueMonths: null, coveredUntil: null }),
    price: async (plan) => (w.prices[plan] ? { id: `price_${plan}`, cents: w.prices[plan]!, product: "prod_1" } : null),
    planOf: (id) => (id?.startsWith("price_") ? id.slice(6) : null),
    findPromo: async (c) => (w.promo?.code === c ? w.promo : null),
    existingCustomer: async () => w.customer,
    customerFor: async () => (w.customer = "cus_1"),
    customerSubscriptions: async () => [...w.subs],
    createSetup: async ({ customer, metadata }) => {
      const id = `seti_${w.setups.length + 1}`;
      w.setups.push({ id, status: "requires_payment_method", created: NOW.getTime() / 1000, customer, paymentMethod: null, metadata });
      return { id, clientSecret: `${id}_secret` };
    },
    readSetup: async (id) => w.setups.find((s) => s.id === id)!,
    createSubscription: async (params: any, key) => {
      w.created.push({ params, key });
      const same = byKey.get(key);
      if (same) return { sub: same, clientSecret: "cs" };
      const sub = { id: `sub_${w.subs.length + 1}`, customer: params.customer, status: params.payment_behavior ? "incomplete" : params.trial_end ? "trialing" : "active", metadata: params.metadata, trial_end: params.trial_end ?? null, created: NOW.getTime() / 1000, items: { data: [{ price: { id: params.items[0].price, product: "prod_1" } }] } } as unknown as StripeSub;
      byKey.set(key, sub); w.subs.push(sub);
      return { sub, clientSecret: "cs" };
    },
    readSubscription: async (id) => w.subs.find((s) => s.id === id)!,
    cancel: async (id) => { w.canceled.push(id); w.subs.find((s) => s.id === id)!.status = "incomplete_expired" as any; },
    recordRow: async (sub) => { w.recorded.push(sub.id); },
    now: () => NOW,
  };
  return Object.assign(w, { deps });
}
const U = "user-1";
const start = (w: { deps: CheckoutDeps }, over = {}) => prepareCheckout(w.deps, { userId: U, membership: "flock", period: "yearly", code: null, expectCents: 0, ...over });
const accept = (w: World, id: string) => Object.assign(w.setups.find((s) => s.id === id)!, { status: "succeeded", paymentMethod: "pm_1" });
const canceled = (id: string) => ({ id, status: "canceled", customer: "cus_1", metadata: {}, trial_end: 1 }) as unknown as StripeSub;

console.log("with a free trial");
await check("nothing exists until the card is accepted; then one trial, with the card on it", async () => {
  const w = world();
  const s = await start(w);
  assert.ok(s.ok && s.mode === "setup");
  assert.equal(w.subs.length, 0, "tapping the button starts no membership");
  assert.deepEqual(await finishCheckout(w.deps, { userId: U, reference: s.reference }), { ok: false, reason: "not_paid" });
  assert.equal(w.subs.length, 0);
  accept(w, s.reference);
  const f = await finishCheckout(w.deps, { userId: U, reference: s.reference });
  assert.ok(f.ok, JSON.stringify(f));
  assert.deepEqual([f.membership, f.period, f.terms.dueTodayCents, f.terms.firstCents, f.terms.trial], ["flock", "yearly", 0, 30000, { kind: "months", count: 6 }]);
  const p = w.created[0].params;
  assert.equal(p.default_payment_method, "pm_1");
  assert.equal(p.items[0].price, "price_annual");
  assert.equal(new Date(p.trial_end * 1000).toISOString(), "2027-07-15T12:00:00.000Z");
  assert.equal(p.metadata.kind, "flock_billing", "the webhook knows it");
  assert.deepEqual(w.recorded, ["sub_1"], "the app sees it at once");
});
await check("someone who has since switched plan sees the plan they're on, not the one they joined on", async () => {
  const w = world();
  const s = await start(w); assert.ok(s.ok); accept(w, s.reference);
  await finishCheckout(w.deps, { userId: U, reference: s.reference });
  w.subs[0].items.data[0].price.id = "price_crew_annual"; // Stripe's page changes the price and leaves its label.
  assert.equal(w.subs[0].metadata?.plan, "annual");
  const f = await finishCheckout(w.deps, { userId: U, reference: s.reference });
  assert.deepEqual(f.ok && [f.membership, f.period, f.terms.firstCents], ["crew", "yearly", 43900]);
});
await check("asking twice, or two tabs at once, makes one membership", async () => {
  const w = world();
  const s = await start(w); assert.ok(s.ok); accept(w, s.reference);
  await finishCheckout(w.deps, { userId: U, reference: s.reference });
  const again = await finishCheckout(w.deps, { userId: U, reference: s.reference });
  assert.ok(again.ok);
  assert.deepEqual([w.subs.length, again.ok && again.terms.dueTodayCents, again.ok && again.trialEnd], [1, 0, "2027-07-15T12:00:00.000Z"]);
  const two = world();
  const [a, b] = [await start(two), await start(two, { period: "monthly" })];
  assert.ok(a.ok && b.ok); accept(two, a.reference); accept(two, b.reference);
  await Promise.all([finishCheckout(two.deps, { userId: U, reference: a.reference }), finishCheckout(two.deps, { userId: U, reference: b.reference })]);
  assert.equal(new Set(two.created.map((c) => c.key)).size <= 1, true, "Stripe is asked with one key, so it makes one");
  assert.equal(two.subs.length, 1);
});
await check("someone else's saved card, or one from another page, finishes nothing", async () => {
  const w = world();
  const s = await start(w); assert.ok(s.ok); accept(w, s.reference);
  assert.deepEqual(await finishCheckout(w.deps, { userId: "user-2", reference: s.reference }), { ok: false, reason: "error" });
  w.setups[0].customer = "cus_other";
  assert.deepEqual(await finishCheckout(w.deps, { userId: U, reference: s.reference }), { ok: false, reason: "error" });
  assert.equal(w.subs.length, 0);
});

console.log("someone who has been a member before");
await check("no free months: the price today, and access only once it's paid", async () => {
  const w = world({ customer: "cus_1", subs: [canceled("sub_old")] });
  assert.deepEqual(await start(w), { ok: false, reason: "price_changed" }, "a page still promising $0 starts nothing");
  const s = await start(w, { expectCents: 30000 });
  assert.ok(s.ok && s.mode === "payment");
  const p = w.created[0].params;
  assert.equal(p.payment_behavior, "default_incomplete");
  assert.equal("trial_end" in p, false);
  assert.deepEqual(await finishCheckout(w.deps, { userId: U, reference: s.reference }), { ok: false, reason: "not_paid" });
  assert.deepEqual(w.recorded, []);
  w.subs[1].status = "active";
  const f = await finishCheckout(w.deps, { userId: U, reference: s.reference });
  assert.ok(f.ok && f.terms.trial === null && f.terms.firstCents === 30000);
  assert.deepEqual(w.recorded, [s.reference]);
});
await check("after a declined card, the first try is dropped before a second starts", async () => {
  const w = world({ customer: "cus_1", subs: [canceled("sub_old")] });
  const a = await start(w, { expectCents: 30000 }); const b = await start(w, { expectCents: 3000, period: "monthly" });
  assert.ok(a.ok && b.ok);
  assert.deepEqual(w.canceled, [a.reference]);
  assert.equal(w.subs.filter((s) => s.status === "incomplete").length, 1);
});
await check("an unfinished checkout doesn't use up the free trial; a membership that ended does", () => {
  assert.equal(hasBeenMember(0, [{ status: "incomplete" }, { status: "incomplete_expired" }]), false);
  assert.equal(hasBeenMember(0, [{ status: "canceled" }]), true);
  assert.equal(hasBeenMember(1, []), true);
});

console.log("nobody pays twice");
await check("members, Apple and Google members, founders and gifts, and removed accounts start nothing", async () => {
  const live = { status: "active", current_period_end: "2099-01-01T00:00:00Z" };
  for (const [over, reason] of [
    [{ rows: [live] }, "member"], [{ rows: [{ status: "paused", current_period_end: null }] }, "member"],
    [{ customer: "cus_1", subs: [{ ...canceled("s"), status: "trialing" } as StripeSub] }, "member"],
    [{ blocked: "store_member" }, "store_member"], [{ blocked: "held" }, "held"], [{ barred: true }, "removed"],
  ] as [Partial<World>, string][]) {
    const w = world(over);
    assert.deepEqual(await start(w), { ok: false, reason }, reason);
    assert.equal(w.setups.length + w.created.length, 0);
  }
});
await check("joining with Apple while the page is open stops it at the last step too", async () => {
  const w = world();
  const s = await start(w); assert.ok(s.ok); accept(w, s.reference);
  w.blocked = "store_member";
  assert.deepEqual(await finishCheckout(w.deps, { userId: U, reference: s.reference }), { ok: false, reason: "store_member" });
  assert.equal(w.subs.length, 0);
});

console.log("codes and prices");
await check("a code goes on the membership; a wrong one starts nothing", async () => {
  const w = world({ promo: code(off({ percentOff: 20, code: "KIWI" })) });
  assert.deepEqual(await start(w, { code: "NOPE" }), { ok: false, reason: "bad_promo" });
  const s = await start(w, { code: "KIWI" }); assert.ok(s.ok); accept(w, s.reference);
  const f = await finishCheckout(w.deps, { userId: U, reference: s.reference });
  assert.ok(f.ok && f.terms.firstCents === 24000 && !f.terms.stays);
  assert.deepEqual(w.created[0].params.discounts, [{ promotion_code: "promo_1" }]);
});
await check("a plan with no price here can't be bought, and Crew has its own", async () => {
  const w = world(); w.prices.crew_annual = undefined;
  assert.deepEqual(await start(w, { membership: "crew" }), { ok: false, reason: "unavailable" });
  const q = await quote(w.deps, { plan: planFor("crew", "monthly"), code: null, returning: true, customer: null });
  assert.ok(q.ok && q.terms.dueTodayCents === 4500);
});

console.log("your account");
const PRICES = { founding: "price_f", monthly: "price_m", annual: "price_a", crew_annual: "price_c", retiredCrewAnnual: ["price_c_old"] };
const END = Date.parse("2027-07-15T12:00:00Z") / 1000;
const asub = (over: Record<string, unknown> = {}, price = "price_a") => ({
  id: "sub_1", customer: "cus_1", status: "trialing", created: 10, trial_end: END, default_payment_method: "pm_1",
  items: { data: [{ current_period_end: END, price: { id: price, product: "prod_1" } }] }, ...over,
}) as unknown as AccountSub;
const facts = (s: AccountSub) => describeSub(s, PRICES, { nextCents: 30000, card: null, receipts: [] })!;
await check("the membership that counts: never an unfinished, ended or unrelated one", () => {
  const live = asub({ id: "sub_live" });
  assert.equal(currentSub([asub({ status: "incomplete", created: 99 }), asub({ status: "canceled", created: 98 }), asub({ id: "x", created: 97 }, "price_other"), live], PRICES), live);
  assert.equal(currentSub([], PRICES), null);
  assert.equal(endedOn([asub({ status: "canceled", ended_at: 100 }), asub({ status: "canceled", ended_at: 200 }), asub({ status: "incomplete_expired", ended_at: 900 })]), new Date(200_000).toISOString());
  assert.equal(endedOn([asub({ status: "incomplete_expired" })]), null, "never having paid isn't a membership that ended");
  assert.equal(facts(asub({}, "price_c_old")).plan, "crew_annual", "the old Crew price still counts");
});
await check("canceled: no next payment and no plan change, just the day it ends", () => {
  const e = facts(asub({ cancel_at_period_end: true }));
  assert.deepEqual([e.ending, e.nextCents, e.canChangePlan, e.date], [true, null, false, "2027-07-15T12:00:00.000Z"]);
  assert.deepEqual([facts(asub()).ending, facts(asub()).nextCents, facts(asub()).canChangePlan], [false, 30000, true]);
  assert.equal(facts(asub({}, "price_f")).canChangePlan, false, "a founder isn't led away from their price");
  assert.equal(facts(asub({ status: "paused" })).date, null);
});
const opened: any[] = [];
const portal = (over: Partial<PortalDeps> = {}): PortalDeps => {
  opened.length = 0;
  return { barred: async () => false, existingCustomer: async () => "cus_1", customerSubscriptions: async () => [asub()], settings: async () => ({ id: "bpc_1", planChanges: true, keepsTrial: true }), founderPage: async () => "bpc_founders", trialPage: async () => "bpc_trials", open: async (p) => { opened.push(p); return "https://stripe"; }, ...over };
};
const go = (d: PortalDeps, what: "card" | "plan" | "cancel") => openPortal(d, { what, prices: PRICES, locale: "en", returnUrl: "https://app/your-account?back=1" });
await check("changing plan never ends a free trial early", async () => {
  assert.ok((await go(portal(), "plan")).ok);
  assert.equal(opened[0].configuration, "bpc_1", "opened with the settings that were checked");
  for (const settings of [{ id: "b", planChanges: true, keepsTrial: false }, { id: "b", planChanges: false, keepsTrial: true }, null]) {
    assert.deepEqual(await go(portal({ settings: async () => settings }), "plan"), { ok: false, reason: "plan_off" });
    assert.equal(opened.length, 0);
  }
  const paying = portal({ settings: async () => ({ id: "b", planChanges: true, keepsTrial: false }), customerSubscriptions: async () => [asub({ status: "active", trial_end: null })] });
  assert.ok((await go(paying, "plan")).ok, "no trial to lose");
  assert.deepEqual(await go(portal({ customerSubscriptions: async () => [asub({}, "price_f")] }), "plan"), { ok: false, reason: "plan_off" });
});
await check("canceling and changing a card always open, even if Stripe turns the shortcut down", async () => {
  for (const what of ["cancel", "card"] as const) {
    const d = portal();
    const open = d.open;
    d.open = async (p) => { if (p.flow_data) { opened.push(p); throw new Error("no such flow"); } return open(p); };
    assert.ok((await go(d, what)).ok, what);
    assert.deepEqual(opened.map((o) => !!o.flow_data), [true, false]);
  }
  assert.deepEqual(await go(portal({ customerSubscriptions: async () => [] }), "cancel"), { ok: false, reason: "nothing" });
  assert.deepEqual(await go(portal({ barred: async () => true }), "card"), { ok: false, reason: "removed" });
  assert.equal(cardBrand("amex"), "American Express");
});

await check("a founder never reaches a page that switches plans, even when Stripe turns the shortcut down", async () => {
  const founder = async () => [asub({}, "price_f")];
  for (const what of ["cancel", "card"] as const) {
    const refuse = (over: Partial<PortalDeps> = {}) => portal({ customerSubscriptions: founder, open: async (p) => { opened.push(p); if (p.flow_data) throw new Error("no such flow"); return "https://stripe"; }, ...over });
    assert.ok((await go(refuse(), what)).ok, what);
    assert.deepEqual(opened.map((o) => [!!o.flow_data, o.configuration]), [[true, "bpc_1"], [false, "bpc_founders"]]);
    // Without the founders' page, an error they can retry: never the usual page.
    assert.deepEqual(await go(refuse({ founderPage: async () => { throw new Error("down"); } }), what), { ok: false, reason: "error" });
    assert.equal(opened.filter((o) => !o.flow_data).length, 0);
  }
});
const features = (over: object = {}) => ({
  customer_update: { enabled: false, allowed_updates: [] }, invoice_history: { enabled: true }, payment_method_update: { enabled: true },
  subscription_cancel: { enabled: true, mode: "at_period_end", proration_behavior: "none", cancellation_reason: { enabled: true, options: ["other"] } },
  subscription_update: { enabled: true, products: [{ product: "prod_1", prices: ["price_m"] }] }, ...over,
});
const USUAL = { id: "bpc_1", is_default: true, metadata: {}, features: features() };
const configurations = (data: any[]) => {
  const asked: any[] = [];
  const saved = (id: string, p: any) => { asked.push([id, p]); return { id, features: p.features }; };
  return { asked, api: { list: async () => ({ data }), create: async (p: any) => saved("bpc_new", p), update: async (id: string, p: any) => saved(id, p) } as any };
};
await check("the founders' page: the usual one without plan switching, made once and then kept in step", async () => {
  const first = configurations([USUAL]);
  assert.equal(await founderPortal(first.api), "bpc_new");
  const made = first.asked[0][1];
  assert.deepEqual(made.features.subscription_update, { enabled: false });
  assert.deepEqual([made.features.subscription_cancel.mode, made.features.payment_method_update.enabled], ["at_period_end", true], "canceling and cards work as on the usual page");
  const again = configurations([{ id: "bpc_ours", is_default: false, metadata: made.metadata, features: made.features }, USUAL]);
  assert.equal(await founderPortal(again.api), "bpc_ours");
  assert.equal(again.asked.length, 1);
  await assert.rejects(founderPortal(configurations([]).api));
});
await check("a trial with no card switches at once, so it still pauses at its end; everyone else waits", async () => {
  const noCard = async () => [asub({ default_payment_method: null })];
  for (const what of ["plan", "cancel", "card"] as const) {
    assert.ok((await go(portal({ customerSubscriptions: noCard }), what)).ok);
    assert.equal(opened[0].configuration, "bpc_trials", what);
  }
  assert.ok((await go(portal(), "plan")).ok);
  assert.equal(opened[0].configuration, "bpc_1", "a card is saved: the switch waits");
  assert.deepEqual(await go(portal({ customerSubscriptions: noCard, trialPage: async () => { throw new Error("down"); } }), "plan"), { ok: false, reason: "error" }, "never the usual page instead");
  assert.equal(opened.length, 0);
});
await check("the no-card trial page: the usual one when nothing waits, else a copy where nothing does", async () => {
  assert.equal(await trialPortal(configurations([USUAL]).api), "bpc_1");
  const waits = features({ subscription_update: { enabled: true, default_allowed_updates: ["price"], proration_behavior: "always_invoice", trial_update_behavior: "continue_trial", schedule_at_period_end: { conditions: [{ type: "decreasing_item_amount" }] } } });
  const full = { ...waits, subscription_update: { ...waits.subscription_update, products: [{ product: "prod_1", prices: ["price_m"] }] } };
  const c = configurations([{ ...USUAL, features: waits }]);
  c.api.retrieve = async () => ({ id: "bpc_1", features: full });
  assert.equal(await trialPortal(c.api), "bpc_new");
  const u = c.asked[0][1].features.subscription_update;
  assert.deepEqual([u.schedule_at_period_end, u.trial_update_behavior, u.products], [{ conditions: [] }, "continue_trial", [{ product: "prod_1", prices: ["price_m"] }]]);
  c.api.retrieve = async () => ({ id: "bpc_1", features: waits });
  await assert.rejects(trialPortal(c.api), /couldn't be read/);
});
await check("a waiting move to a cheaper plan is named with its day, and gone once canceled", () => {
  const schedule = { status: "active", phases: [{ start_date: END - 1000, items: [{ price: "price_c" }] }, { start_date: END, items: [{ price: "price_a" }] }] };
  const s = facts(asub({ status: "active", schedule }, "price_c"));
  assert.deepEqual([s.plan, s.switchTo], ["crew_annual", { plan: "annual", date: "2027-07-15T12:00:00.000Z" }]);
  assert.equal(facts(asub({ schedule, cancel_at_period_end: true }, "price_c")).switchTo, null);
  assert.equal(facts(asub({ schedule: "sub_sched_1" }, "price_c")).switchTo, null);
  assert.equal(facts(asub({ schedule: { ...schedule, status: "released" } }, "price_c")).switchTo, null);
});
await check("who keeps the founding price: any founding membership that isn't canceled", () => {
  for (const status of ["trialing", "active", "past_due", "paused", "unpaid"]) assert.ok(keepsFoundingPrice([{ plan: "founding", status }]), status);
  assert.ok(!keepsFoundingPrice([{ plan: "founding", status: "canceled" }, { plan: "monthly", status: "active" }]));
  assert.ok(!keepsFoundingPrice([]));
});

console.log("keep my membership");
const priced = (over: Record<string, unknown> = {}, price = "price_c", cents: number | null = 43900) => asub({ items: { data: [{ current_period_end: END, price: { id: price, product: "prod_1", unit_amount: cents } }] }, ...over });
type Kept = { deps: KeepDeps; subs: AccountSub[]; changes: unknown[]; recorded: string[] };
const keeper = (subs: AccountSub[], over: Partial<KeepDeps> = {}): Kept => {
  const k: Kept = { subs, changes: [], recorded: [], deps: null as never };
  k.deps = {
    barred: async () => false, storeMember: async () => false, existingCustomer: async () => "cus_1", customerSubscriptions: async () => k.subs,
    update: async (id, change) => {
      k.changes.push([id, change]);
      k.subs = k.subs.map((s) => (s.id === id ? { ...s, cancel_at_period_end: false, cancel_at: null } : s));
      return k.subs.find((s) => s.id === id)!;
    },
    record: async (s) => { k.recorded.push(s.id); },
    ...over,
  };
  return k;
};
await check("the confirmation has the real plan, date and price", async () => {
  const at = "2027-07-15T12:00:00.000Z";
  assert.deepEqual(await lookToKeep(keeper([priced({ cancel_at_period_end: true })]).deps, PRICES),
    { kind: "offer", offer: { plan: "crew_annual", trial: true, date: at, cents: 43900, hasCard: true, discounted: false } });
  assert.deepEqual(await lookToKeep(keeper([priced({ cancel_at: END, status: "active", trial_end: null, default_payment_method: null, discounts: ["di_1"] }, "price_m", 3000)]).deps, PRICES),
    { kind: "offer", offer: { plan: "monthly", trial: false, date: at, cents: 3000, hasCard: false, discounted: true } });
  assert.deepEqual(await lookToKeep(keeper([priced()]).deps, PRICES), { kind: "kept" });
  assert.deepEqual(await lookToKeep(keeper([priced({ status: "canceled" })]).deps, PRICES), { kind: "over" });
  assert.deepEqual(await lookToKeep(keeper([priced({ cancel_at: END }, "price_c", null)]).deps, PRICES), { kind: "error" }, "never a confirmation without its price");
});
await check("only the scheduled end is taken off, whichever way Stripe stored it", async () => {
  assert.deepEqual(keepChange(priced({ cancel_at_period_end: true, cancel_at: END })), { cancel_at_period_end: false });
  assert.deepEqual(keepChange(priced({ cancel_at: END })), { cancel_at: "" });
  const before = priced({ cancel_at_period_end: true });
  const k = keeper([before]);
  assert.deepEqual(await keepMembership(k.deps, PRICES), { ok: true });
  assert.deepEqual(k.changes, [["sub_1", { cancel_at_period_end: false }]]);
  assert.equal(k.subs.length, 1);
  assert.equal(k.subs[0].trial_end, before.trial_end);
  assert.deepEqual(k.recorded, ["sub_1"]);
});
await check("with no card, a founder and everyone else can cancel, and keeping it gives back the same membership", async () => {
  for (const [price, plan, cents] of [["price_f", "founding", 1500], ["price_m", "monthly", 3000], ["price_c", "crew_annual", 43900]] as const) {
    const trial = priced({ default_payment_method: null }, price, cents);
    assert.ok((await go(portal({ customerSubscriptions: async () => [trial] }), "cancel")).ok, plan);
    assert.deepEqual(opened.map((o) => o.flow_data.subscription_cancel), [{ subscription: "sub_1" }], plan);
    // Stripe stores "at the end of the trial" one of these two ways.
    for (const canceled of [{ cancel_at_period_end: true, cancel_at: END }, { cancel_at: END }]) {
      const k = keeper([{ ...trial, ...canceled }]);
      assert.deepEqual(await lookToKeep(k.deps, PRICES),
        { kind: "offer", offer: { plan, trial: true, date: "2027-07-15T12:00:00.000Z", cents, hasCard: false, discounted: false } });
      assert.deepEqual(await keepMembership(k.deps, PRICES), { ok: true });
      assert.equal(k.changes.length, 1);
      assert.deepEqual(k.subs, [{ ...trial, cancel_at_period_end: false, cancel_at: null }], "same subscription, trial end and price");
    }
  }
});
await check("tapping twice changes it once", async () => {
  const k = keeper([priced({ cancel_at_period_end: true })]);
  assert.deepEqual([await keepMembership(k.deps, PRICES), await keepMembership(k.deps, PRICES)], [{ ok: true }, { ok: true }]);
  assert.equal(k.changes.length, 1);
  const both = keeper([priced({ cancel_at: END })]);
  assert.deepEqual(await Promise.all([keepMembership(both.deps, PRICES), keepMembership(both.deps, PRICES)]), [{ ok: true }, { ok: true }]);
  assert.equal(both.subs.length, 1);
});
await check("a failure leaves the cancellation as it was; a lost answer that worked isn't called a failure", async () => {
  const failing = keeper([priced({ cancel_at: END })], { update: async () => { throw new Error("stripe down"); } });
  assert.deepEqual(await keepMembership(failing.deps, PRICES), { ok: false, reason: "error" });
  assert.equal(failing.subs[0].cancel_at, END);
  assert.deepEqual(failing.recorded, []);
  const lost = keeper([priced({ cancel_at: END })]);
  const real = lost.deps.update;
  lost.deps.update = async (id, c) => { await real(id, c); throw new Error("connection lost"); };
  assert.deepEqual(await keepMembership(lost.deps, PRICES), { ok: true });
  const noRecord = keeper([priced({ cancel_at: END })], { record: async () => { throw new Error("db"); } });
  assert.deepEqual(await keepMembership(noRecord.deps, PRICES), { ok: true }, "Stripe has it; our copy catches up");
});
await check("ended, removed, and Apple or Google members change nothing", async () => {
  const ended = keeper([priced({ status: "canceled" })]);
  assert.deepEqual(await keepMembership(ended.deps, PRICES), { ok: false, reason: "over" });
  const midway = keeper([priced({ cancel_at: END })], { update: async () => { midway.subs = [priced({ status: "canceled" })]; throw new Error("already canceled"); } });
  assert.deepEqual(await keepMembership(midway.deps, PRICES), { ok: false, reason: "over" });
  for (const over of [{ barred: async () => true }, { storeMember: async () => true }]) {
    const k = keeper([priced({ cancel_at: END })], over);
    assert.deepEqual(await keepMembership(k.deps, PRICES), { ok: false, reason: "error" });
    assert.deepEqual(k.changes, []);
  }
  assert.deepEqual(await keepMembership(keeper([priced({ cancel_at: END })], { existingCustomer: async () => null }).deps, PRICES), { ok: false, reason: "over" });
});
await check("the page can't say whose membership it is, and nothing here can create or charge", () => {
  const f = readFileSync("src/lib/keepMembership.functions.ts", "utf8");
  assert.equal(f.match(/z\.object\(([^)]*\))/g)!.join(), 'z.object({ via: z.enum(["app", "account"])');
  assert.doesNotMatch(f, /\.create\(|\.pay\(|\.resume\(|trial_end|invoices|paymentIntents/);
});
await check("the welcome page's renewal date is for people who paid today only", async () => {
  const w = world({ customer: "cus_1", subs: [canceled("sub_old")] });
  const s = await start(w, { expectCents: 30000 }); assert.ok(s.ok);
  Object.assign(w.subs[1], { status: "active", items: { data: [{ current_period_end: END, price: { id: "price_annual", product: "prod_1" } }] } });
  const f = await finishCheckout(w.deps, { userId: U, reference: s.reference });
  assert.ok(f.ok && f.renewsOn === "2027-07-15T12:00:00.000Z");
  const t = world(); const b = await start(t); assert.ok(b.ok); accept(t, b.reference);
  const g = await finishCheckout(t.deps, { userId: U, reference: b.reference });
  assert.ok(g.ok && g.renewsOn === null);
});
await check("the cards in a browser use Stripe's prices, and need all four", () => {
  const v = webJoinCards({ annual: 30000, monthly: 3000, crew_annual: 43900, crew_monthly: 4500 }, true)!;
  assert.deepEqual(v.cards.map((c) => [c.monthly, c.yearly.price, c.yearlyTotal, c.monthsFree, c.trial.yearly]), [["$30", "$25", "$300", 2, true], ["$45", "$36.58", "$439", 2, true]]);
  assert.ok(webJoinCards({ annual: 30000, monthly: 3000, crew_annual: 43900, crew_monthly: 4500 }, false)!.cards.every((c) => !c.trial.yearly && !c.trial.monthly), "no trial line for a returning member");
  assert.equal(v.appleOption, null);
  assert.equal(webJoinCards({ annual: 30000, monthly: 3000 }, true), null);
});
await check("the confirmation email says what Brittany approved, and nothing sends it", () => {
  const trial = buildJoinedEmail({ plan: "annual", firstCents: 30000, laterCents: 30000, firstOn: "2027-07-15T12:00:00Z", renewsOn: null, card: "Visa ending in 4242", firstName: "Robin <b>" });
  assert.equal(trial.subject, "Your Flock membership is set up");
  for (const line of ["Hi Robin,", "Welcome to the Flock. You paid nothing today.", "Your membership: The Flock, yearly", "Your first payment: $300.00 on July 15, 2027", "Paying with: Visa ending in 4242",
    "After that, your membership renews every year at $300.00 until you cancel. We'll email you before your first payment.", "If you cancel before July 15, 2027, you won't be charged.", "Questions? Reply to this email and I'll help.", "Brittany and Kya"]) assert.ok(trial.text.includes(line), line);
  const back = buildJoinedEmail({ plan: "annual", firstCents: 30000, laterCents: 30000, firstOn: null, renewsOn: "2028-01-15T12:00:00Z", card: null });
  assert.equal(back.subject, "Your Flock membership has started");
  assert.ok(back.text.includes("Welcome back to the Flock. You paid $300.00 today, and your membership renews on January 15, 2028 at $300.00 a year until you cancel."));
  assert.doesNotMatch(back.text, /nothing|first payment|before/);
  for (const f of ["src/lib/checkout.functions.ts", "src/lib/checkoutStart.ts", "src/lib/billingWebhook.server.ts", "src/lib/yourAccount.functions.ts"]) assert.doesNotMatch(readFileSync(f, "utf8"), /buildJoinedEmail|joinedCopy/, f);
});

console.log("the page and its server");
await check("no card number reaches us, no stored price, and the code leaves the address first", () => {
  const read = (f: string) => readFileSync(f, "utf8");
  const form = read("src/components/checkout/CheckoutForm.tsx");
  assert.doesNotMatch(form, /autoComplete="cc|name="card/, "the card fields are Stripe's");
  for (const f of ["src/components/checkout/CheckoutForm.tsx", "src/lib/checkout.functions.ts", "src/routes/checkout.tsx"]) assert.doesNotMatch(read(f).replace(/^\s*(\/\/|\/?\*).*$/gm, ""), /439|\$300|30000|JOIN_PRICES_USD/, `${f}: prices come from Stripe`);
  assert.doesNotMatch(form + read("src/components/checkout/CheckoutParts.tsx"), /K\.(forest|fern|sage|lime)|feather/i, "white, near-black and gold only");
  const route = read("src/routes/checkout.tsx");
  assert.ok(route.indexOf("await navigate(") < route.indexOf("await openFn("), "out of the address before it's used");
  assert.match(route, /noindex,nofollow/);
  const server = read("src/lib/webSignin.server.ts");
  for (const s of ["httpOnly: true", "secure: true", "__Host-", "randomBytes(32)"]) assert.ok(server.includes(s), s);
  const account = read("src/routes/your-account.tsx");
  assert.match(account, /noindex,nofollow/);
  assert.doesNotMatch(account, /K\.(forest|fern|sage|lime|moss)|feather/i);
  assert.match(read("src/lib/checkoutPerson.server.ts"), /if \(!webBillingEnabled\(process\.env\)\) return "off"/);
});

console.log(`\n${passed} passed${process.exitCode ? ", some FAILED" : ""}`);
