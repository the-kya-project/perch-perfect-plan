// Your account's server functions (/your-account, backlog 1.25 step 4), for
// the same two kinds of visitor as checkout: someone the iPhone app sent to
// their browser (the one-hour pass) and someone signed in here. Switched off
// with web billing, like checkout. Anyone with a membership gets in, even while
// the Flock is closed (`open` false); only joining waits for it. The rules are in yourAccount.ts.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { barred, recordRow, storeChannel } from "./billing.functions";
import type { CheckoutVia } from "./checkout";
import type { CheckoutPerson } from "./checkout.functions";
import { giftCover, type GiftCover } from "./freeTime";
import type { AccountSub, PaidMembership, PortalFor, PortalResult, Receipt } from "./yourAccount";

const via = z.enum(["app", "account"]);

export type AccountState =
  | { kind: "off" | "signed_out" | "ended" }
  | { kind: "none"; me: CheckoutPerson; endedOn: string | null }
  /** Founders, gifts and adopters without a paid membership, and removed accounts. */
  | { kind: "held"; me: CheckoutPerson }
  /** `endsOn`: canceled at Apple or Google, and still running until then. */
  | { kind: "store"; me: CheckoutPerson; open: boolean; source: "apple" | "google"; endsOn: string | null; gift: GiftCover | null }
  | { kind: "paid"; me: CheckoutPerson; open: boolean; paid: PaidMembership; gift: GiftCover | null };

const RECEIPTS = 24;

async function subscriptions(customer: string): Promise<AccountSub[]> {
  const { getBillingStripe } = await import("./stripe.server");
  const { readWithSwitch, reportUnreadSwitch } = await import("./billingStripeOps");
  const { data } = await readWithSwitch((all) => getBillingStripe().subscriptions.list({
    customer, status: "all", limit: 100, expand: ["data.default_payment_method", ...(all ? ["data.schedule"] : [])],
  }), reportUnreadSwitch("serverfn:getYourAccount", "server_fn_middleware"));
  return data as unknown as AccountSub[];
}

async function receiptsOf(customer: string): Promise<Receipt[]> {
  const { getBillingStripe } = await import("./stripe.server");
  const { data } = await getBillingStripe().invoices.list({ customer, status: "paid", limit: RECEIPTS });
  return data
    .filter((i) => i.id && i.amount_paid > 0 && i.hosted_invoice_url)
    .map((i) => ({ id: i.id!, date: new Date((i.status_transitions.paid_at ?? i.created) * 1000).toISOString(), cents: i.amount_paid, url: i.hosted_invoice_url! }));
}

/** A gift besides the membership. A failure only leaves the note off. */
async function giftOf(userId: string): Promise<GiftCover | null> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await (supabaseAdmin as any).from("entitlements").select("source, plan, status, starts_at, current_period_end").eq("user_id", userId).eq("source", "gift");
  return giftCover(data ?? []);
}

async function storeEndsOn(userId: string, source: "apple" | "google"): Promise<string | null> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await (supabaseAdmin as any).from("entitlements").select("status, will_renew, current_period_end")
    .eq("user_id", userId).eq("source", source).order("created_at", { ascending: false }).limit(1);
  const row = data?.[0];
  return row?.will_renew === false && (row.status === "active" || row.status === "trialing") ? row.current_period_end : null;
}

/** Stripe's own answer for the next charge, discounts and credit included. */
async function nextCharge(sub: AccountSub): Promise<number | null> {
  if (sub.status !== "active" && sub.status !== "trialing") return null;
  if (sub.cancel_at_period_end || sub.cancel_at) return null;
  // A trial with no card pauses at its end, so there is no next charge and
  // Stripe answers "not found". The page asks for a card instead.
  if (sub.status === "trialing" && !sub.default_payment_method) return null;
  try {
    const { getBillingStripe } = await import("./stripe.server");
    return (await getBillingStripe().invoices.createPreview({ subscription: sub.id })).amount_due;
  } catch (err) {
    console.error("[your account] next charge unknown", err instanceof Error ? err.message : err);
    return null;
  }
}

function cardOf(sub: AccountSub): PaidMembership["card"] {
  const method = sub.default_payment_method as { card?: { brand: string; last4: string } } | string | null | undefined;
  return method && typeof method !== "string" && method.card ? { brand: method.card.brand, last4: method.card.last4 } : null;
}

