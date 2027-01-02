// Account deletion also deletes the person's PostHog data: their person,
// events and recordings, by the same hashed id the app identifies with
// (accountDeletion.ts, posthogPersons.server.ts, deleteMyAccount). Before any of
// it, a web (Stripe) membership is canceled (accountBilling.ts); the same code
// against real Stripe test mode is scripts/account-billing-stripe.ts.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { cancelMembershipForDeletion, endLateMemberships, type LateMembership, MEMBERSHIP_CANCEL_FAILED, type CancelMembershipDeps } from "@/lib/accountBilling";
import { finishAccountDeletion } from "@/lib/accountDeletion";
import { translateServerError } from "@/lib/i18n/serverErrors";
import { deletePostHogPerson } from "@/lib/posthogPersons.server";
import { hashUserId } from "@/lib/userHash";

let failed = 0;
async function check(name: string, fn: () => Promise<void> | void) {
  try { await fn(); console.log(`ok - ${name}`); } catch (e) { failed++; console.error(`not ok - ${name}\n`, e); }
}

const USER = "11111111-2222-4333-8444-555555555555";
const realFetch = globalThis.fetch;
const realError = console.error;

type Call = { url: string; init: RequestInit };
function stubFetch(respond: () => Response | Promise<Response>): Call[] {
  const calls: Call[] = [];
  globalThis.fetch = (async (url: unknown, init?: RequestInit) => {
    calls.push({ url: String(url), init: init ?? {} });
    return respond();
  }) as typeof fetch;
  return calls;
}
function quiet(): string[] {
  const lines: string[] = [];
  console.error = (...a: unknown[]) => { lines.push(a.map(String).join(" ")); };
  return lines;
}
function restore() {
  globalThis.fetch = realFetch;
  console.error = realError;
  delete process.env.POSTHOG_PERSONS_API_KEY;
}

// ---------------- the deletion flow ----------------

await check("deletes the auth user FIRST, then the PostHog person", async () => {
  const order: string[] = [];
  const out = await finishAccountDeletion(
    {
      deleteAuthUser: async (id) => { order.push(`auth:${id}`); return { error: null }; },
      deletePostHogPerson: async (id) => { order.push(`posthog:${id}`); return { ok: true }; },
    },
    USER,
  );
  assert.deepEqual(order, [`auth:${USER}`, `posthog:${USER}`]);
  assert.deepEqual(out, { analyticsDeleted: true });
});

await check("if the auth delete fails, it throws and PostHog is left alone", async () => {
  let posthogCalled = false;
  await assert.rejects(
    finishAccountDeletion(
      {
        deleteAuthUser: async () => ({ error: { message: "auth down" } }),
        deletePostHogPerson: async () => { posthogCalled = true; return { ok: true }; },
      },
      USER,
    ),
    /auth down/,
  );
  assert.equal(posthogCalled, false);
});

await check("a PostHog failure never fails the account deletion", async () => {
  const notOk = await finishAccountDeletion(
    { deleteAuthUser: async () => ({ error: null }), deletePostHogPerson: async () => ({ ok: false, reason: "http_500" }) },
    USER,
  );
  assert.deepEqual(notOk, { analyticsDeleted: false });
  const threw = await finishAccountDeletion(
    { deleteAuthUser: async () => ({ error: null }), deletePostHogPerson: async () => { throw new Error("boom"); } },
    USER,
  );
  assert.deepEqual(threw, { analyticsDeleted: false });
});

await check("deleteMyAccount goes through finishAccountDeletion with the real PostHog delete", () => {
  const src = readFileSync(new URL("../src/lib/account.functions.ts", import.meta.url), "utf8");
  assert.match(src, /import\("\.\/posthogPersons\.server"\)/);
  assert.match(src, /finishAccountDeletion\(\s*\{[^}]*deletePostHogPerson\s*\}/);
  // The auth user is deleted only inside finishAccountDeletion, so it can't
  // drift back out of order.
  assert.equal(src.match(/auth\.admin\.deleteUser/g)?.length, 1);
  assert.match(src, /deleteAuthUser: \(id\) => supabaseAdmin\.auth\.admin\.deleteUser\(id\)/);
});

// ---------------- canceling a web membership first ----------------

const stripeError = (code: string, message: string) => Object.assign(new Error(message), { code });

/** A stand-in Stripe account and billing_customers row. `failing` makes a
 *  subscription's cancel fail; "list" makes the list call fail. */
