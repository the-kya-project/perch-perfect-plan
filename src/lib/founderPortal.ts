// Our own copies of Stripe's portal settings, for the two kinds of member the
// default page isn't right for.
//
// A free trial with no card (trialPortal): the same page, but a move to a
// cheaper plan happens at once. Nothing is paid, so there's nothing to wait
// for, and making it wait would have Stripe swap "pause when the trial ends" for
// an unpaid invoice (found in test mode, Jan 1, 2027).
//
// A founder's version of Stripe's general page (the Customer Portal): the same
// as everyone's, without switching plans. The $15 founding price isn't for
// sale, so a founder who switched there would have no way back to it.
//
// Used only when Stripe turns down the direct link to a card or a cancellation
// (openPortal, yourAccount.ts). Stripe keeps portal settings as saved copies,
// so this finds the founders' copy, or makes it, and brings it in step with the
// default page each time. Nothing to set up by hand in Stripe.
import type Stripe from "stripe";

const MARK = "kya_founders";
const TRIAL_MARK = "kya_trials";

type Configurations = Pick<Stripe["billingPortal"]["configurations"], "list" | "create" | "update" | "retrieve">;

/** The default page's settings, with plan switching off. */
export function founderPortalFeatures(f: Stripe.BillingPortal.Configuration.Features): Stripe.BillingPortal.ConfigurationCreateParams.Features {
  const c = f.subscription_cancel;
  return {
    customer_update: f.customer_update.enabled ? { enabled: true, allowed_updates: f.customer_update.allowed_updates } : { enabled: false },
    invoice_history: { enabled: f.invoice_history.enabled },
    payment_method_update: { enabled: f.payment_method_update.enabled },
    subscription_cancel: c.enabled
      ? { enabled: true, mode: c.mode, proration_behavior: c.proration_behavior, cancellation_reason: { enabled: c.cancellation_reason.enabled, options: c.cancellation_reason.options } }
      : { enabled: false },
    subscription_update: { enabled: false },
  };
}

/** The ID of the founders' page. Throws rather than ever answering with the
 *  default one. */
export async function founderPortal(configurations: Configurations): Promise<string> {
  const { data } = await configurations.list({ active: true, limit: 100 });
  const usual = data.find((c) => c.is_default);
  if (!usual) throw new Error("Stripe has no default portal settings");
  const features = founderPortalFeatures(usual.features);
  const ours = data.find((c) => c.metadata?.kind === MARK && !c.is_default);
  const saved = ours
    ? await configurations.update(ours.id, { features })
    : await configurations.create({ features, metadata: { kind: MARK } });
  if (saved.features.subscription_update.enabled) throw new Error("the founders' portal settings still switch plans");
  return saved.id;
}

/** The default page's settings, with no plan change left waiting. */
export function trialPortalFeatures(f: Stripe.BillingPortal.Configuration.Features): Stripe.BillingPortal.ConfigurationCreateParams.Features {
  const u = f.subscription_update;
  if (!u.products?.length) throw new Error("the plans on Stripe's page couldn't be read");
  return {
    ...founderPortalFeatures(f),
    subscription_update: {
      enabled: true,
      default_allowed_updates: u.default_allowed_updates,
      proration_behavior: u.proration_behavior,
      trial_update_behavior: u.trial_update_behavior,
      products: u.products.map((p) => ({ product: p.product, prices: p.prices })),
      schedule_at_period_end: { conditions: [] },
    },
  };
}

/** The ID of the page for a trial with no card: the usual one unless it makes
 *  plan changes wait. */
export async function trialPortal(configurations: Configurations): Promise<string> {
  const { data } = await configurations.list({ active: true, limit: 100 });
  const found = data.find((c) => c.is_default);
  if (!found) throw new Error("Stripe has no default portal settings");
  const u = found.features.subscription_update;
  if (!u.enabled || !u.schedule_at_period_end?.conditions.length) return found.id;
  // Stripe leaves the list of plans out unless it's asked for.
  const usual = await configurations.retrieve(found.id, { expand: ["features.subscription_update.products"] });
  const features = trialPortalFeatures(usual.features);
  const ours = data.find((c) => c.metadata?.kind === TRIAL_MARK && !c.is_default);
  const saved = ours
    ? await configurations.update(ours.id, { features })
    : await configurations.create({ features, metadata: { kind: TRIAL_MARK } });
  if (saved.features.subscription_update.schedule_at_period_end?.conditions.length) throw new Error("the trial portal settings still make plan changes wait");
  return saved.id;
}
