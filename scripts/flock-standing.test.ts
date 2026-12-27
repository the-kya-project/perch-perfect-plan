// Pausing and removing Flock members (backlog 2.14): the refund amounts, ending
// a website membership in Stripe with every kind of failure, Brittany's emails,
// and the member's messages. Stand-ins only: no Stripe, database or email.
// The database's own rules are supabase/checks/flock_pause_remove_checks.sql.
import assert from "node:assert/strict";
import { endRemovedMembership, sendRemovalAlerts, type AdminAlert, type AlertDeps, type EndDeps, type RemovalFacts } from "@/lib/removalBilling";
import { membershipLine, removalRefunds, type MembershipPayment, type RemovalRefund } from "@/lib/removalRefund";
import { buildMemberMessage, buildRemovalAlert } from "@/lib/flockStandingEmails";

let failed = 0;
async function check(name: string, fn: () => Promise<void> | void) {
  try { await fn(); console.log(`ok - ${name}`); } catch (e) { failed++; console.error(`not ok - ${name}\n`, e); }
}
const USER = "11111111-2222-4333-8444-555555555555";
const DAY = 86_400_000;
const AT = Date.parse("2026-12-24T20:02:00Z");
const pay = (o: Partial<MembershipPayment> & { ago: number; days?: number }): MembershipPayment => {
  const { ago, days = 365, ...rest } = o;
  const paidAt = AT - ago * DAY;
  return {
    invoiceId: "in_1", chargeId: "ch_1", subscriptionId: "sub_1", plan: "annual", paidAt, paidCents: 30000, refundedCents: 0, currency: "usd",
    period: { start: paidAt, end: paidAt + days * DAY }, subscription: { status: "active", createdAt: paidAt, canceledAt: null }, ...rest,
  };
};
const one = (ps: MembershipPayment[], opts = {}) => { const r = removalRefunds(ps, AT, opts); assert.equal(r.length, 1); return r[0]; };

// ---------------- the amount ----------------
await check("the approved example: $300 with 306 of 365 days left is $251.51", () => {
  const r = one([pay({ ago: 59.2 })]);
  assert.deepEqual([r.why, r.amount_cents, r.days_left, r.days_total], ["part", 25151, 306, 365]);
});
await check("within 14 days of a first payment: the whole payment, less what's refunded", () => {
  assert.deepEqual([one([pay({ ago: 6 })]).why, one([pay({ ago: 6 })]).amount_cents], ["full", 30000]);
  assert.equal(one([pay({ ago: 6, refundedCents: 5000 })]).amount_cents, 25000);
  assert.equal(one([pay({ ago: 14.9 })]).why, "full");
  assert.equal(one([pay({ ago: 15 })]).why, "part");
  assert.equal(one([pay({ ago: 3, days: 30, plan: "monthly", paidCents: 2500 })]).amount_cents, 2500, "a first monthly payment");
});
await check("a yearly renewal within 14 days is refunded in full, a monthly one isn't", () => {
  const y = one([pay({ ago: 370, invoiceId: "in_0" }), pay({ ago: 5 })]);
  assert.deepEqual([y.why, y.first_payment, y.invoice_id], ["full", false, "in_1"]);
  const m = one([pay({ ago: 35, days: 30, plan: "monthly", invoiceId: "in_0", paidCents: 3000 }), pay({ ago: 5, days: 30, plan: "monthly", paidCents: 3000 })]);
  assert.deepEqual([m.why, m.amount_cents], ["part", 2500]);
});
await check("a partly refunded payment prorates what's left; a fully refunded or used-up one owes nothing", () => {
  assert.equal(one([pay({ ago: 60, refundedCents: 10000 })]).amount_cents, Math.ceil((20000 * 305) / 365));
  assert.deepEqual(removalRefunds([pay({ ago: 6, refundedCents: 30000 })], AT), []);
  assert.deepEqual(removalRefunds([pay({ ago: 40, days: 30, plan: "monthly" })], AT), []);
});
await check("a charge after the removal is owed whole, as well as the unused part", () => {
  const r = removalRefunds([pay({ ago: 28, days: 30, plan: "monthly", paidCents: 3000, invoiceId: "in_0" }), pay({ ago: 58, days: 30, plan: "monthly", paidCents: 3000, invoiceId: "in_a" }), pay({ ago: -2, days: 30, plan: "monthly", paidCents: 3000 })], AT);
  assert.deepEqual(r.map((x) => [x.invoice_id, x.why, x.amount_cents]), [["in_0", "part", 200], ["in_1", "late", 3000]]);
});
await check("the amount is the same after Stripe has canceled, and an older ended membership owes nothing", () => {
  const sub = (canceledAt: number) => ({ status: "canceled", createdAt: AT - 90 * DAY, canceledAt });
  assert.equal(one([pay({ ago: 59.2, subscription: sub(AT + 3000) })]).amount_cents, 25151);
  assert.deepEqual(removalRefunds([pay({ ago: 59.2, subscription: sub(AT - 5 * DAY) })], AT), []);
});
await check("let back in: a membership started since is left out", () => {
  assert.deepEqual(removalRefunds([pay({ ago: -3 })], AT, { includeNew: false }), []);
});
await check("the member's sentence matches the refund", () => {
  const r = (why: RemovalRefund["why"], refunded_cents = 0) => ({ why, refunded_cents, amount_cents: 100, currency: "usd" }) as RemovalRefund;
  const line = (refunds: RemovalRefund[], x = {}) => membershipLine({ status: "confirmed", was_trial: false, refunds, ...x })?.kind;
  assert.equal(membershipLine(null), null);
  assert.equal(line([r("part")]), "part");
  assert.equal(line([r("full")]), "full");
  assert.equal(line([r("full", 50)]), "rest");
  assert.equal(line([r("part"), r("late")]), "total");
  assert.equal(line([]), "canceled");
  assert.equal(line([], { was_trial: true }), "trial");
  assert.equal(line([], { status: "pending" }), "unconfirmed");
});