function fakeStripe(subs: Record<string, string>, opts: { customer?: string | null; readError?: { code?: string; message?: string }; failing?: Set<string>; checkouts?: string[] } = {}) {
  const f = { subs, checkouts: opts.checkouts ?? [], order: [] as string[], loaded: 0, listed: 0, canceled: [] as string[], logs: [] as string[], failing: opts.failing ?? new Set<string>() };
  const deps: CancelMembershipDeps = {
    readCustomer: async () =>
      opts.readError ? { data: null, error: opts.readError }
        : { data: opts.customer === null ? null : { stripe_customer_id: opts.customer ?? "cus_1" }, error: null },
    loadStripe: async () => {
      f.loaded++;
      if (f.failing.has("load")) throw Object.assign(new Error("Stripe is not configured: sk_test_secret"), { name: "StripeNotConfigured" });
      return {
        listOpenCheckouts: async () => {
          if (f.failing.has("checkouts")) throw Object.assign(new Error("down for jo@example.com"), { type: "StripeConnectionError" });
          return f.checkouts.map((id) => ({ id }));
        },
        closeCheckout: async (id) => {
          if (f.failing.has(id)) throw stripeError("api_error", "Stripe is down for jo@example.com");
          f.order.push(`close ${id}`);
          f.checkouts = f.checkouts.filter((c) => c !== id);
          return { status: "expired" };
        },
        listSubscriptions: async () => {
          f.order.push("list subscriptions");
          f.listed++;
          if (f.failing.has("list")) throw Object.assign(new Error("connection lost for jo@example.com"), { type: "StripeConnectionError" });
          return Object.entries(f.subs).map(([id, status]) => ({ id, status }));
        },
        cancelNow: async (id) => {
          if (f.failing.has(id)) throw stripeError("api_error", "Stripe is down for jo@example.com, key sk_test_secret");
          if (!(id in f.subs) || f.subs[id] === "canceled") throw stripeError("resource_missing", `No such subscription: '${id}'`);
          f.canceled.push(id);
          f.subs[id] = f.subs[id] === "incomplete" ? "incomplete_expired" : "canceled";
          return { status: f.subs[id] };
        },
      };
    },
    logError: (l) => { f.logs.push(l); },
  };
  return { ...f, f, deps };
}

/** deleteMyAccount's shape: cancel, then delete. */
async function deleteWith(deps: CancelMembershipDeps) {
  let deleted = false;
  const error = await cancelMembershipForDeletion(deps, USER).then(() => { deleted = true; return null; }, (e: Error) => e);
  return { deleted, error };
}

await check("no Stripe customer: Stripe is never loaded or called", async () => {
  const { f, deps } = fakeStripe({ sub_other: "active" }, { customer: null, failing: new Set(["load"]) });
  assert.deepEqual(await cancelMembershipForDeletion(deps, USER), { canceled: 0, customerId: null });
  assert.equal(f.loaded, 0);
  assert.equal(f.logs.length, 0);
});

for (const status of ["trialing", "paused", "active", "past_due", "unpaid", "incomplete"]) {
  await check(`one ${status} subscription is canceled`, async () => {
    const { f, deps } = fakeStripe({ sub_1: status });
    assert.deepEqual(await cancelMembershipForDeletion(deps, USER), { canceled: 1, customerId: "cus_1" });
    assert.deepEqual(f.canceled, ["sub_1"]);
  });
}

await check("several at once: every live one is canceled, ended ones are left alone", async () => {
  const { f, deps } = fakeStripe({ sub_1: "active", sub_2: "canceled", sub_3: "trialing", sub_4: "incomplete_expired", sub_5: "paused" });
  assert.deepEqual(await cancelMembershipForDeletion(deps, USER), { canceled: 3, customerId: "cus_1" });
  assert.deepEqual(f.canceled, ["sub_1", "sub_3", "sub_5"]);
});

await check("already canceled, or gone between the list and the cancel, counts as success", async () => {
  const done = fakeStripe({ sub_1: "canceled" });
  assert.deepEqual(await cancelMembershipForDeletion(done.deps, USER), { canceled: 0, customerId: "cus_1" });
  const race = fakeStripe({ sub_1: "active" });
  const load = race.deps.loadStripe;
  race.deps.loadStripe = async () => {
    const s = await load();
    return { ...s, listSubscriptions: async (c) => { const l = await s.listSubscriptions(c); race.f.subs.sub_1 = "canceled"; return l; } };
  };
  assert.equal((await deleteWith(race.deps)).deleted, true);
});

await check("Stripe down or not set up: nothing is deleted, the person sees the friendly message, and logs hold ids only", async () => {
  for (const where of ["load", "checkouts", "list", "sub_1"]) {
    const { f, deps } = fakeStripe({ sub_1: "active" }, { failing: new Set([where]) });
    const { deleted, error } = await deleteWith(deps);
    assert.equal(deleted, false, where);
    assert.equal(error?.message, MEMBERSHIP_CANCEL_FAILED, where);
    assert.equal(f.logs.length, 1);
    assert.match(f.logs[0], new RegExp(`user=${USER}.*cus_1`));
    assert.doesNotMatch(f.logs[0], /@|sk_test/, "no email or key");
  }
});

