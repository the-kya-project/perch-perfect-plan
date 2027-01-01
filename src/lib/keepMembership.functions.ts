// "Keep my membership" on Your account, on Membership and in the app on US App
// Store iPhones (backlog 1.25). The rules are in keepMembership.ts. Switched off
// with web billing (webBillingAccess.ts: one account only on the live site). Neither
// function takes a subscription, customer or account from the page.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { barred, recordRow, storeChannel } from "./billing.functions";
import type { CheckoutVia } from "./checkout";
import type { KeepDeps, KeepLook, KeepResult } from "./keepMembership";
import type { AccountSub } from "./yourAccount";

const input = (d: { via: CheckoutVia }) => z.object({ via: z.enum(["app", "account"]) }).parse(d);

async function depsFor(userId: string): Promise<KeepDeps> {
  const { getBillingStripe } = await import("./stripe.server");
  const { customerOf } = await import("./checkoutPerson.server");
  const stripe = getBillingStripe();
  return {
    barred: () => barred(userId, "checkout"),
    storeMember: async () => (await storeChannel(userId)) !== null,
    existingCustomer: () => customerOf(userId),
    customerSubscriptions: async (customer) => (await stripe.subscriptions.list({ customer, status: "all", limit: 100 })).data as unknown as AccountSub[],
    update: async (id, change) => (await stripe.subscriptions.update(id, change)) as unknown as AccountSub,
    record: (sub) => recordRow(userId, sub),
  };
}

export const getKeepOffer = createServerFn({ method: "POST" })
  .inputValidator(input)
  .handler(async ({ data }): Promise<KeepLook> => {
    const { member } = await import("./checkoutPerson.server");
    const p = await member(data.via);
    if (typeof p === "string") return { kind: "error" };
    const { billingPrices } = await import("./stripe.server");
    const { lookToKeep } = await import("./keepMembership");
    return lookToKeep(await depsFor(p.userId), billingPrices());
  });

export const keepMyMembership = createServerFn({ method: "POST" })
  .inputValidator(input)
  .handler(async ({ data }): Promise<KeepResult> => {
    const { member } = await import("./checkoutPerson.server");
    const p = await member(data.via);
    if (typeof p === "string") return { ok: false, reason: "error" };
    const { billingPrices } = await import("./stripe.server");
    const { keepMembership } = await import("./keepMembership");
    const kept = await keepMembership(await depsFor(p.userId), billingPrices());
    if (kept.ok) {
      // A gift they have goes ahead of the charge that's coming back.
      const { settleFreeTimeQuietly } = await import("./freeTime.server");
      await settleFreeTimeQuietly(p.userId);
    }
    return kept;
  });
