import { useCallback, useEffect, useRef, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Trans, useTranslation } from "react-i18next";
import i18next from "i18next";
import { z } from "zod";
import { CheckoutForm, finishWith, usd, type Done } from "@/components/checkout/CheckoutForm";
import { CheckoutFrame, CheckoutMessage, accountHref, goldButton, goldStyle, INK, ManageLink, OnwardButton, SOFT } from "@/components/checkout/CheckoutParts";
import { getReadySession } from "@/lib/authReady";
import { billingDay } from "@/lib/billing";
import { codeFromHash, type CheckoutVia } from "@/lib/checkout";
import { endCheckout, getCheckout, openCheckoutLink, type CheckoutPerson, type CheckoutState } from "@/lib/checkout.functions";
import { pickLocale } from "@/lib/i18n/config";
import { applyOwnerLocale } from "@/lib/i18n/ownerLocale";

// Our own checkout page (backlog 1.25 step 3), in whichever browser the person
// uses. Two ways in:
//   /checkout#<code>   from the iPhone app. The code is swapped for a one-hour
//                      pass and taken out of the address at once.
//   /checkout?membership=crew&plan=yearly   in a browser, with the person's
//                      ordinary sign-in.
// Nobody but admins gets past the server while the Flock is closed, and
// nothing works while web billing is off. ssr: false: it's all personal.
//
// Not in APP_LINK_PREFIXES on purpose: a link to this page must stay in the
// browser, never jump back into the app.
export const Route = createFileRoute("/checkout")({
  ssr: false,
  validateSearch: z.object({
    via: z.literal("app").optional().catch(undefined),
    membership: z.enum(["flock", "crew"]).optional().catch(undefined),
    plan: z.enum(["yearly", "monthly"]).optional().catch(undefined),
    /** Back from a bank's own page: what to finish. */
    ref: z.string().regex(/^(seti|sub)_[A-Za-z0-9]+$/).optional().catch(undefined),
  }),
  head: () => ({ meta: [
    { title: i18next.t("flock.checkout.pageTitle", "Checkout — Kya & Co.") },
    { name: "robots", content: "noindex,nofollow" },
  ] }),
  component: Checkout,
});

type View = { at: "loading" } | { at: "failed" } | { at: "done"; done: Done; me?: CheckoutPerson } | { at: "page"; state: CheckoutState; problem: "bank_check" | "unsure" | null };

function Checkout() {
  const { t, i18n } = useTranslation();
  const search = Route.useSearch();
  const navigate = useNavigate();
  const [via, setVia] = useState<CheckoutVia>(search.via ?? "account");
  const [view, setView] = useState<View>({ at: "loading" });
  const openFn = useServerFn(openCheckoutLink);
  const stateFn = useServerFn(getCheckout);
  const endFn = useServerFn(endCheckout);

  const load = useCallback(async (from: CheckoutVia, problem: "bank_check" | "unsure" | null = null) => {
    setView({ at: "loading" });
    try {
      const state = await stateFn({ data: { via: from, membership: search.membership, period: search.plan } });
      if (state.kind === "signed_out") {
        const q = new URLSearchParams({ membership: search.membership ?? "flock", plan: search.plan ?? "monthly" });
        window.location.replace(`/auth?mode=signin&redirect=${encodeURIComponent(`/checkout?${q}`)}`);
        return;
      }
      // Not open to this person: leave the way /flock does, with no word of it.
      if (state.kind === "off" && from === "account") { window.location.replace("/dashboard"); return; }
      // The account's saved language: from the app there's no sign-in here to read it.
      if ("me" in state) applyOwnerLocale(state.me.locale);
      // After a bank's page the browser's own plan choice wins over the pass's.
      setView({ at: "page", problem, state: state.kind === "ready" && search.plan && from === "app" ? { ...state, period: search.plan } : state });
    } catch {
      setView({ at: "failed" });
    }
  }, [stateFn, search.membership, search.plan]);

  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void (async () => {
      const code = codeFromHash(window.location.hash);
      if (code) {
        // Out of the address, and the browser's history, before anything else.
        await navigate({ to: "/checkout", search: { via: "app" }, replace: true });
        setVia("app");
        const opened = await openFn({ data: { code } }).catch(() => null);
        if (!opened) { setView({ at: "failed" }); return; }
        if (!opened.ok) { setView({ at: "page", state: { kind: "ended" }, problem: null }); return; }
        await load("app");
        return;
      }
      const from = search.via ?? "account";
      // The saved sign-in can take a moment to be read back.
      if (from === "account") await getReadySession().catch(() => null);
      if (!search.ref) { await load(from); return; }
      const ref = search.ref;
      const end = await finishWith(() => endFn({ data: { via: from, reference: ref } }));
      await navigate({ to: "/checkout", search: { via: search.via, membership: search.membership, plan: search.plan }, replace: true });
      if (end.ok) {
        // For the name, photo and language, which a bank's page interrupted.
        const s = await stateFn({ data: { via: from } }).catch(() => null);
        const me = s && "me" in s ? s.me : undefined;
        if (me) applyOwnerLocale(me.locale);
        setView({ at: "done", done: end, me });
      }
      else await load(from, end.reason === "not_paid" ? "bank_check" : null);
    })();
  }, [navigate, openFn, endFn, stateFn, load, search]);

  if (view.at === "loading") {
    return <CheckoutFrame><p role="status" className="m-0 pt-4 text-[16px]" style={{ color: SOFT }}>{t("flock.join.loading", "Loading")}</p></CheckoutFrame>;
  }
  const again = <button type="button" onClick={() => window.location.reload()} className={goldButton} style={goldStyle}>{t("root.tryAgain", "Try again")}</button>;
  if (view.at === "failed") {
    return (
      <CheckoutMessage testid="checkout-failed" title={t("flock.checkout.failedTitle", "We couldn't open checkout")} action={again}>
        <p className="m-0">{t("flock.checkout.failedLine", "You haven't been charged. Check your connection and try again.")}</p>
      </CheckoutMessage>
    );
  }
  if (view.at === "done") return <Welcome done={view.done} me={view.me} via={via} locale={pickLocale(i18n.language)} />;

  const { state } = view;
  switch (state.kind) {
    case "ready":
      return <CheckoutForm key={`${state.membership}`} state={state} via={via} startWith={view.problem} onEnded={() => void load(via)} onDone={(done) => { window.scrollTo(0, 0); setView({ at: "done", done, me: state.me }); }} />;
    case "member":
    case "store_member":
      return (
        <CheckoutMessage testid="checkout-member" me={state.me} via={via} title={t("flock.checkout.memberTitle", "You already have a membership")} action={<><OnwardButton via={via} /><ManageLink via={via} /></>}>
          <p className="m-0">{state.kind === "member" ? t("flock.checkout.memberLine", "There's nothing more to pay here.") : t("flock.checkout.storeLine", "You joined through your phone's app store, so there's nothing to pay here.")}</p>
        </CheckoutMessage>
      );
    case "held":
      return (
        <CheckoutMessage testid="checkout-held" me={state.me} via={via} title={t("flock.checkout.heldTitle", "There's nothing to buy here")} action={<OnwardButton via={via} href="/flock/you/membership" />}>
          <p className="m-0">{t("flock.checkout.heldLine", "Your account is set up differently. Membership and billing shows what you have.")}</p>
        </CheckoutMessage>
      );
    case "unavailable":
      return (
        <CheckoutMessage testid="checkout-unavailable" me={state.me} via={via} title={t("flock.checkout.failedTitle", "We couldn't open checkout")} action={again}>
          <p className="m-0">{t("flock.checkout.unavailableLine", "You haven't been charged. Please try again in a few minutes.")}</p>
        </CheckoutMessage>
      );
    default:
      return (
        <CheckoutMessage testid="checkout-ended" title={t("flock.checkout.endedTitle", "This page has timed out")} action={<OnwardButton via="app" />}>
          <p className="m-0">{t("flock.checkout.endedLine", "To keep your account safe, the link from the app works once and for a short time. You haven't been charged. Go back to the app and tap Join again.")}</p>
        </CheckoutMessage>
      );
  }
}

