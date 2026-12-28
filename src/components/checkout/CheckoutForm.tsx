// Checkout (backlog 1.25, screen 3): plan, payment and order summary, one
// column on a phone and two on a computer, close to the Patreon page Brittany
// is modeling. Card fields and the Apple Pay and Google Pay buttons are
// Stripe's own, drawn by Stripe inside its frames; nothing typed there reaches
// our page or server. What's due comes from checkout.ts, the same rules the
// server charges by, and the server refuses if the two ever disagree.
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import { ChevronDown, CreditCard, Lock } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { Trans, useTranslation } from "react-i18next";
import { K } from "@/components/kya";
import { CheckoutFrame, goldButton, goldStyle, INK, LINE, SOFT } from "@/components/checkout/CheckoutParts";
import { applePayRecurring, checkoutMode, payProblem, termsFor, type CheckoutVia, type Discount, type PayProblem, type Terms } from "@/lib/checkout";
import { checkDiscount, endCheckout, startCheckout, type CheckoutState } from "@/lib/checkout.functions";
import type { FinishResult } from "@/lib/checkoutStart";
import { billingDay } from "@/lib/billing";
import { pickLocale } from "@/lib/i18n/config";
import { CARD_PHOTOS, money, type Period } from "@/lib/joinSettings";
import { ACCOUNT_PATH } from "@/lib/yourAccount";
import { loadStripeJs, type StripeElements, type StripeError, type StripeJs } from "@/lib/stripeJs";

type Ready = Extract<CheckoutState, { kind: "ready" }>;
export type Done = Extract<FinishResult, { ok: true }>;
type Method = "apple" | "google" | "card";
type Problem = PayProblem | "bad_promo" | "price_changed" | "stripe" | "unsure";

/** Answers after which there's nothing left to do on this page: it asks the
 *  server again, which says why. */
const LEAVES = new Set(["ended", "signed_out", "off", "member", "store_member", "held", "removed"]);

/** "$300.00", as a receipt writes it. */
export const usd = (cents: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);
const short = (cents: number) => money(cents / 100);
type T = ReturnType<typeof useTranslation>["t"];

/** Asks our server to finish, a few times: a payment can take a moment to be
 *  confirmed. */
export async function finishWith(finish: () => Promise<FinishResult | { ok: false; reason: string }>) {
  for (let i = 0; ; i++) {
    const r = await finish().catch(() => ({ ok: false as const, reason: "error" }));
    if (r.ok || i >= 4 || (r.reason !== "not_paid" && r.reason !== "error")) return r;
    await new Promise((resolve) => setTimeout(resolve, 1500));
  }
}

function problemText(t: T, p: Problem): string {
  switch (p) {
    case "funds": return t("flock.checkout.problemFunds", "Your bank declined this card because there isn't enough available on it. You weren't charged. Try another card or another way to pay.");
    case "expired": return t("flock.checkout.problemExpired", "This card has expired. You weren't charged. Check the date, or use another card.");
    case "cvc": return t("flock.checkout.problemCvc", "The security code doesn't match this card. You weren't charged. Check the code and try again.");
    case "number": return t("flock.checkout.problemNumber", "That card number isn't right. You weren't charged. Check it and try again.");
    case "postcode": return t("flock.checkout.problemPostcode", "The postal code doesn't match this card. You weren't charged. Check it and try again.");
    case "bank_check": return t("flock.checkout.problemBank", "Your bank couldn't confirm it was you. You weren't charged. Try again and follow your bank's steps, or use another card.");
    case "declined": return t("flock.checkout.problemDeclined", "Your bank declined this card. You weren't charged. Try another card, or call your bank to ask why.");
    case "try_again": return t("flock.checkout.problemTryAgain", "Something went wrong and you weren't charged. Please try again.");
    case "check_fields": return t("flock.checkout.problemFields", "Check the card details marked in red.");
    case "bad_promo": return t("flock.checkout.problemCode", "That code doesn't work for this membership.");
    case "price_changed": return t("flock.checkout.problemChanged", "Something about this membership just changed, so nothing was started and you weren't charged. Reload the page to see the latest price.");
    case "stripe": return t("flock.checkout.problemLoad", "We couldn't load the card fields. Check your connection, then reload the page.");
    case "unsure": return t("flock.checkout.problemUnsure", "Your card was accepted, but we're still setting up your membership. Please don't pay again. Reload this page in a minute.");
  }
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="m-0 text-[18px] font-[700] leading-[1.3]" style={{ fontFamily: "inherit" }}>{title}</h2>
      {children}
    </section>
  );
}

