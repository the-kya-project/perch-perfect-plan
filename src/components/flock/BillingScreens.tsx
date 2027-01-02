// The billing screens (backlog 1.14a), drawn from the approved mockups in
// docs/flock/mockups/billing/. Presentation only: BillingCardStep decides which
// one shows and never renders any of them in the native app or with billing off.
import { useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Trans, useTranslation } from "react-i18next";
import { K, SERIF } from "@/components/kya";
import { FlockSubPage } from "@/components/flock/FlockSubPage";
import { RescueWait } from "@/components/flock/RescueWait";
import { GiftNote } from "@/components/flock/GiftNote";
import type { GiftCover } from "@/lib/freeTime";
import { billingDay, givingRate, isCrewPlan, monthsFree, yearlyPerMonthCents, yearlySavingCents, type CheckoutChoice, type EntitlementStatus, type PaidPlan } from "@/lib/billing";
import type { CardPrompt } from "@/lib/billingTrials";
import { FLOCK_CONTACT_EMAIL } from "@/lib/flockGuidelines";
import { formatCents } from "@/lib/gifts";
import { pickLocale } from "@/lib/i18n/config";

export type BillingPricesCents = Partial<Record<PaidPlan, number>>;

const Svg = ({ size, width = 2.2, children }: { size: number; width?: number; children: ReactNode }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>
);
const Check = ({ size = 14, width = 3 }: { size?: number; width?: number }) => <Svg size={size} width={width}><path d="M5 12l5 5L20 7" /></Svg>;
const Heart = () => <Svg size={18}><path d="M20.8 5.6a5 5 0 0 0-7.1 0L12 7.3l-1.7-1.7a5 5 0 0 0-7.1 7.1L12 21.5l8.8-8.8a5 5 0 0 0 0-7.1z" /></Svg>;
const Leaf = ({ size = 14, width = 2.4 }: { size?: number; width?: number }) => <Svg size={size} width={width}><path d="M12 3c4 3 6 7 5 12-3-1-5-3-6-6" /><path d="M12 3c-1 5 0 10 2 16" /></Svg>;
const Card = ({ size = 14, width = 2.4 }: { size?: number; width?: number }) => <Svg size={size} width={width}><rect x="3" y="6" width="18" height="12" rx="2" /><path d="M3 10h18" /></Svg>;
const Lock = () => <Svg size={14} width={2}><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></Svg>;
const Star = () => <Svg size={34}><path d="M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4 6.8 19.1l1-5.8L3.5 9.2l5.9-.9z" /></Svg>;
const CrewStar = () => <Svg size={18}><path d="M12 2l2.9 6.2 6.6.8-4.9 4.6 1.3 6.6L12 16.9 6.1 20.2l1.3-6.6L2.5 9l6.6-.8z" /></Svg>;
/** The Crew box's soft sunflower background, from the CrewCardStep mockup. */
const CREW_BG = "#fff7e3";
const pct = (plan: PaidPlan) => `${Math.round(givingRate(plan) * 100)}%`;

const grid = { display: "grid", placeItems: "center" } as const;
const h2 = { margin: 0, fontFamily: SERIF, fontSize: 22, fontWeight: 700, color: K.forest } as const;
const em = <em style={{ fontStyle: "italic", fontWeight: 600, color: K.sunflower }} />;

function BackButton() {
  const { t } = useTranslation();
  return (
    <Link to="/flock/you" aria-label={t("headers.back", "Back")} style={{ ...grid, position: "relative", width: 44, height: 44, borderRadius: 999, background: K.forestDeep, color: "#fff" }}>
      <Svg size={20}><path d="M15 18l-6-6 6-6" /></Svg>
    </Link>
  );
}