/** Shown only once Stripe has confirmed the membership. A confirmation email
 *  isn't mentioned until one is sent (buildJoinedEmail, switched off). */
function Welcome({ done, me, via, locale }: { done: Done; me?: CheckoutPerson; via: CheckoutVia; locale: "en" | "nl" }) {
  const { t } = useTranslation();
  const crew = done.membership === "crew";
  const { trial, firstCents } = done.terms;
  const amount = usd(firstCents);
  const title = trial
    ? (crew ? t("flock.checkout.welcomeCrew", "Welcome to Kya's Crew") : t("flock.checkout.welcomeFlock", "Welcome to the Flock"))
    : (crew ? t("flock.checkout.welcomeBackCrew", "Welcome back to Kya's Crew") : t("flock.checkout.welcomeBackFlock", "Welcome back to the Flock"));
  const line = !trial
    ? (done.renewsOn
      ? t("flock.checkout.paidRenews", "You paid {{amount}} today. Your membership renews on {{date}}.", { amount, date: billingDay(done.renewsOn, locale) })
      : t("flock.checkout.paidToday", "You paid {{amount}} today.", { amount }))
    : trial.kind === "until" ? t("flock.checkout.firstOn", "You paid nothing today. Your first payment of {{amount}} is on {{date}}.", { amount, date: billingDay(trial.date, locale) })
      : trial.kind === "months" ? t("flock.checkout.firstInMonths", "You paid nothing today. Your first payment of {{amount}} is in {{count}} months.", { amount, count: trial.count, defaultValue_one: "You paid nothing today. Your first payment of {{amount}} is in {{count}} month." })
        : t("flock.checkout.firstInDays", "You paid nothing today. Your first payment of {{amount}} is in {{count}} days.", { amount, count: trial.count, defaultValue_one: "You paid nothing today. Your first payment of {{amount}} is in {{count}} day." });
  return (
    <CheckoutMessage testid="checkout-done" me={me} via={via} title={title} action={<OnwardButton via={via} done />}>
      <p className="m-0">{line}</p>
      <p className="m-0" style={{ color: SOFT }}>
        <Trans i18nKey="flock.checkout.changeAnytime" defaults="You can change your plan or cancel any time in <account>Manage your account</account>."
          components={{ account: <a href={accountHref(via)} data-testid="manage-account" className="font-[600] underline underline-offset-2" style={{ color: INK }} /> }} />
      </p>
    </CheckoutMessage>
  );
}
