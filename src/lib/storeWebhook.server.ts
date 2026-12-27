/**
 * The real RevenueCat and database behind storeWebhook.ts (backlog 1.22).
 * Server only. Env (Vercel, server only):
 *   IAP_ENABLED                "true" turns store billing on (with BILLING_ENABLED)
 *   REVENUECAT_SECRET_KEY      RevenueCat secret API key (sk_…), to re-read subscribers
 *   REVENUECAT_WEBHOOK_SECRET  the Authorization value set on RevenueCat's webhook
 *   REVENUECAT_IOS_KEY         RevenueCat public SDK key for the iOS app (appl_…)
 *   REVENUECAT_ANDROID_KEY     RevenueCat public SDK key for the Android app (goog_…)
 *   IAP_TEST_ACCOUNT_ID        the one account that may buy in Production while
 *                              purchases are sandbox only (storeTestAccess.ts)
 */
import type { RcSubscriber, StoreRow } from "./storeBilling";
import type { StoreDeps } from "./storeWebhook";
import { mayRecordStorePurchase } from "./storeTestAccess";

export class RevenueCatNotConfigured extends Error {}

export async function storeDeps(): Promise<StoreDeps> {
  const key = process.env.REVENUECAT_SECRET_KEY;
  if (!key) throw new RevenueCatNotConfigured("REVENUECAT_SECRET_KEY not set");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const db = supabaseAdmin as any;
  return {
    mayRecord: (userId, source) => mayRecordStorePurchase(process.env, userId, source),
    fetchSubscriber: async (userId) => {
      const res = await fetch(`https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(userId)}`, {
        headers: { Authorization: `Bearer ${key}`, Accept: "application/json" },
      });
      if (!res.ok) throw new Error(`RevenueCat subscriber read failed: ${res.status}`);
      const body = (await res.json()) as { subscriber?: RcSubscriber };
      return body.subscriber ?? {};
    },
    record: async (userId: string, row: StoreRow) => {
      const { error } = await db.rpc("billing_record_store_subscription", {
        p_user_id: userId, p_source: row.source, p_external_ref: row.externalRef, p_plan: row.plan,
        p_status: row.status, p_product_id: row.productId, p_current_period_end: row.currentPeriodEnd,
        p_cancel_at_period_end: row.cancelAtPeriodEnd, p_will_renew: row.willRenew, p_trial_end: row.trialEnd,
      });
      if (error) throw new Error(`billing_record_store_subscription failed: ${error.message}`);
    },
    settleBarred: async (userId) => {
      const { flockDoor, tellBrittany } = await import("./removalBilling.server");
      try {
        if (await flockDoor(userId)) await tellBrittany(userId);
      } catch (err) {
        // The 15-minute hook tells her instead.
        console.error(`[flock removal] user=${userId}: store alert not sent yet`, err instanceof Error ? err.message : err);
      }
    },
    claimEvent: async (provider, eventId, type, objectId) => {
      const { data, error } = await db.rpc("billing_claim_event", { p_provider: provider, p_event_id: eventId, p_event_type: type, p_object_id: objectId });
      if (error) throw new Error(`billing_claim_event failed: ${error.message}`);
      return data === true;
    },
    finishEvent: async (provider, eventId, outcome) => {
      const { error } = await db.rpc("billing_finish_event", { p_provider: provider, p_event_id: eventId, p_outcome: outcome });
      if (error) throw new Error(`billing_finish_event failed: ${error.message}`);
    },
  };
}