// ---------------- Stripe ----------------
const facts = (o: Partial<RemovalFacts> = {}): RemovalFacts => ({
  name: "Alex M.", first_name: "Alex", locale: "en", barred: "removed", state: "removed", since: new Date(AT).toISOString(), ends_at: null, reason: "Selling birds.",
  acted_by: "Brittany", content_due_at: "2027-06-22T20:02:00Z", message_emailed_at: null, ends_removed_at: new Date(AT).toISOString(), gift_until: null,
  store_membership: null, web: null, store: null, birds: 2, has_journeys: true, ...o,
});
function world(o: { facts?: Partial<RemovalFacts>; subs?: { id: string; status: string; created?: number }[]; fail?: string; customer?: string | null; payments?: MembershipPayment[] } = {}) {
  const w = { subs: o.subs ?? [{ id: "sub_1", status: "active", created: 1 }], fail: o.fail, canceled: [] as string[], closed: [] as string[], loaded: 0, saved: [] as Parameters<EndDeps["save"]>[1][], logs: [] as string[] };
  const boom = (at: string) => { if (w.fail === at) throw Object.assign(new Error("down for jo@example.com sk_test_x"), { code: "api_error" }); };
  const deps: EndDeps = {
    facts: async () => facts(o.facts),
    readCustomer: async () => (o.customer === undefined ? "cus_1" : o.customer),
    loadStripe: async () => {
      w.loaded++; boom("load");
      return {
        listOpenCheckouts: async () => { boom("checkouts"); return [{ id: "cs_1" }]; },
        closeCheckout: async (id) => { w.closed.push(id); return { status: "expired" }; },
        listSubscriptions: async () => { boom("list"); return w.subs; },
        cancelNow: async (id) => { boom("cancel"); w.canceled.push(id); w.subs = w.subs.map((s) => (s.id === id ? { ...s, status: "canceled" } : s)); return { status: "canceled" }; },
        payments: async () => { boom("payments"); return o.payments ?? [pay({ ago: 59.2 })]; },
      };
    },
    save: async (_u, r) => { w.saved.push(r); },
    now: () => AT,
    logError: (l) => w.logs.push(l),
  };
  return { w, deps };
}
await check("a removal closes open checkouts, cancels, and writes down the amount", async () => {
  const { w, deps } = world();
  assert.deepEqual(await endRemovedMembership(deps, USER), { ok: true });
  assert.deepEqual([w.closed, w.canceled], [["cs_1"], ["sub_1"]]);
  assert.deepEqual([w.saved[0].ok, w.saved[0].canceled, w.saved[0].refunds[0].amount_cents], [true, 1, 25151]);
});
await check("no Stripe customer: Stripe is never loaded", async () => {
  const { w, deps } = world({ customer: null });
  assert.deepEqual(await endRemovedMembership(deps, USER), { ok: true });
  assert.deepEqual([w.loaded, w.saved.length], [0, 0]);
});
await check("any Stripe failure is saved as unconfirmed, with no personal details, and a second try finishes it", async () => {
  for (const at of ["load", "checkouts", "list", "cancel", "payments"]) {
    const { w, deps } = world({ fail: at });
    assert.deepEqual(await endRemovedMembership(deps, USER), { ok: false }, at);
    assert.equal(w.saved[0].ok, false);
    assert.doesNotMatch(`${w.logs.join()} ${w.saved[0].error}`, /@|sk_test/);
    w.fail = undefined;
    assert.deepEqual(await endRemovedMembership(deps, USER), { ok: true }, at);
    assert.deepEqual(w.saved.at(-1)!.refunds.map((r) => r.amount_cents), [25151]);
  }
});
await check("let back in before Stripe confirmed: only the old membership ends", async () => {
  const { w, deps } = world({ facts: { barred: null, state: null, since: null }, subs: [{ id: "sub_old", status: "active", created: AT / 1000 - 100 }, { id: "sub_new", status: "trialing", created: AT / 1000 + 100 }] });
  await endRemovedMembership(deps, USER);
  assert.deepEqual([w.canceled, w.closed], [["sub_old"], []]);
});

