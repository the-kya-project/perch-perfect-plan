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

type Configurations = Pick<Stripe["billingPortal"]["configurations"], "list" | "create" | "update">;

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
