/**
 * Stripe's own script, which draws the card fields and the Apple Pay and
 * Google Pay buttons on /checkout. It has to come from js.stripe.com (Stripe's
 * rule, so card numbers never pass through us), and it's fetched only once
 * checkout is ready for this person: no other page ever loads it.
 *
 * Only the parts we use are typed. The version matches the server library's.
 */
export type StripeError = { type?: string; code?: string; decline_code?: string; message?: string };
export type WalletReady = { availablePaymentMethods?: { applePay?: boolean; googlePay?: boolean } };
export type WalletClick = { resolve(options: Record<string, unknown>): void };
export type WalletConfirm = { paymentFailed(options: { reason: "fail" }): void };

export type StripeElement = {
  mount(node: HTMLElement): void;
  destroy(): void;
  on(event: "ready", fn: (e: WalletReady) => void): void;
  on(event: "click", fn: (e: WalletClick) => void): void;
  on(event: "confirm", fn: (e: WalletConfirm) => void): void;
  on(event: "loaderror", fn: () => void): void;
};
export type StripeElements = {
  create(type: "payment" | "expressCheckout", options: Record<string, unknown>): StripeElement;
  update(options: Record<string, unknown>): void;
  submit(): Promise<{ error?: StripeError }>;
};
export type StripeJs = {
  elements(options: Record<string, unknown>): StripeElements;
  confirmSetup(options: Record<string, unknown>): Promise<{ error?: StripeError }>;
  confirmPayment(options: Record<string, unknown>): Promise<{ error?: StripeError }>;
};

const SRC = "https://js.stripe.com/dahlia/stripe.js";
type WithStripe = Window & { Stripe?: (key: string, options?: { locale?: string }) => StripeJs };
let loading: Promise<void> | null = null;

export async function loadStripeJs(key: string, locale: string): Promise<StripeJs> {
  const w = window as WithStripe;
  if (!w.Stripe) {
    loading ??= new Promise<void>((resolve, reject) => {
      const s = document.createElement("script");
      s.src = SRC;
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => { s.remove(); loading = null; reject(new Error("Stripe.js didn't load")); };
      document.head.appendChild(s);
    });
    await loading;
  }
  if (!w.Stripe) throw new Error("Stripe.js didn't start");
  return w.Stripe(key, { locale });
}