function Hero({ eyebrow, title, line, accent = K.teal }: { eyebrow?: ReactNode; title: ReactNode; line: ReactNode; accent?: string }) {
  return (
    <header style={{ position: "relative", padding: "14px 20px 64px", color: "#fff", display: "flex", flexDirection: "column", gap: 22, overflow: "hidden" }}>
      <svg width="390" height="300" viewBox="0 0 390 300" aria-hidden="true" style={{ position: "absolute", right: 0, top: 0 }}>
        <circle cx="330" cy="70" r="120" fill={K.moss} opacity="0.55" /><circle cx="350" cy="40" r="60" fill={accent} opacity="0.35" /><path d="M300 180c30-60 70-90 110-100-10 50-40 90-110 100z" fill={K.lime} opacity="0.5" />
      </svg>
      <BackButton />
      <div style={{ position: "relative", display: "flex", flexDirection: "column", gap: 12 }}>
        {eyebrow && <p style={{ margin: 0, fontSize: 12, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase", color: K.sunflower }}>{eyebrow}</p>}
        <h1 style={{ margin: 0, fontFamily: SERIF, fontWeight: 700, fontSize: 40, lineHeight: 1.02 }}>{title}</h1>
        <p style={{ margin: 0, fontSize: 16, lineHeight: 1.5, color: K.paleGreen }}>{line}</p>
      </div>
    </header>
  );
}

const Sheet = ({ children, top = 0 }: { children: ReactNode; top?: number }) => (
  <main style={{ flexGrow: 1, marginTop: -30, borderRadius: "26px 26px 0 0", background: K.mist, padding: `${top}px 16px 28px`, display: "flex", flexDirection: "column", gap: 16 }}>{children}</main>
);
const Screen = ({ children }: { children: ReactNode }) => (
  <div data-testid="billing-screen" style={{ minHeight: "100dvh", boxSizing: "border-box", display: "flex", flexDirection: "column", background: K.forest, color: K.forest, overflow: "hidden" }}>
    <div style={{ width: "100%", maxWidth: 560, marginInline: "auto", flexGrow: 1, display: "flex", flexDirection: "column" }}>{children}</div>
  </div>
);
const White = ({ children }: { children: ReactNode }) => <section style={{ background: "#fff", borderRadius: 20, padding: 20 }}>{children}</section>;

function GivingPanel({ founder, crew = false }: { founder: boolean; crew?: boolean }) {
  const { t } = useTranslation();
  return (
    <section style={{ marginTop: -18, position: "relative", background: K.sunflower, border: `2px solid ${K.forest}`, borderRadius: 22, padding: 20, display: "flex", flexDirection: "column", gap: 14 }}>
      <p style={{ margin: 0, fontSize: 13, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase" }}>{crew ? t("flock.billing.crewGivesBack", "Kya's Crew gives back more") : t("flock.billing.givesBack", "Every membership gives back")}</p>
      <div style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
        <span style={{ fontFamily: SERIF, fontSize: 48, fontWeight: 700, lineHeight: 1 }}>{crew ? pct("crew_monthly") : "20%"}</span>
        <span style={{ fontSize: 15, lineHeight: 1.35 }}>{t("flock.billing.givesBackLine", "of what you pay goes to parrot rescue and conservation partners")}</span>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 14px", borderRadius: 14, background: "#fff", border: `2px solid ${K.forest}` }}>
        <span style={{ ...grid, width: 36, height: 36, flexShrink: 0, borderRadius: 999, background: K.forest, color: K.sunflower }}><Heart /></span>
        <span style={{ fontSize: 14, lineHeight: 1.4 }}>
          {founder
            ? <Trans i18nKey="flock.billing.chooseFounder" defaults="You help choose where it goes, <strong>through Do good votes</strong>, including the founders-only ones." components={{ strong: <strong /> }} />
            : <Trans i18nKey="flock.billing.chooseMember" defaults="You help choose where it goes, <strong>through Do good votes</strong> with the rest of the Flock." components={{ strong: <strong /> }} />}
        </span>
      </div>
    </section>
  );
}

/** Kya's Crew shows only when both its prices are set in this deployment. */
const crewOffered = (p: BillingPricesCents) => p.crew_annual != null && p.crew_monthly != null;

function PlanTiles({ prices, choice, onChoice }: { prices: BillingPricesCents; choice: CheckoutChoice; onChoice: (c: CheckoutChoice) => void }) {
  const { t } = useTranslation();
  const free = prices.annual != null && prices.monthly != null ? monthsFree(prices.annual, prices.monthly) : null;
  const crew = crewOffered(prices);
  const crewSave = crew ? yearlySavingCents(prices.crew_annual!, prices.crew_monthly!) : null;
  const tile = (c: CheckoutChoice, label: string, perMonth: number, small: string, badge?: ReactNode) => {
    const on = choice === c;
    return (
      <label key={c} data-testid={`billing-plan-${c}`} style={{ position: "relative", background: on ? K.forest : "#fff", color: on ? "#fff" : K.forest, borderRadius: 18, padding: "18px 14px 16px", display: "flex", flexDirection: "column", gap: 4, border: `2px solid ${on ? K.forest : K.line}`, cursor: "pointer" }}>
        <input type="radio" name="billing-plan" value={c} checked={on} onChange={() => onChoice(c)} style={{ position: "absolute", top: 14, right: 14, width: 20, height: 20, margin: 0, accentColor: on ? K.sunflower : K.forest }} />
        <span style={{ fontSize: 14, fontWeight: 700, color: on ? K.lime : K.moss }}>{label}</span>
        <span style={{ fontFamily: SERIF, fontSize: 30, fontWeight: 700, lineHeight: 1.05 }}>{formatCents(perMonth)}<span style={{ fontFamily: "'DM Sans', sans-serif", fontSize: 14, fontWeight: 500 }}>{t("flock.billing.perMonth", "/mo")}</span></span>
        <span style={{ fontSize: 13, color: on ? K.paleGreen : K.quiet }}>{small}</span>
        {badge && <span style={{ marginTop: 6, alignSelf: "flex-start", padding: "3px 9px", borderRadius: 999, background: K.sunflower, color: K.forest, fontSize: 12, fontWeight: 700 }}>{badge}</span>}
      </label>
    );
  };
  const tiles = { display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 10 } as const;
  const benefit = (key: string, children: ReactNode) => (
    <div key={key} style={{ display: "flex", gap: 10, alignItems: "flex-start", fontSize: 14, lineHeight: 1.45, color: K.ink }}>
      <span style={{ ...grid, width: 22, height: 22, flexShrink: 0, borderRadius: 999, background: K.forest, color: K.sunflower }}><Check size={12} /></span>
      <span>{children}</span>
    </div>
  );
  return (
    <fieldset style={{ margin: "4px 0 0", border: 0, padding: 0, display: "flex", flexDirection: "column", gap: 10 }}>
      <legend style={{ ...h2, margin: "0 0 10px 4px", padding: 0 }}>{crew ? t("flock.billing.pickMembership", "Pick your membership") : t("flock.billing.pickHow", "Pick how you pay")}</legend>
      {crew && <p style={{ margin: "0 0 0 4px", fontSize: 14, fontWeight: 700, color: K.moss }}>{t("flock.billing.flockMembership", "Flock membership")}</p>}
      <div style={tiles}>
        {prices.annual != null && tile("annual", t("flock.billing.yearlyLabel", "Yearly"), yearlyPerMonthCents(prices.annual), t("flock.billing.yearlyTotal", "{{price}} once a year", { price: formatCents(prices.annual) }), free ? t("flock.billing.monthsFree", "{{count}} months free", { count: free }) : undefined)}
        {prices.monthly != null && tile("monthly", t("flock.billing.monthlyLabel", "Monthly"), prices.monthly, t("flock.billing.billedMonthly", "Billed monthly"))}
      </div>
      {crew && (
        <div data-testid="billing-crew" style={{ marginTop: 8, background: CREW_BG, border: `2px solid ${K.sunflower}`, borderRadius: 22, padding: "18px 14px 16px", display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span style={{ ...grid, width: 36, height: 36, flexShrink: 0, borderRadius: 999, background: K.sunflower, color: K.forest }}><CrewStar /></span>
            <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
              <span style={{ fontFamily: SERIF, fontSize: 22, fontWeight: 700, lineHeight: 1.1 }}>{t("flock.billing.crewTitle", "Kya's Crew")}</span>
              <span style={{ fontSize: 14, lineHeight: 1.35, color: K.ink }}>{t("flock.billing.crewLine", "For members who want to give a little more")}</span>
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {benefit("all", t("flock.billing.crewEverything", "Everything in a Flock membership"))}
            {benefit("give", <Trans i18nKey="flock.billing.crewGives" defaults="<strong>{{pct}}</strong> of what you pay goes to parrot rescue and conservation partners" values={{ pct: pct("crew_monthly") }} components={{ strong: <strong /> }} />)}
            {benefit("rescue", t("flock.billing.crewRescue", "Crew memberships help support free Flock access for rescue adopters"))}
          </div>
          <div style={tiles}>
            {tile("crew_annual", t("flock.billing.crewYearlyLabel", "Crew yearly"), yearlyPerMonthCents(prices.crew_annual!), t("flock.billing.yearlyTotal", "{{price}} once a year", { price: formatCents(prices.crew_annual!) }), crewSave ? t("flock.billing.crewSave", "Save {{price}}", { price: formatCents(crewSave) }) : undefined)}
            {tile("crew_monthly", t("flock.billing.crewMonthlyLabel", "Crew monthly"), prices.crew_monthly!, t("flock.billing.billedMonthly", "Billed monthly"))}
          </div>
        </div>
      )}
    </fieldset>
  );
}

function FoundingPrice({ prices }: { prices: BillingPricesCents }) {
  const { t } = useTranslation();
  const founding = prices.founding == null ? "" : formatCents(prices.founding);
  return (
    <section data-testid="billing-founding" aria-label={t("flock.billing.founding", "Founding price: {{price}} a month, locked in for as long as you stay a member.", { price: founding })} style={{ background: K.forest, color: "#fff", borderRadius: 20, padding: 20, display: "flex", alignItems: "center", gap: 16 }}>
      <span style={{ flexGrow: 1, display: "flex", flexDirection: "column", gap: 4 }}>
        <span style={{ fontSize: 14, fontWeight: 700, color: K.lime }}>{t("flock.billing.foundingLabel", "Founding price")}</span>
        <span style={{ fontSize: 14, lineHeight: 1.4, color: K.paleGreen }}>
          {t("flock.billing.foundingLocked", "Locked in for as long as you stay a member.")}
          {prices.monthly != null && <> {t("flock.billing.foundingOthers", "Everyone else pays {{price}}.", { price: formatCents(prices.monthly) })}</>}
        </span>
      </span>
      <span style={{ fontFamily: SERIF, fontSize: 38, fontWeight: 700, lineHeight: 1 }}>{founding}<span style={{ fontFamily: "'DM Sans', sans-serif", fontSize: 14, fontWeight: 500 }}>{t("flock.billing.perMonth", "/mo")}</span></span>
    </section>
  );
}

function Timeline({ today, date, charge, note }: { today: string; date: string; charge: string; note?: ReactNode }) {
  const { t } = useTranslation();
  const steps: { bg: string; fg: string; icon: ReactNode; title: string; body: string }[] = [
    { bg: K.forest, fg: K.lime, icon: <Check />, title: t("flock.billing.today", "Today"), body: today },
    { bg: K.lime, fg: K.forest, icon: <Leaf />, title: t("flock.billing.until", "Until {{date}}", { date }), body: t("flock.billing.staysFree", "Everything in the Flock stays free, just like now.") },
    { bg: K.sunflower, fg: K.forest, icon: <Card />, title: date, body: charge },
  ];
  return (
    <White>
      <h2 style={{ ...h2, marginBottom: 16 }}>{t("flock.billing.howItWorks", "How it works")}</h2>
      <ol style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column" }}>
        {steps.map((s, i) => (
          <li key={i} style={{ display: "flex", gap: 14 }}>
            <span style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
              <span style={{ ...grid, width: 28, height: 28, borderRadius: 999, background: s.bg, color: s.fg }}>{s.icon}</span>
              {i < 2 && <span style={{ width: 2, flexGrow: 1, background: K.paleGreen, margin: "4px 0" }} />}
            </span>
            <span style={{ paddingBottom: i < 2 ? 18 : 0 }}>
              <span style={{ display: "block", fontSize: 15, fontWeight: 700 }}>{s.title}</span>
              <span style={{ display: "block", fontSize: 14, lineHeight: 1.45, color: K.quiet }}>{s.body}</span>
            </span>
          </li>
        ))}
      </ol>
      {note && <p style={{ margin: "16px 0 0", padding: "12px 14px", borderRadius: 14, background: K.mist, fontSize: 13, lineHeight: 1.45, color: K.ink }}>{note}</p>}
    </White>
  );
}

/** `crew` adds Kya's Crew's line, with a sunflower check, under the rest. */
function Perks({ title, items, crew }: { title: string; items: string[]; crew?: string }) {
  const row = (x: string, bg: string) => (
    <div key={x} style={{ display: "flex", gap: 12, alignItems: "flex-start", fontSize: 15, lineHeight: 1.45, color: K.ink }}>
      <span style={{ ...grid, width: 24, height: 24, flexShrink: 0, borderRadius: 999, background: bg, color: K.forest }}><Check size={13} /></span>
      <span>{x}</span>
    </div>
  );
  return (
    <section style={{ background: "#fff", borderRadius: 20, padding: 20, display: "flex", flexDirection: "column", gap: 14 }}>
      <h2 style={{ ...h2, marginBottom: 2 }}>{title}</h2>
      {items.map((x) => row(x, K.lime))}
      {crew && row(crew, K.sunflower)}
    </section>
  );
}

function Primary({ children, disabled, onClick, height = 56 }: { children: ReactNode; disabled?: boolean; onClick?: () => void; height?: number }) {
  return (
    <button type="button" disabled={disabled} onClick={onClick} style={{ width: "100%", minHeight: height, borderRadius: 999, border: `2px solid ${K.forest}`, background: K.sunflower, color: K.forest, fontSize: height === 56 ? 17 : 16, fontWeight: 700, opacity: disabled ? 0.6 : 1 }}>{children}</button>
  );
}

const Secure = ({ children }: { children: ReactNode }) => (
  <p style={{ margin: 0, display: "flex", justifyContent: "center", alignItems: "center", gap: 6, fontSize: 13, color: K.quiet }}><Lock />{children}</p>
);
export function ErrorLine() {
  const { t } = useTranslation();
  return <p role="alert" style={{ margin: 0, textAlign: "center", fontSize: 14, color: K.red }}>{t("flock.billing.error", "That didn't work. Try again in a moment.")}</p>;
}

function useMemberPerks() {
  const { t } = useTranslation();
  return [
    t("flock.billing.perkChapter", "Your chapter, with avian vets, rescues and shops other members recommend"),
    t("flock.billing.perkJourneys", "Step-by-step journeys for training and care"),
    t("flock.billing.perkLibrary", "The full Library"),
    t("flock.billing.perkVote", "A vote in Do good, on where the Flock's giving goes"),
  ];
}

type CardProps = { prices: BillingPricesCents; busy: boolean; failed: boolean; onCheckout: (choice: CheckoutChoice) => void };

const firstChoice = (p: BillingPricesCents): CheckoutChoice => (p.annual != null ? "annual" : "monthly");

function useCrewPerk() {
  const { t } = useTranslation();
  return t("flock.billing.crewRescue", "Crew memberships help support free Flock access for rescue adopters");
}

/** CardStepTrialMember (was CardStepSeasonMember): start the free trial, no
 *  card. Yearly is picked by default. Kya's Crew, when its prices are set, sits
 *  under the Flock tiles (CrewCardStep mockup). Trial-first wording is a draft
 *  (docs/REVIEW_QUEUE.md). */
export function CardStepTrialMember({ prices, date, busy, failed, onCheckout, initialChoice, notice }: CardProps & { date: string; initialChoice?: CheckoutChoice; notice?: ReactNode }) {
  const { t } = useTranslation();
  const perks = useMemberPerks();
  const crewPerk = useCrewPerk();
  const [choice, setChoice] = useState<CheckoutChoice>(initialChoice ?? firstChoice(prices));
  const crew = isCrewPlan(choice);
  const amount = prices[choice] == null ? "" : formatCents(prices[choice]!);
  return (
    <Screen>
      <Hero
        title={<Trans i18nKey="flock.billing.heroMember" defaults="Your membership <em>does good</em> for parrots" components={{ em }} />}
        line={t("flock.billing.heroTrialLine", "Start your free trial today. No card needed: you'll pay nothing until {{date}}.", { date })}
      />
      <Sheet>
        <GivingPanel founder={false} crew={crew} />
        <PlanTiles prices={prices} choice={choice} onChoice={setChoice} />
        <Timeline
          today={t("flock.billing.todayTrial", "Your free trial starts. No card needed.")}
          date={date}
          charge={choice === "annual" || choice === "crew_annual"
            ? t("flock.billing.trialChargeYearly", "If you've added a card, your first charge of {{price}}, then once a year. No card, and your membership pauses until you add one.", { price: amount })
            : t("flock.billing.trialChargeMonthly", "If you've added a card, your first charge of {{price}}, then monthly. No card, and your membership pauses until you add one.", { price: amount })}
        />
        <Perks title={t("flock.billing.keeps", "What your membership keeps")} items={perks} crew={crew ? crewPerk : undefined} />
        <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 6 }}>
          <Primary disabled={busy} onClick={() => onCheckout(choice)}>{crew ? t("flock.billing.startCrewTrial", "Start my Kya's Crew trial") : t("flock.billing.startTrial", "Start my free trial")}</Primary>
          {failed && <ErrorLine />}
          <Secure>{t("flock.billing.noCardNeeded", "No card needed · Cancel anytime")}</Secure>
        </div>
        {notice}
      </Sheet>
    </Screen>
  );
}

/** CardStepTrialFounder (was CardStepSeasonFounder): the founding price card
 *  instead of plan tiles; the trial runs on the founding price. */
export function CardStepTrialFounder({ prices, date, spot, busy, failed, onCheckout, notice }: CardProps & { date: string; spot: number | null; notice?: ReactNode }) {
  const { t } = useTranslation();
  const price = prices.founding == null ? "" : formatCents(prices.founding);
  return (
    <Screen>
      <Hero
        accent={K.sunflower}
        eyebrow={spot != null ? t("flock.billing.foundingSpot", "Founding 50 · Spot #{{spot}}", { spot }) : t("flock.billing.founding50", "Founding 50")}
        title={<Trans i18nKey="flock.billing.heroFounder" defaults="You helped <em>start this</em>. Keep your {{price}}." values={{ price }} components={{ em }} />}
        line={t("flock.billing.heroFounderTrialLine", "Start your free trial at your founding price. No card needed: you'll pay nothing until {{date}}.", { date })}
      />
      <Sheet>
        <GivingPanel founder />
        <FoundingPrice prices={prices} />
        <Timeline
          today={t("flock.billing.todayFounderTrial", "Your free trial starts at your founding price. No card needed.")}
          date={date}
          charge={t("flock.billing.trialChargeMonthly", "If you've added a card, your first charge of {{price}}, then monthly. No card, and your membership pauses until you add one.", { price })}
          note={t("flock.billing.foundingPause", "If your trial ends without a card, your membership pauses and your founding price waits for you. Add a card any time to pick it back up.")}
        />
        <Perks title={t("flock.billing.keeps", "What your membership keeps")} items={[
          t("flock.billing.perkBadge", "Your founder badge and your place among the Founding 50"),
          t("flock.billing.perkFounderAll", "Your chapter, journeys and the full Library"),
          t("flock.billing.perkFounderVote", "A vote in Do good, including founders-only votes"),
        ]} />
        <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 6 }}>
          <Primary disabled={busy} onClick={() => onCheckout("monthly")}>{t("flock.billing.startFounderTrial", "Start my founding membership")}</Primary>
          {failed && <ErrorLine />}
          <Secure>{t("flock.billing.noCardNeeded", "No card needed · Cancel anytime")}</Secure>
        </div>
        {notice}
      </Sheet>
    </Screen>
  );
}

/** In place of either founding screen when the founding price couldn't be read:
 *  never a blank price, and nothing to start. */
export function FoundingPriceMissing({ spot, busy, onRetry }: { spot: number | null; busy: boolean; onRetry: () => void }) {
  const { t } = useTranslation();
  return (
    <Screen>
      <Hero
        accent={K.sunflower}
        eyebrow={spot != null ? t("flock.billing.foundingSpot", "Founding 50 · Spot #{{spot}}", { spot }) : t("flock.billing.founding50", "Founding 50")}
        title={t("flock.billing.foundingMissingTitle", "We can't show your founding price right now")}
        line={t("flock.billing.foundingMissingLine", "Your founding spot and price are still yours. Nothing has started, and nothing was charged.")}
      />
      <Sheet top={20}>
        <White>
          <p role="alert" data-testid="billing-founding-missing" style={{ margin: 0, fontSize: 16, lineHeight: 1.5, color: K.ink }}>
            {t("flock.billing.foundingMissingHelp", "Try again in a moment. If it keeps happening, write to {{email}} and we'll sort it out.", { email: FLOCK_CONTACT_EMAIL })}
          </p>
        </White>
        <Primary disabled={busy} onClick={onRetry}>{t("flock.library.retry", "Try again")}</Primary>
        <Link to="/dashboard" style={{ ...grid, minHeight: 44, fontSize: 15, fontWeight: 700, color: K.moss }}>{t("flock.join.back", "Back to my birds")}</Link>
      </Sheet>
    </Screen>
  );
}

/** CardStepAfterSeason: no timeline, and no price on the button. A founder
 *  whose price is still open sees the founding card, because that's the price
 *  Checkout will use. */
export function CardStepAfterSeason({ prices, founding, busy, failed, onCheckout, initialChoice }: CardProps & { founding: boolean; initialChoice?: CheckoutChoice }) {
  const { t } = useTranslation();
  const perks = useMemberPerks();
  const crewPerk = useCrewPerk();
  const [picked, setChoice] = useState<CheckoutChoice>(initialChoice ?? firstChoice(prices));
  const choice: CheckoutChoice = founding ? "monthly" : picked;
  const crew = isCrewPlan(choice);
  return (
    <Screen>
      <Hero
        title={<Trans i18nKey="flock.billing.heroMember" defaults="Your membership <em>does good</em> for parrots" components={{ em }} />}
        line={t("flock.billing.heroAfterLine", "Join the Flock, and help parrots in rescues and in the wild.")}
      />
      <Sheet>
        <GivingPanel founder={false} crew={crew} />
        {founding ? <FoundingPrice prices={prices} /> : <PlanTiles prices={prices} choice={choice} onChoice={setChoice} />}
        <Perks title={t("flock.billing.includes", "What your membership includes")} items={perks} crew={crew ? crewPerk : undefined} />
        <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 6 }}>
          <Primary disabled={busy} onClick={() => onCheckout(choice)}>{crew ? t("flock.billing.joinCrew", "Join Kya's Crew") : t("flock.billing.joinFlock", "Join the Flock")}</Primary>
          {failed && <ErrorLine />}
          <p style={{ margin: 0, textAlign: "center", fontSize: 14, lineHeight: 1.5, color: K.ink }}>
            {choice === "annual" || choice === "crew_annual"
              ? t("flock.billing.renewsYearly", "Renews once a year. Cancel anytime in Manage billing.")
              : t("flock.billing.renewsMonthly", "Renews every month. Cancel anytime in Manage billing.")}
          </p>
          <Secure>{t("flock.billing.secure", "Secure checkout with Stripe")}</Secure>
        </div>
      </Sheet>
    </Screen>
  );
}

/** BillingConfirming, and its quiet fallback if the webhook is slow. */
export function BillingConfirming({ slow }: { slow: boolean }) {
  const { t } = useTranslation();
  return (
    <div data-testid="billing-confirming" style={{ minHeight: "100dvh", boxSizing: "border-box", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 22, padding: "40px 32px", background: K.forest, color: "#fff", textAlign: "center" }}>
      <div style={{ position: "relative", width: 112, height: 112 }}>
        <svg className={slow ? undefined : "animate-spin motion-reduce:animate-none"} width="112" height="112" viewBox="0 0 112 112" aria-hidden="true" style={{ position: "absolute", inset: 0 }}>
          <circle cx="56" cy="56" r="50" fill="none" stroke={K.moss} strokeWidth="6" /><path d="M56 6a50 50 0 0 1 50 50" fill="none" stroke={K.sunflower} strokeWidth="6" strokeLinecap="round" />
        </svg>
        <span style={{ ...grid, position: "absolute", inset: 20, borderRadius: 999, background: K.lime, color: K.forest }}><Leaf size={34} width={1.8} /></span>
      </div>
      <h1 style={{ margin: 0, fontFamily: SERIF, fontSize: 30, fontWeight: 700, lineHeight: 1.15 }}>{t("flock.billing.confirmingTitle", "Confirming your card")}</h1>
      <p role="status" style={{ margin: 0, fontSize: 16, lineHeight: 1.5, color: K.paleGreen }}>
        {slow
          ? t("flock.billing.confirmingSlow", "This is taking longer than usual. Your card is safe with Stripe, so there's no need to add it again. Check Membership and billing in a few minutes.")
          : t("flock.billing.confirmingLine", "This can take a minute. You can stay right here, and we'll move on as soon as it's done.")}
      </p>
      {slow && <Link to="/flock" style={{ display: "inline-flex", minHeight: 44, alignItems: "center", fontSize: 15, fontWeight: 700, color: K.sunflower }}>{t("flock.billing.backToFlock", "Back to the Flock")}</Link>}
    </div>
  );
}

const SumRow = ({ label, value, first }: { label: string; value: ReactNode; first?: boolean }) => (
  <div style={{ display: "flex", justifyContent: "space-between", gap: 12, padding: "14px 0", borderTop: first ? 0 : `1px solid ${K.line}`, fontSize: 15 }}>
    <span style={{ color: K.quiet }}>{label}</span><span style={{ fontWeight: 700, textAlign: "right" }}>{value}</span>
  </div>
);

function useCardValue(last4: string | null) {
  const { t } = useTranslation();
  return last4 ? t("flock.billing.cardEnding", "Ending in {{last4}}", { last4 }) : null;
}

/** BillingWelcome and BillingWelcomeFounder. */
export function BillingWelcome({ founder, spot, plan, date, last4, onMembership }: { founder: boolean; spot: number | null; plan: PaidPlan; date: string; last4: string | null; onMembership: () => void }) {
  const { t } = useTranslation();
  const card = useCardValue(last4);
  const link = { alignSelf: "center", display: "inline-flex", minHeight: 44, alignItems: "center", fontSize: 15, fontWeight: 700, color: K.moss, background: "none", border: 0, padding: 0 } as const;
  return (
    <Screen>
      <header style={{ position: "relative", padding: "48px 24px 70px", color: "#fff", display: "flex", flexDirection: "column", alignItems: "center", gap: 16, textAlign: "center", overflow: "hidden" }}>
        <svg width="390" height="300" viewBox="0 0 390 300" aria-hidden="true" style={{ position: "absolute", left: "50%", marginLeft: -195, top: 0 }}>
          <circle cx="40" cy="40" r="90" fill={K.moss} opacity="0.5" /><circle cx="360" cy="200" r="70" fill={K.moss} opacity="0.5" />
          <path d="M300 60c20-30 50-40 70-40-6 30-30 46-70 40z" fill={founder ? K.sunflower : K.lime} opacity="0.5" /><path d="M40 210c16-26 40-36 60-36-6 26-26 40-60 36z" fill={founder ? K.lime : K.sunflower} opacity="0.45" />
        </svg>
        <span style={{ ...grid, position: "relative", width: 76, height: 76, borderRadius: 999, background: K.sunflower, border: "3px solid #fff", color: K.forest }}>{founder ? <Star /> : <Check size={36} />}</span>
        {founder && <p style={{ position: "relative", margin: 0, fontSize: 12, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase", color: K.sunflower }}>{spot != null ? t("flock.billing.foundingSpot", "Founding 50 · Spot #{{spot}}", { spot }) : t("flock.billing.founding50", "Founding 50")}</p>}
        <h1 style={{ position: "relative", margin: 0, fontFamily: SERIF, fontSize: 34, fontWeight: 700, lineHeight: 1.08 }}>
          {founder
            ? <Trans i18nKey="flock.billing.spotSafe" defaults="Your spot is <em>safe</em>" components={{ em }} />
            : <Trans i18nKey="flock.billing.allSet" defaults="You're <em>all set</em>" components={{ em }} />}
        </h1>
        <p style={{ position: "relative", margin: 0, fontSize: 16, lineHeight: 1.5, color: K.paleGreen }}>
          {founder
            ? t("flock.billing.welcomeFounderLine", "Your founding price is locked in. Thank you for helping start the Flock.")
            : t("flock.billing.welcomeTrialLine", "Your card is saved. Nothing is charged until your free trial ends.")}
        </p>
      </header>
      <main style={{ flexGrow: 1, marginTop: -26, borderRadius: "26px 26px 0 0", background: K.mist, padding: "22px 16px 28px", display: "flex", flexDirection: "column", gap: 16 }}>
        <section style={{ background: "#fff", borderRadius: 20, padding: "6px 20px" }}>
          <SumRow first label={t("flock.billing.planLabel", "Plan")} value={planName(t, plan)} />
          <SumRow label={t("flock.billing.freeUntil", "Free until")} value={date} />
          {card && <SumRow label={t("flock.billing.cardLabel", "Card")} value={card} />}
        </section>
        <section style={{ display: "flex", gap: 12, alignItems: "center", padding: 16, borderRadius: 18, background: K.sunflower, border: `2px solid ${K.forest}` }}>
          <span style={{ ...grid, width: 36, height: 36, flexShrink: 0, borderRadius: 999, background: K.forest, color: K.sunflower }}><Heart /></span>
          <span style={{ fontSize: 14, lineHeight: 1.4 }}>
            {isCrewPlan(plan)
              ? <Trans i18nKey="flock.billing.thanksCrew" defaults="<strong>Thank you.</strong> {{pct}} of your Crew membership will go to parrot rescue and conservation partners." values={{ pct: pct(plan) }} components={{ strong: <strong /> }} />
              : <Trans i18nKey="flock.billing.thanks" defaults="<strong>Thank you.</strong> 20% of your membership will go to parrot rescue and conservation partners." components={{ strong: <strong /> }} />}
          </span>
        </section>
        <div style={{ marginTop: "auto", display: "flex", flexDirection: "column", gap: 8 }}>
          <Link to="/flock" style={{ display: "grid", placeItems: "center", minHeight: 56, borderRadius: 999, border: `2px solid ${K.forest}`, background: K.sunflower, color: K.forest, fontSize: 17, fontWeight: 700 }}>{t("flock.billing.backToFlock", "Back to the Flock")}</Link>
          {founder
            ? <Link to="/flock/founders" style={link}>{t("flock.founders.meet", "Meet the founding members")}</Link>
            : <button type="button" onClick={onMembership} style={link}>{t("flock.billing.seeMembership", "See membership and billing")}</button>}
        </div>
      </main>
    </Screen>
  );
}

function planName(t: ReturnType<typeof useTranslation>["t"], plan: PaidPlan) {
  if (plan === "founding") return t("flock.billing.planFounding", "Founding member");
  if (plan === "crew_annual") return t("flock.billing.crewYearlyLabel", "Crew yearly");
  if (plan === "crew_monthly") return t("flock.billing.crewMonthlyLabel", "Crew monthly");
  return plan === "annual" ? t("flock.billing.yearlyLabel", "Yearly") : t("flock.billing.monthlyLabel", "Monthly");
}

function MembershipFrame({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  return (
    <Screen>
      <header style={{ padding: "14px 20px 46px", color: "#fff", display: "flex", flexDirection: "column", gap: 14 }}>
        <BackButton />
        <h1 style={{ margin: 0, fontFamily: SERIF, fontWeight: 700, fontSize: 30, lineHeight: 1.15 }}>{t("flock.you.membership", "Membership and billing")}</h1>
      </header>
      <main style={{ flexGrow: 1, marginTop: -26, borderRadius: "26px 26px 0 0", background: K.mist, padding: "20px 16px 24px", display: "flex", flexDirection: "column", gap: 16 }}>{children}</main>
    </Screen>
  );
}

/** The way to cancel, with or without a card: Your account, whose Cancel
 *  membership opens Stripe's page. On every membership that hasn't been
 *  canceled; "Cancel anytime" is promised before they join. */
function AccountLink() {
  const { t } = useTranslation();
  return (
    <Link to="/your-account" data-testid="billing-your-account" style={{ display: "flex", flexDirection: "column", justifyContent: "center", gap: 2, minHeight: 48, padding: "14px 20px", borderRadius: 20, background: "#fff", color: K.forest, textDecoration: "none" }}>
      <span style={{ fontSize: 16, fontWeight: 700, textDecoration: "underline", textUnderlineOffset: 4 }}>{t("flock.account.title", "Your account")}</span>
      <span style={{ fontSize: 14, lineHeight: 1.45, color: K.quiet }}>{t("flock.billing.accountLine", "Cancel your membership, or see your card and receipts.")}</span>
    </Link>
  );
}

export type MembershipSub = { plan: PaidPlan; status: EntitlementStatus; periodEnd: string | null; willRenew: boolean; last4: string | null;
  /** A gift they have besides it. */
  gift?: GiftCover | null };

/** The day of the next charge. A gift always goes first, even in the moments
 *  before Stripe has moved it. */
const chargeDay = (sub: MembershipSub) =>
  sub.gift?.end && (!sub.periodEnd || new Date(sub.gift.end) > new Date(sub.periodEnd)) ? sub.gift.end : sub.periodEnd;
const coveredByGift = (sub: MembershipSub) => !!sub.gift?.end;

/** BillingMembership. The mockup shows the free season; the other states use
 *  the same layout with the row that's true for them. */
export function BillingMembership({ sub, busy, failed, onManage }: { sub: MembershipSub; busy: boolean; failed: boolean; onManage: () => void }) {
  const { t, i18n } = useTranslation();
  const card = useCardValue(sub.last4);
  const day = chargeDay(sub);
  const date = day ? billingDay(day, pickLocale(i18n.language)) : null;
  const founder = sub.plan === "founding";
  const line = coveredByGift(sub) ? t("flock.gift.set", "You're all set for after your gift.")
    : sub.status === "trialing"
      ? t("flock.billing.trialSet", "Free trial · you're all set for after")
      : t("flock.billing.renews", "Your membership renews automatically.");
  const dateLabel = sub.status === "trialing" && !coveredByGift(sub)
      ? t("flock.billing.firstCharge", "First charge")
      : t("flock.billing.nextCharge", "Next charge");
  return (
    <MembershipFrame>
      {sub.gift && <GiftNote cover={sub.gift} source="website" ending={false} />}
      <section style={{ background: "#fff", borderRadius: 20, padding: 20 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <span style={{ ...grid, width: 44, height: 44, flexShrink: 0, borderRadius: 14, background: K.lime, color: K.forest }}><Leaf size={20} width={2} /></span>
          <span style={{ flexGrow: 1, display: "flex", flexDirection: "column", gap: 2 }}>
            <span style={{ fontSize: 17, fontWeight: 700 }}>{sub.plan === "founding" ? t("flock.billing.planFounding", "Founding member") : isCrewPlan(sub.plan) ? t("flock.billing.crewTitle", "Kya's Crew") : t("flock.billing.flockMember", "Flock member")}</span>
            <span data-testid="billing-on-file" style={{ fontSize: 14, color: K.quiet }}>{line}</span>
          </span>
          <span style={{ padding: "4px 10px", borderRadius: 999, background: K.paleGreen, fontSize: 12, fontWeight: 700, whiteSpace: "nowrap" }}>{t("flock.billing.onFile", "Card on file")}</span>
        </div>
        <div style={{ marginTop: 14 }}>
          <SumRow label={t("flock.billing.planLabel", "Plan")} value={planName(t, sub.plan)} />
          {date && <SumRow label={dateLabel} value={date} />}
          {card && <SumRow label={t("flock.billing.cardLabel", "Card")} value={card} />}
        </div>
        <button type="button" disabled={busy} onClick={onManage} style={{ marginTop: 10, width: "100%", minHeight: 48, borderRadius: 999, border: `2px solid ${K.forest}`, background: "#fff", color: K.forest, fontSize: 15, fontWeight: 700, opacity: busy ? 0.6 : 1 }}>{t("flock.billing.manage", "Manage billing")}</button>
        {failed && <div style={{ marginTop: 10 }}><ErrorLine /></div>}
        <p style={{ margin: "10px 0 0", textAlign: "center", fontSize: 13, lineHeight: 1.45, color: K.quiet }}>{founder
          ? t("flock.billing.accountLine", "Cancel your membership, or see your card and receipts.")
          : t("flock.billing.manageLine", "Change your card or plan, or cancel, any time.")}</p>
      </section>
      {/* A founder's Manage billing already opens Your account: no plan to switch to. */}
      {!founder && <AccountLink />}
      <section style={{ display: "flex", gap: 12, alignItems: "center", padding: 16, borderRadius: 18, background: K.amberBg }}>
        <span style={{ ...grid, width: 36, height: 36, flexShrink: 0, borderRadius: 999, background: K.forest, color: K.sunflower }}><Heart /></span>
        <span style={{ fontSize: 14, lineHeight: 1.4, color: K.amberText }}>
          {isCrewPlan(sub.plan)
            ? <Trans i18nKey="flock.billing.givesBackNoteCrew" defaults="<strong>Your Crew membership gives back more.</strong> {{pct}} goes to parrot rescue and conservation partners." values={{ pct: pct(sub.plan) }} components={{ strong: <strong style={{ color: K.forest }} /> }} />
            : <Trans i18nKey="flock.billing.givesBackNote" defaults="<strong>Your membership gives back.</strong> 20% goes to parrot rescue and conservation partners." components={{ strong: <strong style={{ color: K.forest }} /> }} />}
        </span>
      </section>
    </MembershipFrame>
  );
}

/** BillingEnding: canceled, and theirs until the day it ends. Says the same as
 *  Your account, with the same way back, and never asks for a card. */
export function BillingEnding({ sub, onKeep }: { sub: MembershipSub; onKeep: () => void }) {
  const { t, i18n } = useTranslation();
  const card = useCardValue(sub.last4);
  const date = sub.periodEnd ? billingDay(sub.periodEnd, pickLocale(i18n.language)) : null;
  return (
    <MembershipFrame>
      {sub.gift && <GiftNote cover={sub.gift} source="website" ending />}
      <section data-testid="billing-ending" style={{ background: "#fff", borderRadius: 20, padding: 20 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <span style={{ ...grid, width: 44, height: 44, flexShrink: 0, borderRadius: 14, background: K.lime, color: K.forest }}><Leaf size={20} width={2} /></span>
          <PlanBadge plan={sub.plan} />
        </div>
        <p style={{ margin: "14px 0 0", fontSize: 15, lineHeight: 1.5 }}>
          {date ? t("flock.account.endsOn", "Your membership ends on {{date}}. You won't be charged again.", { date }) : t("flock.billing.ends", "Your membership won't renew.")}
        </p>
        <div style={{ marginTop: 14 }}>
          <SumRow label={t("flock.billing.planLabel", "Plan")} value={planName(t, sub.plan)} />
          {date && <SumRow label={t("flock.billing.accessUntil", "Access until")} value={date} />}
          {card && <SumRow label={t("flock.billing.cardLabel", "Card")} value={card} />}
        </div>
        <div style={{ marginTop: 10 }}><Primary height={52} onClick={onKeep}>{t("flock.account.keep", "Keep my membership")}</Primary></div>
      </section>
    </MembershipFrame>
  );
}

/** BillingPastDue: "Update my card" opens the Stripe Customer Portal. */
export function BillingPastDue({ sub, busy, failed, onManage }: { sub: MembershipSub; busy: boolean; failed: boolean; onManage: () => void }) {
  const { t, i18n } = useTranslation();
  const card = useCardValue(sub.last4);
  const date = sub.periodEnd ? billingDay(sub.periodEnd, pickLocale(i18n.language)) : null;
  return (
    <MembershipFrame>
      <section role="alert" data-testid="billing-past-due" style={{ background: K.amberBg, border: `2px solid ${K.amberText}`, borderRadius: 20, padding: 20, display: "flex", flexDirection: "column", gap: 12 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <span style={{ ...grid, width: 40, height: 40, flexShrink: 0, borderRadius: 999, background: K.amberText, color: "#fff" }}><Card size={20} /></span>
          <span style={{ fontSize: 17, fontWeight: 700 }}>{t("flock.billing.pastDueTitle", "Your last payment didn't go through")}</span>
        </div>
        <p style={{ margin: 0, fontSize: 15, lineHeight: 1.5, color: K.amberText }}>
          {date
            ? t("flock.billing.pastDueLine", "It happens, often with an expired card. Update your card by {{date}} to keep your place in the Flock.", { date })
            : t("flock.billing.pastDueNoDate", "It happens, often with an expired card. Update your card to keep your place in the Flock.")}
        </p>
        <Primary height={52} disabled={busy} onClick={onManage}>{t("flock.billing.updateCard", "Update my card")}</Primary>
        {failed && <ErrorLine />}
      </section>
      <section style={{ background: "#fff", borderRadius: 20, padding: "6px 20px" }}>
        <SumRow first label={t("flock.billing.planLabel", "Plan")} value={planName(t, sub.plan)} />
        {date && <SumRow label={t("flock.billing.accessUntil", "Access until")} value={date} />}
        {card && <SumRow label={t("flock.billing.cardLabel", "Card")} value={card} />}
      </section>
      {sub.gift && <GiftNote cover={sub.gift} source="website" ending={false} stuck />}
      <AccountLink />
    </MembershipFrame>
  );
}

// ── Trial-first billing (Nov 30, 2026): draft screens, wording in REVIEW_QUEUE ──

function PlanBadge({ plan }: { plan: PaidPlan }) {
  const { t } = useTranslation();
  return <span style={{ fontSize: 17, fontWeight: 700 }}>{plan === "founding" ? t("flock.billing.planFounding", "Founding member") : isCrewPlan(plan) ? t("flock.billing.crewTitle", "Kya's Crew") : t("flock.billing.flockMember", "Flock member")}</span>;
}

/** Reminder text for a trial ending with no card (30 and 7 days out). */
function reminderLine(t: ReturnType<typeof useTranslation>["t"], prompt: Extract<CardPrompt, { kind: "reminder" }>, date: string) {
  return prompt.reminder === "7_day"
    ? t("flock.billing.reminder7", "Your free trial ends on {{date}}. Add a card to keep your membership going. No card, and it pauses until you add one.", { date })
    : t("flock.billing.reminder30", "Your free trial runs until {{date}}. Add a card whenever suits you, and nothing is charged before then.", { date });
}

/** BillingTrial: trialing with no card. */
export function BillingTrial({ sub, prompt, busy, failed, onAddCard, onPromo, promoState, notice }: {
  sub: MembershipSub;
  /** "Have an invite code?" */
  notice?: ReactNode;
  prompt: CardPrompt;
  busy: boolean;
  failed: boolean;
  onAddCard: () => void;
  /** Absent for founding (codes never apply to it). */
  onPromo?: (code: string) => void;
  promoState?: "idle" | "applied" | "bad";
}) {
  const { t, i18n } = useTranslation();
  const [code, setCode] = useState("");
  const gifted = coveredByGift(sub);
  const day = chargeDay(sub);
  const date = day ? billingDay(day, pickLocale(i18n.language)) : null;
  return (
    <MembershipFrame>
      {sub.gift && <GiftNote cover={sub.gift} source="website" ending={false} />}
      {prompt.kind === "reminder" && date && !gifted && (
        <section role="status" data-testid="billing-trial-reminder" style={{ background: K.amberBg, borderRadius: 20, padding: 16, fontSize: 15, lineHeight: 1.5, color: K.amberText }}>
          {reminderLine(t, prompt, date)}
        </section>
      )}
      <section data-testid="billing-trial" style={{ background: "#fff", borderRadius: 20, padding: 20 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <span style={{ ...grid, width: 44, height: 44, flexShrink: 0, borderRadius: 14, background: K.lime, color: K.forest }}><Leaf size={20} width={2} /></span>
          <span style={{ flexGrow: 1, display: "flex", flexDirection: "column", gap: 2 }}>
            <PlanBadge plan={sub.plan} />
            <span style={{ fontSize: 14, color: K.quiet }}>{gifted ? t("flock.gift.noCard", "No card yet") : t("flock.billing.trialNoCard", "Free trial · no card yet")}</span>
          </span>
        </div>
        <div style={{ marginTop: 14 }}>
          <SumRow label={t("flock.billing.planLabel", "Plan")} value={planName(t, sub.plan)} />
          {date && <SumRow label={gifted ? t("flock.billing.freeUntil", "Free until") : t("flock.billing.trialEnds", "Free trial ends")} value={date} />}
        </div>
        <div style={{ marginTop: 10 }}><Primary height={52} disabled={busy} onClick={onAddCard}>{t("flock.billing.addCard", "Add a card")}</Primary></div>
        {failed && <div style={{ marginTop: 10 }}><ErrorLine /></div>}
        <p style={{ margin: "10px 0 0", textAlign: "center", fontSize: 13, lineHeight: 1.45, color: K.quiet }}>
          {gifted
            ? t("flock.gift.noCardLine", "Nothing is charged before then. Without a card, your membership pauses that day and everything you've shared stays saved.")
            : t("flock.billing.trialNoCardLine", "Nothing is charged until your trial ends. If it ends without a card, your membership pauses and everything you've shared stays saved.")}
        </p>
      </section>
      <AccountLink />
      {notice}
      {onPromo && (
        <section style={{ background: "#fff", borderRadius: 20, padding: 20, display: "flex", flexDirection: "column", gap: 10 }}>
          <label htmlFor="billing-promo" style={{ fontSize: 15, fontWeight: 700 }}>{t("flock.billing.promoLabel", "Have a promotion code?")}</label>
          <div style={{ display: "flex", gap: 8 }}>
            <input id="billing-promo" value={code} onChange={(e) => setCode(e.target.value)} autoCapitalize="characters" autoComplete="off" style={{ flexGrow: 1, minWidth: 0, minHeight: 44, borderRadius: 12, border: `1px solid ${K.line}`, padding: "0 12px", fontSize: 16 }} />
            <button type="button" disabled={busy || !code.trim()} onClick={() => onPromo(code)} style={{ minHeight: 44, padding: "0 16px", borderRadius: 999, border: `2px solid ${K.forest}`, background: "#fff", color: K.forest, fontWeight: 700 }}>{t("flock.billing.promoApply", "Apply")}</button>
          </div>
          {promoState === "applied" && <p role="status" style={{ margin: 0, fontSize: 14, color: K.forest }}>{t("flock.billing.promoApplied", "Code added. It applies once your paid membership starts.")}</p>}
          {promoState === "bad" && <p role="alert" style={{ margin: 0, fontSize: 14, color: K.red }}>{t("flock.billing.promoBad", "That code didn't work. Check it and try again.")}</p>}
        </section>
      )}
    </MembershipFrame>
  );
}

/** A beta code is saved: the year they're about to start, and what happens after. */
export function BillingBeta({ kind, onBack, children }: { kind: "beta" | "gift"; onBack?: () => void; children: ReactNode }) {
  const { t } = useTranslation();
  return (
    <FlockSubPage title={<span className="block text-balance">{kind === "beta" ? t("flock.beta.startTitle", "Your first year in the Flock is free") : t("flock.gift.startTitle", "Your free trial first, then your gift")}</span>} fallback="/flock/you" onBack={onBack}>
      <section data-testid={`billing-${kind}`} className="rounded-[20px] bg-white p-5">{children}</section>
    </FlockSubPage>
  );
}

/** A rescue adopter whose code is being checked, or whose free months are ready. */
export function BillingRescue({ state, months, returning, onStart }: { state: "pending" | "approved"; months?: number | null; returning?: boolean; onStart: () => void }) {
  const { t } = useTranslation();
  return (
    <MembershipFrame>
      <RescueWait state={state} months={months} returning={returning} />
      {state === "approved" && (
        <Primary height={52} onClick={onStart}>{returning ? t("flock.rescue.start", "Start my free membership") : t("flock.billing.startTrial", "Start my free trial")}</Primary>
      )}
    </MembershipFrame>
  );
}

/** BillingPaused: the trial ended with no card. Adding one resumes it and charges today. */
export function BillingPaused({ sub, busy, failed, onAddCard }: { sub: MembershipSub; busy: boolean; failed: boolean; onAddCard: () => void }) {
  const { t } = useTranslation();
  return (
    <MembershipFrame>
      <section role="alert" data-testid="billing-paused" style={{ background: K.amberBg, border: `2px solid ${K.amberText}`, borderRadius: 20, padding: 20, display: "flex", flexDirection: "column", gap: 12 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <span style={{ ...grid, width: 40, height: 40, flexShrink: 0, borderRadius: 999, background: K.amberText, color: "#fff" }}><Card size={20} /></span>
          <span style={{ fontSize: 17, fontWeight: 700 }}>{t("flock.billing.pausedTitle", "Your membership is paused")}</span>
        </div>
        <p style={{ margin: 0, fontSize: 15, lineHeight: 1.5, color: K.amberText }}>
          {sub.plan === "founding"
            ? t("flock.billing.pausedFounderLine", "Your free trial ended without a card. Your journeys, posts and founding price are all waiting. Add a card to pick up where you left off.")
            : t("flock.billing.pausedLine", "Your free trial ended without a card. Your journeys and posts are all saved. Add a card to pick up where you left off.")}
        </p>
        <Primary height={52} disabled={busy} onClick={onAddCard}>{t("flock.billing.addCardResume", "Add a card and resume")}</Primary>
        {failed && <ErrorLine />}
        <p style={{ margin: 0, fontSize: 13, lineHeight: 1.45, color: K.amberText }}>{t("flock.billing.pausedCharge", "Your first charge is today, when you add the card. Your birds and the care app stay free either way.")}</p>
      </section>
      <section style={{ background: "#fff", borderRadius: 20, padding: "6px 20px" }}>
        <SumRow first label={t("flock.billing.planLabel", "Plan")} value={planName(t, sub.plan)} />
      </section>
      <AccountLink />
    </MembershipFrame>
  );
}

/** The Feed's prompt: the trial reminder (30 and 7 days out, no card) or the paused notice. */
export function TrialReminderBanner({ prompt }: { prompt: CardPrompt }) {
  const { t, i18n } = useTranslation();
  if (prompt.kind === "none") return null;
  const line = prompt.kind === "paused"
    ? t("flock.billing.bannerPaused", "Your membership is paused. Add a card to pick up where you left off.")
    : reminderLine(t, prompt, billingDay(prompt.trialEnd, pickLocale(i18n.language)));
  return (
    <section data-testid="billing-trial-banner" style={{ display: "flex", flexDirection: "column", gap: 10, padding: 16, borderRadius: 18, background: K.amberBg, color: K.amberText }}>
      <span style={{ fontSize: 15, lineHeight: 1.5 }}>{line}</span>
      <Link to="/flock/you/membership" style={{ alignSelf: "flex-start", display: "inline-flex", minHeight: 44, alignItems: "center", padding: "0 18px", borderRadius: 999, border: `2px solid ${K.forest}`, background: K.sunflower, color: K.forest, fontWeight: 700 }}>{t("flock.billing.addCard", "Add a card")}</Link>
    </section>
  );
}

/** The web, for someone who pays through Apple or Google (backlog 1.22): one
 *  membership per person, so nothing here sells; it says where to manage it.
 *  Draft wording (docs/REVIEW_QUEUE.md). */
export function BillingStoreMember({ source, endsOn, note }: { source: "apple" | "google"; endsOn: string | null; note?: ReactNode }) {
  const { t, i18n } = useTranslation();
  return (
    <MembershipFrame>
      {note}
      <section data-testid="billing-store-member" style={{ background: "#fff", borderRadius: 20, padding: 20, display: "flex", flexDirection: "column", gap: 10 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <span style={{ ...grid, width: 44, height: 44, flexShrink: 0, borderRadius: 14, background: K.lime, color: K.forest }}><Leaf size={20} width={2} /></span>
          <span style={{ fontSize: 17, fontWeight: 700 }}>{t("flock.billing.flockMember", "Flock member")}</span>
        </div>
        <p style={{ margin: 0, fontSize: 15, lineHeight: 1.5, color: K.ink }}>
          {endsOn && <>{t("flock.account.endsOn", "Your membership ends on {{date}}. You won't be charged again.", { date: billingDay(endsOn, pickLocale(i18n.language)) })}{" "}</>}
          {endsOn
            ? source === "apple"
              ? t("flock.keep.whereApple", "You joined with Apple, so you can keep it in Settings on your iPhone.")
              : t("flock.keep.whereGoogle", "You joined with Google Play, so you can keep it in the Play Store app on your phone.")
            : source === "apple"
            ? t("flock.store.webApple", "You pay for your membership through Apple. To change your plan or cancel, open Settings on your iPhone, tap your name, then Subscriptions.")
            : t("flock.store.webGoogle", "You pay for your membership through Google Play. To change your plan or cancel, open the Play Store app, tap your profile picture, then Payments and subscriptions.")}
        </p>
      </section>
    </MembershipFrame>
  );
}