await check("a failed billing_customers read stops the deletion before Stripe", async () => {
  const { f, deps } = fakeStripe({ sub_1: "active" }, { readError: { code: "57014", message: "timeout for jo@example.com" } });
  const { deleted, error } = await deleteWith(deps);
  assert.equal(deleted, false);
  assert.equal(error?.message, MEMBERSHIP_CANCEL_FAILED);
  assert.equal(f.loaded, 0);
  assert.doesNotMatch(f.logs[0], /@/);
});

await check("a subscription Stripe still reports as live after the cancel isn't treated as canceled", async () => {
  const { deps } = fakeStripe({ sub_1: "active" });
  const load = deps.loadStripe;
  deps.loadStripe = async () => ({ ...(await load()), cancelNow: async () => ({ status: "active" }) });
  assert.equal((await deleteWith(deps)).deleted, false);
});

await check("trying again after a failure cancels only what's left, then deletes", async () => {
  const { f, deps } = fakeStripe({ sub_1: "active", sub_2: "trialing", sub_3: "paused" }, { failing: new Set(["sub_2"]) });
  assert.equal((await deleteWith(deps)).deleted, false);
  assert.deepEqual(f.canceled, ["sub_1", "sub_3"], "one failure doesn't stop the others");
  f.failing.clear();
  assert.equal((await deleteWith(deps)).deleted, true);
  assert.deepEqual(f.canceled, ["sub_1", "sub_3", "sub_2"]);
});

await check("open payment pages are closed before subscriptions are listed", async () => {
  const { f, deps } = fakeStripe({ sub_1: "trialing" }, { checkouts: ["cs_1", "cs_2"] });
  assert.equal((await deleteWith(deps)).deleted, true);
  assert.deepEqual(f.order, ["close cs_1", "close cs_2", "list subscriptions"]);
  assert.deepEqual(f.canceled, ["sub_1"]);
});

await check("a payment that finishes just before its page is closed is canceled too", async () => {
  const { f, deps } = fakeStripe({}, { checkouts: ["cs_1"] });
  const load = deps.loadStripe;
  deps.loadStripe = async () => ({ ...(await load()), closeCheckout: async () => { f.subs.sub_new = "active"; return { status: "complete" }; } });
  assert.equal((await deleteWith(deps)).deleted, true);
  assert.deepEqual(f.canceled, ["sub_new"]);
});

await check("a customer already deleted in Stripe doesn't block the deletion", async () => {
  // Stripe answers "no such customer" for its checkouts, and an ended list for its subscriptions.
  const { deps } = fakeStripe({ sub_1: "canceled" });
  const load = deps.loadStripe;
  deps.loadStripe = async () => ({ ...(await load()), listOpenCheckouts: async () => { throw stripeError("resource_missing", "No such customer"); } });
  assert.equal((await deleteWith(deps)).deleted, true);
});

await check("a payment page that won't close stops the deletion, still cancels the membership, and a retry finishes", async () => {
  const { f, deps } = fakeStripe({ sub_1: "active" }, { checkouts: ["cs_1"], failing: new Set(["cs_1"]) });
  const first = await deleteWith(deps);
  assert.equal(first.deleted, false);
  assert.equal(first.error?.message, MEMBERSHIP_CANCEL_FAILED);
  assert.deepEqual(f.canceled, ["sub_1"]);
  assert.match(f.logs[0], /cs_1/);
  assert.doesNotMatch(f.logs[0], /@/);
  f.failing.clear();
  assert.equal((await deleteWith(deps)).deleted, true);
});

await check("deleteMyAccount cancels before anything is deleted, through the guarded Stripe client, and the message is translated", () => {
  const src = readFileSync(new URL("../src/lib/account.functions.ts", import.meta.url), "utf8");
  const cancel = src.indexOf("await cancelMembershipForDeletion(");
  assert.ok(cancel > 0);
  for (const later of ["await deleteAccountMedia(", ".delete()", "await finishAccountDeletion("]) {
    assert.ok(src.indexOf(later) > cancel, `${later} must come after the cancellation`);
  }
  assert.match(src, /getBillingStripe\(\)/);
  assert.doesNotMatch(src, /\bgetStripe\(\)|^import .*stripe/im, "never the unguarded client, never loaded up front");
  const t = ((_k: string, d: string) => `nl:${d}`) as never;
  assert.equal(translateServerError(MEMBERSHIP_CANCEL_FAILED, t), `nl:${MEMBERSHIP_CANCEL_FAILED}`);
});

// ---------------- a membership that starts while the account is deleted ----------------

