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
  assert.equal(termsFor({ priceCents: 43999, discount: off({ percentOff: 15 }), ...NONE }).firstCents, 37399);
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
    prices: { annual: 30000, monthly: 3000, crew_annual: 43999, crew_monthly: 4500 }, ...over,
  };
  const byKey = new Map<string, StripeSub>();
  const deps: CheckoutDeps = {
    barred: async () => w.barred, blocked: async () => w.blocked, stripeRows: async () => w.rows as any,
    trialContext: async () => ({ settings: { ...DEFAULT_TRIAL_SETTINGS, seasonJoinsUntil: "2099-01-01T00:00:00Z" }, rescueMonths: null, coveredUntil: null }),
    price: async (plan) => (w.prices[plan] ? { id: `price_${plan}`, cents: w.prices[plan]!, product: "prod_1" } : null),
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
      const sub = { id: `sub_${w.subs.length + 1}`, customer: params.customer, status: params.payment_behavior ? "incomplete" : params.trial_end ? "trialing" : "active", metadata: params.metadata, trial_end: params.trial_end ?? null, created: NOW.getTime() / 1000 } as unknown as StripeSub;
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
  assert.match(read("src/lib/checkout.functions.ts"), /if \(!webBillingEnabled\(process\.env\)\) return "off"/);
});

console.log(`\n${passed} passed${process.exitCode ? ", some FAILED" : ""}`);