// ---------------- Brittany's emails ----------------
function inbox(start: Partial<RemovalFacts>) {
  const b = { facts: facts(start), sent: [] as AdminAlert[], keys: new Map<string, boolean>(), notes: 0, now: AT, down: false };
  const deps: AlertDeps = {
    facts: async () => b.facts,
    claim: async (_u, k) => (b.keys.get(k) ? false : (b.keys.set(k, false), true)),
    markSent: async (k) => { b.keys.set(k, true); },
    wasSent: async (p) => [...b.keys].some(([k, v]) => v && k.startsWith(p)),
    send: async (_u, a) => { if (b.down) return false; b.sent.push(a); return true; },
    noteStoreCharge: async () => { b.notes++; },
    now: () => b.now,
  };
  return { b, run: () => sendRemovalAlerts(deps, USER), kinds: () => b.sent.map((a) => a.kind) };
}
const refund = removalRefunds([pay({ ago: 59.2 })], AT)[0];
await check("one refund email per payment, however often it runs", async () => {
  const x = inbox({ web: { status: "confirmed", was_trial: false, refunds: [refund] }, gift_until: "2027-03-01T00:00:00Z" });
  await x.run(); await x.run();
  assert.deepEqual(x.kinds(), ["refund"]);
  assert.equal((x.b.sent[0] as { giftUntil: string }).giftUntil, "2027-03-01T00:00:00Z", "the gift's time left goes in the same email");
});
await check("an unconfirmed cancellation: at once, then daily, then the outcome", async () => {
  const x = inbox({ web: { status: "pending", was_trial: false, refunds: [] } });
  await x.run(); await x.run();
  assert.deepEqual(x.kinds(), ["stripe_failed"]);
  x.b.now = AT + DAY + 1000; await x.run(); await x.run();
  assert.deepEqual(x.kinds(), ["stripe_failed", "stripe_failed"]);
  x.b.facts = facts({ web: { status: "confirmed", was_trial: false, refunds: [] } });
  await x.run(); await x.run();
  assert.deepEqual(x.kinds(), ["stripe_failed", "stripe_failed", "stripe_confirmed"]);
});
await check("nothing owed: a free trial, or no membership, sends nothing", async () => {
  for (const web of [null, { status: "confirmed" as const, was_trial: true, refunds: [] }]) { const x = inbox({ web }); await x.run(); assert.deepEqual(x.kinds(), []); }
});
await check("a store membership: told at once, and again each time it renews", async () => {
  const store = (renews_at: string) => ({ source: "apple" as const, plan: "monthly", renews_at, will_renew: true, ref: `${USER}:kya_flock_monthly` });
  const x = inbox({ store: "apple", store_membership: store("2027-01-09T00:00:00Z") });
  await x.run(); await x.run();
  assert.deepEqual([x.kinds(), x.b.notes], [["store"], 0]);
  x.b.facts = facts({ store_membership: store("2027-02-09T00:00:00Z") });
  await x.run(); await x.run();
  assert.deepEqual([x.b.sent.map((a) => (a as { renewed: boolean }).renewed), x.b.notes], [[false, true], 1]);
});
await check("an email that didn't go is tried again", async () => {
  const x = inbox({ web: { status: "confirmed", was_trial: false, refunds: [refund] } });
  x.b.down = true;
  assert.equal((await x.run()).failed, 1);
  x.b.down = false; await x.run();
  assert.deepEqual(x.kinds(), ["refund"]);
});