/** The second look, with what Brittany would be told. */
async function lookAgain(f: ReturnType<typeof fakeStripe>, email: () => void = () => {}) {
  const told: LateMembership[] = [];
  await endLateMemberships({ loadStripe: f.deps.loadStripe, logError: f.deps.logError, tellBrittany: async (w) => { email(); told.push(w); } }, "cus_1");
  return told;
}

await check("a membership created after the cancel step is ended once the account is gone, and Brittany is told once", async () => {
  const f = fakeStripe({ sub_old: "trialing" });
  await cancelMembershipForDeletion(f.deps, USER);
  f.subs.sub_late = "trialing";
  assert.deepEqual(await lookAgain(f), [{ ended: true, subscriptionId: "sub_late" }]);
  assert.equal(f.subs.sub_late, "canceled");
  assert.deepEqual(await lookAgain(f), [], "nothing left, nothing sent");
});

await check("an ordinary deletion sends no email, nor does one Stripe's webhook ended first", async () => {
  const f = fakeStripe({ sub_old: "trialing" });
  await cancelMembershipForDeletion(f.deps, USER);
  assert.deepEqual(await lookAgain(f), []);
  // Listed as live, then gone by the time we cancel it: someone else ended it.
  const raced = fakeStripe({ sub_late: "trialing" });
  const load = raced.deps.loadStripe;
  raced.deps.loadStripe = async () => ({ ...(await load()), cancelNow: async () => { throw stripeError("resource_missing", "gone"); } });
  assert.deepEqual(await lookAgain(raced), []);
});

await check("when Stripe can't be checked after the deletion, it never throws, and Brittany is asked to look", async () => {
  for (const failing of ["load", "list"]) {
    const f = fakeStripe({ sub_late: "trialing" }, { failing: new Set([failing]) });
    assert.deepEqual(await lookAgain(f), [{ ended: false, customerId: "cus_1" }]);
    assert.doesNotMatch(f.f.logs.join("\n"), /jo@example|sk_test/);
  }
  const f = fakeStripe({ sub_late: "trialing" });
  await lookAgain(f, () => { throw new Error("Brevo is down"); });
  assert.equal(f.subs.sub_late, "canceled", "a failed email changes nothing");
});

await check("deleteMyAccount looks again only after the account is gone", () => {
  const src = readFileSync(new URL("../src/lib/account.functions.ts", import.meta.url), "utf8");
  assert.ok(src.indexOf("await endLateMemberships(") > src.indexOf("await finishAccountDeletion("));
});

// ---------------- the PostHog request ----------------

await check("asks PostHog to delete the person, their events and recordings, by hashed id", async () => {
  process.env.POSTHOG_PERSONS_API_KEY = "phx_test_key";
  const calls = stubFetch(() => new Response("{}", { status: 202 }));
  try {
    const out = await deletePostHogPerson(USER);
    assert.deepEqual(out, { ok: true });
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, "https://us.posthog.com/api/projects/516103/persons/bulk_delete/");
    assert.equal(calls[0].init.method, "POST");
    assert.equal((calls[0].init.headers as Record<string, string>).Authorization, "Bearer phx_test_key");
    const body = JSON.parse(String(calls[0].init.body));
    assert.deepEqual(body, {
      distinct_ids: [await hashUserId(USER)],
      delete_events: true,
      delete_recordings: true,
    });
    // Never the raw account id.
    assert.ok(!String(calls[0].init.body).includes(USER));
  } finally { restore(); }
});

await check("no key configured: nothing is sent, and it is logged", async () => {
  const calls = stubFetch(() => new Response("{}", { status: 202 }));
  const logs = quiet();
  try {
    assert.deepEqual(await deletePostHogPerson(USER), { ok: false, reason: "not_configured" });
    assert.equal(calls.length, 0);
    assert.ok(logs.some((l) => l.includes("POSTHOG_PERSONS_API_KEY not set")));
  } finally { restore(); }
});

await check("PostHog error or outage: reported, never thrown, no id in the log", async () => {
  process.env.POSTHOG_PERSONS_API_KEY = "phx_test_key";
  const hashed = (await hashUserId(USER))!;
  const logs = quiet();
  try {
    stubFetch(() => new Response("nope", { status: 403 }));
    assert.deepEqual(await deletePostHogPerson(USER), { ok: false, reason: "http_403" });
    stubFetch(() => { throw new Error("network down"); });
    assert.deepEqual(await deletePostHogPerson(USER), { ok: false, reason: "request_failed" });
    assert.ok(logs.length >= 2);
    for (const l of logs) {
      assert.ok(!l.includes(USER) && !l.includes(hashed), `log leaked an id: ${l}`);
    }
  } finally { restore(); }
});

if (failed) process.exit(1);