const field = { fontFamily: '"DM Sans", system-ui, sans-serif', fontSizeBase: "16px", colorPrimary: INK, colorText: INK, colorTextSecondary: SOFT, colorDanger: "#b3261e", borderRadius: "10px", spacingUnit: "4px" };
const appearance = {
  theme: "stripe",
  variables: field,
  rules: { ".Input": { border: "1px solid #8a8a90", boxShadow: "none" }, ".Input:focus": { border: `1px solid ${INK}`, boxShadow: `0 0 0 1px ${INK}` }, ".Label": { fontSize: "14px", fontWeight: "500" } },
};

export function CheckoutForm({ state, via, startWith, onDone, onEnded }: { state: Ready; via: CheckoutVia; startWith: Problem | null; onDone: (d: Done) => void; onEnded: () => void }) {
  const { t, i18n } = useTranslation();
  const locale = pickLocale(i18n.language);
  const { membership, options } = state;
  const name = membership === "crew" ? t("flock.billing.crewTitle", "Kya's Crew") : t("flock.cards.flock", "The Flock");

  const [period, setPeriod] = useState<Period>(state.period);
  const [method, setMethod] = useState<Method>("card");
  const [wallets, setWallets] = useState({ apple: false, google: false });
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(startWith);
  const [promo, setPromo] = useState<{ discount: Discount; fits: Record<Period, boolean> } | null>(null);

  const option = options[period];
  const terms = useMemo<Terms>(
    () => termsFor({ priceCents: option.priceCents, discount: promo?.fits[period] ? promo.discount : null, trial: option.trial, trialEnd: option.trialEnd }),
    [option, promo, period],
  );
  const mode = checkoutMode(terms.dueTodayCents);
  const code = promo?.fits[period] ? promo.discount.code : undefined;

  const startFn = useServerFn(startCheckout);
  const endFn = useServerFn(endCheckout);
  const alertRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => { if (problem) alertRef.current?.scrollIntoView({ block: "nearest" }); }, [problem]);

  // ── Stripe's fields ────────────────────────────────────────────────────────
  const cardBox = useRef<HTMLDivElement>(null);
  const appleBox = useRef<HTMLDivElement>(null);
  const googleBox = useRef<HTMLDivElement>(null);
  const stripe = useRef<StripeJs | null>(null);
  const groups = useRef<Partial<Record<Method, StripeElements>>>({});
  const [loaded, setLoaded] = useState(false);

  // Stripe's buttons keep the functions they were given first, so they read
  // the newest plan, code and amount from here.
  const now = useRef({ terms, period, code, busy, trialEnd: option.trialEnd });
  now.current = { terms, period, code, busy, trialEnd: option.trialEnd };

  const pay = async (how: Method, sheet?: { paymentFailed(o: { reason: "fail" }): void }) => {
    const elements = groups.current[how];
    if (!elements || !stripe.current || now.current.busy) return;
    const { terms, period, code } = now.current;
    setBusy(true);
    setProblem(null);
    const fail = (p: Problem) => { sheet?.paymentFailed({ reason: "fail" }); setProblem(p); setBusy(false); };
    try {
      const checked = await elements.submit();
      if (checked.error) return fail(payProblem(checked.error));
      const start = await startFn({ data: { via, membership, period, code, expectCents: terms.dueTodayCents } });
      if (!start.ok) {
        if (LEAVES.has(start.reason)) return onEnded();
        return fail(start.reason === "bad_promo" || start.reason === "price_changed" ? start.reason : "try_again");
      }
      const back = new URL("/checkout", window.location.origin);
      if (via === "app") back.searchParams.set("via", "app");
      back.searchParams.set("membership", membership);
      back.searchParams.set("plan", period);
      back.searchParams.set("ref", start.reference);
      // Most banks ask their question over the page. The few that need their
      // own page send people back to this address afterwards.
      const args = { elements, clientSecret: start.clientSecret, confirmParams: { return_url: back.toString() }, redirect: "if_required" };
      const confirmed: { error?: StripeError } = start.mode === "setup" ? await stripe.current.confirmSetup(args) : await stripe.current.confirmPayment(args);
      if (confirmed.error) return fail(payProblem(confirmed.error));
      const end = await finishWith(() => endFn({ data: { via, reference: start.reference } }));
      if (end.ok) return onDone(end);
      if (LEAVES.has(end.reason)) return onEnded();
      if (end.reason === "bad_promo" || end.reason === "price_changed") return fail(end.reason);
      setProblem("unsure");
      setBusy(false);
    } catch {
      fail("try_again");
    }
  };
  const payRef = useRef(pay);
  payRef.current = pay;

  useEffect(() => {
    let live = true;
    const made: { destroy(): void }[] = [];
    void (async () => {
      try {
        const s = await loadStripeJs(state.publishableKey, locale);
        if (!live || !cardBox.current || !appleBox.current || !googleBox.current) return;
        stripe.current = s;
        const cents = now.current.terms.dueTodayCents;
        const group = () => s.elements({
          ...(mode === "setup" ? { mode: "setup" } : { mode: "subscription", amount: cents }),
          currency: "usd", paymentMethodTypes: ["card"], setupFutureUsage: "off_session", appearance, fonts: [{ cssSrc: `${window.location.origin}/fonts/fonts.css` }],
        });
        const card = (groups.current.card = group()).create("payment", {
          layout: { type: "tabs" }, wallets: { applePay: "never", googlePay: "never", link: "never" }, terms: { card: "never" },
        });
        card.on("ready", () => { if (live) setLoaded(true); });
        card.on("loaderror", () => { if (live) setProblem("stripe"); });
        card.mount(cardBox.current);
        made.push(card);

        for (const [how, box] of [["apple", appleBox.current], ["google", googleBox.current]] as const) {
          const apple = how === "apple";
          const button = (groups.current[how] = group()).create("expressCheckout", {
            buttonHeight: 54,
            buttonType: { applePay: "subscribe", googlePay: "subscribe" },
            buttonTheme: { applePay: "black", googlePay: "black" },
            layout: { maxColumns: 1, overflow: "never" },
            paymentMethods: {
              applePay: apple ? (state.applePayEverywhere ? "always" : "auto") : "never",
              googlePay: apple ? "never" : "auto",
              link: "never", amazonPay: "never", paypal: "never", klarna: "never",
            },
          });
          // Offered only when Stripe says it works in this browser.
          button.on("ready", (e) => {
            const ok = apple ? e.availablePaymentMethods?.applePay : e.availablePaymentMethods?.googlePay;
            if (live && ok) setWallets((w) => ({ ...w, [how]: true }));
          });
          button.on("click", (e) => {
            const { terms, period, trialEnd } = now.current;
            const label = `Kya & Co.: ${name}`;
            e.resolve(apple ? {
              applePay: { recurringPaymentRequest: applePayRecurring({ terms, period, trialEnd, label, trialLabel: t("flock.checkout.freeTrial", "Free trial"), managementURL: `${window.location.origin}${ACCOUNT_PATH}` }) },
            } : {});
          });
          button.on("confirm", (e) => void payRef.current(how, e));
          button.mount(box);
          made.push(button);
        }
      } catch {
        if (live) setProblem("stripe");
      }
    })();
    return () => { live = false; made.forEach((m) => m.destroy()); groups.current = {}; setLoaded(false); };
    // Rebuilt only if the card goes from being checked to being charged (or back).
  }, [state.publishableKey, state.applePayEverywhere, mode, locale, name, t]);

  // Switching plan or adding a code changes the amount the fields are for.
  useEffect(() => {
    if (mode === "payment") for (const g of Object.values(groups.current)) g?.update({ amount: terms.dueTodayCents });
  }, [mode, terms.dueTodayCents]);

  // ── Words ─────────────────────────────────────────────────────────────────
  const trial = terms.trial;
  const until = trial?.kind === "until" ? billingDay(trial.date, locale) : "";
  const top = !trial ? t("flock.checkout.welcomeBack", "Welcome back.")
    : trial.kind === "months" ? t("flock.checkout.freeMonths", "Your first {{count}} months are free.", { count: trial.count, defaultValue_one: "Your first month is free." })
      : trial.kind === "days" ? t("flock.checkout.freeDays", "Your first {{count}} days are free.", { count: trial.count, defaultValue_one: "Your first day is free." })
        : t("flock.checkout.freeUntil", "It's free until {{date}}.", { date: until });
  const each = (cents: number) => (period === "yearly" ? t("flock.checkout.aYear", "{{price}} a year", { price: usd(cents) }) : t("flock.checkout.aMonth", "{{price}} a month", { price: usd(cents) }));
  const amount = terms.stays ? each(terms.firstCents) : t("flock.checkout.thenFull", "{{first}}, then {{amount}} once your discount ends", { first: usd(terms.firstCents), amount: each(terms.priceCents) });
  const bold = !trial
    ? (terms.stays
      ? t("flock.checkout.payToday", "You'll pay {{today}} today, then {{amount}} until you cancel.", { today: usd(terms.firstCents), amount: each(terms.firstCents) })
      : t("flock.checkout.payTodayDiscount", "You'll pay {{today}} today, then {{amount}} once your discount ends, until you cancel.", { today: usd(terms.firstCents), amount: each(terms.priceCents) }))
    : trial.kind === "months" ? t("flock.checkout.afterMonths", "After {{count}} months, you'll pay {{amount}}. Cancel before then and you'll pay nothing.", { count: trial.count, amount, defaultValue_one: "After {{count}} month, you'll pay {{amount}}. Cancel before then and you'll pay nothing." })
      : trial.kind === "days" ? t("flock.checkout.afterDays", "After {{count}} days, you'll pay {{amount}}. Cancel before then and you'll pay nothing.", { count: trial.count, amount, defaultValue_one: "After {{count}} day, you'll pay {{amount}}. Cancel before then and you'll pay nothing." })
        : t("flock.checkout.afterDate", "On {{date}}, you'll pay {{amount}}. Cancel before then and you'll pay nothing.", { date: until, amount });
  const saving = options.monthly.priceCents * 12 - options.yearly.priceCents;

  const choose = (p: Period) => { setPeriod(p); setProblem(null); };
  const plan = (p: Period) => {
    const on = p === period;
    const cents = p === "yearly" ? options.yearly.priceCents / 12 : options.monthly.priceCents;
    return (
      <label key={p} data-testid={`plan-${p}`} className="flex min-h-[76px] cursor-pointer items-center gap-3.5 rounded-xl px-4 py-3 has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-[#1a1a1a]"
        style={{ boxShadow: `inset 0 0 0 ${on ? 2 : 1}px ${on ? INK : "#8a8a90"}` }}>
        <input type="radio" name="plan" value={p} checked={on} disabled={busy} onChange={() => choose(p)} className="size-5 shrink-0" style={{ accentColor: INK }} />
        <span className="flex min-w-0 grow flex-col">
          <span className="text-[16px] font-[700]">{p === "yearly" ? t("flock.billing.yearlyLabel", "Yearly") : t("flock.billing.monthlyLabel", "Monthly")}</span>
          <span className="text-[14px] leading-[1.4]" style={{ color: SOFT }}>{p === "monthly" ? t("flock.checkout.billedMonthly", "Billed every month.")
            : <>{t("flock.checkout.billedYearly", "{{price}} billed yearly.", { price: short(options.yearly.priceCents) })}{saving > 0 && <> <span className="whitespace-nowrap">{t("flock.checkout.save", "Save {{saving}}.", { saving: money(Math.floor(saving / 100)) })}</span></>}</>}</span>
        </span>
        <span className="shrink-0 whitespace-nowrap text-[16px] font-[700]">{short(cents)} <span className="font-[400]">{t("flock.cards.perMonth", "/ month")}</span></span>
      </label>
    );
  };

  const methods: { id: Method; label: string }[] = [
    ...(wallets.apple ? [{ id: "apple" as const, label: "Apple Pay" }] : []),
    ...(wallets.google ? [{ id: "google" as const, label: "Google Pay" }] : []),
    { id: "card", label: t("flock.checkout.card", "Credit or debit card") },
  ];
  // Stripe's button is drawn from the start, out of sight, because that's how
  // it finds out whether it works here.
  const away = "pointer-events-none absolute left-0 top-0 h-[54px] w-full opacity-0";

  return (
    <CheckoutFrame me={state.me} via={via} wide>
      <form onSubmit={(e: FormEvent) => { e.preventDefault(); if (method === "card") void pay("card"); }} aria-busy={busy}
        className="mx-auto grid max-w-[520px] gap-9 lg:max-w-none lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-16">
        <div className="flex flex-col gap-8">
          <div>
            <h1 className="m-0 text-[30px] font-[700] leading-[1.15] tracking-[-0.015em]" style={{ fontFamily: "inherit" }}>{name}</h1>
            <p data-testid="checkout-top" className="m-0 mt-1.5 text-[17px] leading-[1.4]" style={{ color: SOFT }}>{top}</p>
          </div>
          <Section title={t("flock.checkout.choosePlan", "Choose a plan")}>
            <div role="radiogroup" aria-label={t("flock.checkout.choosePlan", "Choose a plan")} className="flex flex-col gap-3">{plan("yearly")}{plan("monthly")}</div>
          </Section>
          <Section title={t("flock.checkout.paymentMethod", "Payment method")}>
            <div role="radiogroup" aria-label={t("flock.checkout.paymentMethod", "Payment method")} className="flex flex-col gap-3">
              {methods.map((m) => (
                <div key={m.id} className="rounded-xl" style={{ boxShadow: `inset 0 0 0 ${m.id === method ? 2 : 1}px ${m.id === method ? INK : "#8a8a90"}` }}>
                  <label data-testid={`pay-${m.id}`} className="flex min-h-[56px] cursor-pointer items-center gap-3.5 rounded-xl px-4 has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-[#1a1a1a]">
                    <input type="radio" name="method" value={m.id} checked={m.id === method} disabled={busy} onChange={() => { setMethod(m.id); setProblem(null); }} className="size-5 shrink-0" style={{ accentColor: INK }} />
                    <span className="grow text-[16px] font-[600]">{m.label}</span>
                    {m.id === "card" && <CreditCard aria-hidden="true" className="size-5" />}
                  </label>
                  {/* Kept while another way is picked, so nothing typed is lost. */}
                  {m.id === "card" && (
                    <div className="px-4 pb-4" hidden={method !== "card"}>
                      <div ref={cardBox} data-testid="card-fields" />
                      {!loaded && problem !== "stripe" && <p className="m-0 py-3 text-[15px]" style={{ color: SOFT }}>{t("flock.join.loading", "Loading")}</p>}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </Section>
        </div>

        <div className="lg:border-l lg:pl-10" style={{ borderColor: LINE }}>
          <div className="lg:sticky lg:top-8">
            <Section title={t("flock.apple.summary", "Order summary")}>
              <div className="flex items-center gap-3.5 pb-1">
                <img src={CARD_PHOTOS[membership].src} alt="" width={56} height={56} className="size-14 shrink-0 rounded-full object-cover" />
                <p className="m-0 grow text-[16px] font-[600] leading-[1.35]">{period === "yearly" ? t("flock.checkout.itemYearly", "{{name}}, yearly", { name }) : t("flock.checkout.itemMonthly", "{{name}}, monthly", { name })}</p>
                <span data-testid="line-price" className="text-[16px]">{usd(terms.priceCents)}</span>
              </div>
              <DiscountCode via={via} membership={membership} applied={promo?.discount.code ?? null} off={terms.offCents} disabled={busy} onChange={(p) => { setPromo(p); setProblem(null); }} />
              <div className="flex justify-between gap-4 border-t pt-4 text-[17px] font-[700]" style={{ borderColor: LINE }}>
                <span>{t("flock.apple.dueToday", "Total due today")}</span>
                <span data-testid="due-today" aria-live="polite">{usd(terms.dueTodayCents)}</span>
              </div>
              <p data-testid="checkout-terms" aria-live="polite" className="m-0 text-[16px] font-[700] leading-[1.45]">{bold}</p>
              {problem && <p ref={alertRef} role="alert" data-testid="checkout-problem" className="m-0 rounded-xl px-4 py-3 text-[15px] leading-[1.45]" style={{ background: "#fbeceb", color: "#7d1a14" }}>{problemText(t, problem)}</p>}
              <div className="relative mt-1">
                {method === "card" && (
                  <button type="submit" data-testid="subscribe" disabled={busy || !loaded || problem === "unsure"} className={goldButton} style={goldStyle}>
                    <Lock aria-hidden="true" className="size-[18px]" strokeWidth={2.5} />
                    {busy ? t("flock.checkout.working", "One moment") : t("flock.apple.subscribe", "Subscribe now")}
                  </button>
                )}
                <div ref={appleBox} data-testid="apple-button" inert={method !== "apple" || problem === "unsure"} className={method === "apple" ? "" : away} />
                <div ref={googleBox} data-testid="google-button" inert={method !== "google" || problem === "unsure"} className={method === "google" ? "" : away} />
              </div>
              <p className="m-0 text-[13px] leading-[1.55]" style={{ color: SOFT }}>
                <Trans i18nKey="flock.checkout.agree" defaults="It renews automatically until you cancel, and you can cancel any time in Manage your account. By subscribing, you agree to our <terms>Terms of Use</terms> and <privacy>Privacy Policy</privacy>."
                  components={{
                    terms: <a href="/terms" target="_blank" rel="noreferrer" className="font-[600] underline underline-offset-2" style={{ color: INK }} />,
                    privacy: <a href="/privacy" target="_blank" rel="noreferrer" className="font-[600] underline underline-offset-2" style={{ color: INK }} />,
                  }} />
              </p>
            </Section>
          </div>
        </div>
      </form>
    </CheckoutFrame>
  );
}

function DiscountCode({ via, membership, applied, off, disabled, onChange }: {
  via: CheckoutVia; membership: Ready["membership"]; applied: string | null; off: number; disabled: boolean;
  onChange: (p: { discount: Discount; fits: Record<Period, boolean> } | null) => void;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [asking, setAsking] = useState(false);
  const [bad, setBad] = useState(false);
  const checkFn = useServerFn(checkDiscount);
  const input = useRef<HTMLInputElement>(null);
  const apply = async () => {
    if (!typed.trim() || asking) return;
    setAsking(true);
    setBad(false);
    const r = await checkFn({ data: { via, membership, code: typed.trim() } }).catch(() => ({ ok: false as const }));
    if (r.ok) { onChange({ discount: r.discount, fits: r.fits }); setOpen(false); setTyped(""); } else { setBad(true); input.current?.focus(); }
    setAsking(false);
  };
  const quiet = "min-h-[44px] text-[15px] font-[600] underline underline-offset-2";
  if (applied) {
    return (
      <div data-testid="discount" className="flex items-center justify-between gap-4 border-t pt-2 text-[16px]" style={{ borderColor: LINE }}>
        <span className="flex flex-wrap items-center gap-x-3">
          {t("flock.checkout.discountNamed", "Discount ({{code}})", { code: applied })}
          <button type="button" disabled={disabled} onClick={() => onChange(null)} className={quiet} style={{ background: "none", border: 0, padding: 0, color: INK }}>{t("flock.checkout.removeCode", "Remove")}</button>
        </span>
        <span>{off > 0 ? `−${usd(off)}` : t("flock.checkout.notThisPlan", "Not for this plan")}</span>
      </div>
    );
  }
  return (
    <div className="border-t pt-2" style={{ borderColor: LINE }}>
      <button type="button" aria-expanded={open} disabled={disabled} data-testid="discount-add" onClick={() => setOpen(!open)} className="flex min-h-[44px] w-full items-center justify-between text-left text-[16px]" style={{ background: "none", border: 0, padding: 0, color: INK }}>
        <span>{t("flock.checkout.discountCode", "Discount code")}</span>
        <span className="flex items-center gap-1 font-[600]">{t("flock.checkout.add", "Add")}<ChevronDown aria-hidden="true" className={`size-4 transition-transform ${open ? "rotate-180" : ""}`} /></span>
      </button>
      {open && (
        <div className="flex flex-col gap-2 pb-2 pt-1">
          <div className="flex gap-2">
            <input ref={input} autoFocus data-testid="discount-input" value={typed} maxLength={60} autoCapitalize="characters" autoCorrect="off" autoComplete="off" spellCheck={false}
              aria-label={t("flock.checkout.discountCode", "Discount code")} aria-invalid={bad} onChange={(e) => { setTyped(e.target.value); setBad(false); }}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void apply(); } }}
              className="min-h-[48px] min-w-0 grow rounded-[10px] bg-white px-3 text-[16px]" style={{ border: "1px solid #8a8a90" }} />
            <button type="button" data-testid="discount-apply" disabled={asking || disabled || !typed.trim()} onClick={() => void apply()} className="min-h-[48px] rounded-[10px] bg-white px-5 text-[16px] font-[700] disabled:opacity-50" style={{ border: `1px solid ${INK}`, color: INK }}>{t("flock.checkout.apply", "Apply")}</button>
          </div>
          {bad && <p role="alert" className="m-0 text-[14px]" style={{ color: K.red }}>{t("flock.checkout.problemCode", "That code doesn't work for this membership.")}</p>}
        </div>
      )}
    </div>
  );
}