export const getYourAccount = createServerFn({ method: "POST" })
  /** `back`: they've just been on Stripe's page, so our record is brought up to
   *  date now instead of when Stripe's message arrives. */
  .inputValidator((d: { via: CheckoutVia; back?: boolean }) => z.object({ via, back: z.boolean().optional() }).parse(d))
  .handler(async ({ data }): Promise<AccountState> => {
    const { customerOf, held, member, who } = await import("./checkoutPerson.server");
    const p = await member(data.via);
    if (typeof p === "string") return { kind: p };
    const { userId, open } = p;
    const me = await who(userId);
    // Looking isn't an attempt to get back in, so nothing is noted.
    const { flockDoor } = await import("./removalBilling.server");
    if (await flockDoor(userId)) return open ? { kind: "held", me } : { kind: "off" };
    const { billingPrices } = await import("./stripe.server");
    const { currentSub, describeSub, endedOn } = await import("./yourAccount");
    const prices = billingPrices();
    const customer = await customerOf(userId);
    const subs = customer ? await subscriptions(customer) : [];
    const sub = currentSub(subs, prices);
    if (customer && sub) {
      if (data.back) await recordRow(userId, sub).catch((err) => console.error("[your account] record failed", err instanceof Error ? err.message : err));
      const [receipts, nextCents] = await Promise.all([receiptsOf(customer), nextCharge(sub)]);
      const paid = describeSub(sub, prices, { receipts, nextCents, card: cardOf(sub) });
      if (paid) return { kind: "paid", me, open, paid, gift: await giftOf(userId) };
    }
    const source = await storeChannel(userId);
    if (source) return { kind: "store", me, open, source, endsOn: await storeEndsOn(userId, source), gift: await giftOf(userId) };
    // Nothing of theirs to manage, and the Flock is closed to them: Home.
    if (!open) return { kind: "off" };
    if (await held(userId)) return { kind: "held", me };
    return { kind: "none", me, endedOn: endedOn(subs) };
  });

export const openAccountPortal = createServerFn({ method: "POST" })
  .inputValidator((d: { via: CheckoutVia; what: PortalFor; locale: "en" | "nl" }) =>
    z.object({ via, what: z.enum(["card", "plan", "cancel"]), locale: z.enum(["en", "nl"]) }).parse(d))
  .handler(async ({ data }): Promise<PortalResult | { ok: false; reason: "off" | "signed_out" | "ended" }> => {
    const { customerOf, member } = await import("./checkoutPerson.server");
    const p = await member(data.via);
    if (typeof p === "string") return { ok: false, reason: p };
    const { getRequest } = await import("@tanstack/react-start/server");
    const { billingPrices, getBillingStripe } = await import("./stripe.server");
    const { ACCOUNT_PATH, openPortal } = await import("./yourAccount");
    const { founderPortal, trialPortal } = await import("./founderPortal");
    const back = new URL(ACCOUNT_PATH, new URL(getRequest().url).origin);
    if (data.via === "app") back.searchParams.set("via", "app");
    back.searchParams.set("back", "1");
    const portal = getBillingStripe().billingPortal;
    return openPortal({
      barred: () => barred(p.userId, "checkout"),
      existingCustomer: () => customerOf(p.userId),
      customerSubscriptions: subscriptions,
      settings: async () => {
        const c = (await portal.configurations.list({ is_default: true, active: true, limit: 1 })).data[0];
        const u = c?.features.subscription_update;
        return c ? { id: c.id, planChanges: !!u?.enabled, keepsTrial: u?.trial_update_behavior === "continue_trial" } : null;
      },
      founderPage: () => founderPortal(portal.configurations),
      trialPage: () => trialPortal(portal.configurations),
      open: async (params) => (await portal.sessions.create(params as never)).url,
    }, { what: data.what, prices: billingPrices(), locale: data.locale, returnUrl: back.toString() });
  });

/** Signing out of a visit from the app: the pass stops working at once. */
export const endAccountVisit = createServerFn({ method: "POST" }).handler(async (): Promise<{ ok: boolean }> => {
  try {
    const { endPass } = await import("./webSignin.server");
    await endPass();
    return { ok: true };
  } catch (err) {
    console.error("[your account] sign out failed", err instanceof Error ? err.message : err);
    return { ok: false };
  }
});