// ---------------- the words ----------------
await check("Brittany's refund email has the amount and the steps, and never the reason", () => {
  const m = buildRemovalAlert({ kind: "refund", refund, giftUntil: null }, facts({ web: { status: "confirmed", was_trial: false, refunds: [refund] } }));
  assert.equal(m.subject, "Refund $251.51 in Stripe: a member was removed");
  for (const s of ["Alex M. was removed from the Flock on December 24 at 3:02 PM Eastern, by Brittany.", "Nothing has been refunded.", "Unused: 306 of 365 days", "type 251.51", "payments/ch_1"]) assert.ok(m.text.includes(s), s);
  assert.doesNotMatch(m.html + m.text, /Selling birds/);
  const full = removalRefunds([pay({ ago: 6 })], AT)[0];
  assert.match(buildRemovalAlert({ kind: "refund", refund: full, giftUntil: null }, facts()).text, /Paid 6 days ago, within 14 days of a first payment, so this is the whole payment[\s\S]*keep the full amount/);
});
await check("the member's messages, in English and Dutch, with no empty placeholder", () => {
  const f = facts({ reason: "Line <b>one</b>\nLine two", ends_at: "2027-01-23T20:02:00Z", web: { status: "confirmed", was_trial: false, refunds: [refund] } });
  for (const locale of ["en", "nl"]) for (const kind of ["paused", "removed", "pause_ended", "let_back_in"] as const) for (const store of [null, "apple", "google"] as const) {
    const m = buildMemberMessage(kind, { ...f, store }, locale);
    assert.doesNotMatch(m.html + m.text + m.subject, /\{\{|undefined|email\.standing/, `${locale} ${kind}`);
    assert.doesNotMatch(m.html, /<b>one/, "what the admin typed is never HTML");
  }
  const en = buildMemberMessage("removed", f, "en");
  assert.equal(en.subject, "You've been removed from the Flock");
  for (const s of ["will be deleted for good on June 22, 2027, unless the Kya team lets you back in", "Your journeys stay with your birds.", "We'll refund the part you haven't used, $251.51, to the card you paid with."]) assert.ok(en.text.includes(s), s);
  const paused = buildMemberMessage("paused", f, "en");
  assert.equal(paused.subject, "You're paused in the Flock until January 23, 2027");
  assert.match(paused.text, /Until January 23, 2027 at 3:02 PM Eastern, you can read the Flock but can't post or take part/);
  assert.doesNotMatch(buildMemberMessage("removed", facts({ has_journeys: false }), "en").text, /journeys/i);
});

if (failed) { console.error(`\n${failed} failed`); process.exit(1); }
console.log("\nall passed");
