/**
 * The emails about pausing and removing Flock members (backlog 2.14; wording
 * approved by Brittany, Dec 23, 2026, docs/flock/specs/removing-members.md).
 *   - To the member: paused, removed, pause ended early, let back in. English
 *     and Dutch, in emails.*.jsonc.
 *   - To Brittany: the refund to send by hand, a store membership, a gift's
 *     time left, and a cancellation Stripe hasn't confirmed. English only.
 *     Never the reason: it stays in the private history.
 * Server only (emailT).
 */
import { stripeDashboardUrl } from "./webBillingAccess";
import { emailT } from "./i18n/emailI18n.server";
import { escapeHtml, type BuiltEmail } from "./emailTemplates";
import { flockShell, type FlockBlock } from "./flockClub";
import type { AdminAlert, RemovalFacts } from "./removalBilling";
import { membershipLine, money, type RemovalRefund } from "./removalRefund";

const APP_URL = "https://app.thekyaproject.com";
export const REMOVED_PAGE = `${APP_URL}/admin/members`;
const EASTERN = "America/New_York";

const lang = (locale: string) => (locale === "nl" ? "nl-NL" : "en-US");
export function standingDay(iso: string, locale = "en"): string {
  return new Date(iso).toLocaleDateString(lang(locale), { month: "long", day: "numeric", year: "numeric", timeZone: EASTERN });
}
export function standingTime(iso: string, locale = "en"): string {
  const time = new Date(iso).toLocaleTimeString(lang(locale), { hour: "numeric", minute: "2-digit", timeZone: EASTERN });
  return `${time} Eastern`;
}
const easternDate = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: EASTERN });

export type MemberMessage = "paused" | "removed" | "pause_ended" | "let_back_in";

export function buildMemberMessage(kind: MemberMessage, f: Partial<RemovalFacts>, locale: string): BuiltEmail {
  const t = emailT(locale);
  const first = f.first_name?.trim().split(/\s+/)[0];
  const blocks: FlockBlock[] = [{ kind: "p", text: first ? t("email.standing.hi", { firstName: escapeHtml(first) }) : t("email.standing.hiNoName") }];
  const p = (text: string) => blocks.push({ kind: "p", text });
  const reason = () => {
    if (f.reason) blocks.push({ kind: "card", title: t("email.standing.fromTeam"), body: escapeHtml(f.reason).replace(/\r?\n/g, "<br>") });
  };
  let headline: string;
  let preheader: string;

  if (kind === "paused") {
    const date = standingDay(f.ends_at!, locale);
    headline = t("email.standing.paused.headline", { date });
    preheader = t("email.standing.paused.preview");
    reason();
    p(t("email.standing.paused.body", { date, time: standingTime(f.ends_at!, locale) }));
    p(t("email.standing.appeal"));
  } else if (kind === "removed") {
    headline = t("email.standing.removed.headline");
    preheader = t("email.standing.removed.preview");
    reason();
    const date = standingDay(f.content_due_at!, locale);
    p(f.has_journeys ? t("email.standing.removed.content", { date }) : t("email.standing.removed.contentNoJourneys", { date }));
    if (f.has_journeys) p(f.birds === 1 ? t("email.standing.removed.journeysOne") : t("email.standing.removed.journeys"));
    p(t("email.standing.removed.rejoin"));
    const line = membershipLine(f.web);
    if (line) p(t(`email.standing.removed.money.${line.kind}`, "cents" in line ? { amount: money(line.cents, line.currency, locale) } : {}));
    if (f.store) {
      const k = `email.standing.store.${f.store}`;
      blocks.push({ kind: "subhead", text: t(`${k}.title`) });
      p(t(`${k}.body`));
      blocks.push({ kind: "steps", items: [1, 2, 3].map((n) => ({ title: "", text: t(`${k}.step${n}`) })) });
    }
    p(t("email.standing.appeal"));
  } else if (kind === "pause_ended") {
    headline = t("email.standing.pauseEnded.headline");
    preheader = t("email.standing.pauseEnded.preview");
    p(t("email.standing.pauseEnded.body"));
  } else {
    headline = t("email.standing.letIn.headline");
    preheader = t("email.standing.letIn.preview");
    p(t("email.standing.letIn.body"));
    p(t("email.standing.letIn.content"));
  }
  blocks.push({ kind: "button", label: t("email.standing.open"), href: APP_URL });
  return flockShell({ headline, preheader, pill: t("email.standing.pill"), blocks, footerWhy: t("email.standing.foot"), link: APP_URL, locale });
}

const PLAN: Record<string, string> = {
  founding: "the Flock, founding price", monthly: "the Flock, monthly", annual: "the Flock, yearly",
  crew_monthly: "Kya's Crew, monthly", crew_annual: "Kya's Crew, yearly",
};

/** How the amount was worked out; the admin's form says the same in its own words. */
function refundWhy(r: RemovalRefund): string {
  if (r.why === "late") return "They were charged after they were removed, so this is that whole charge";
  if (r.why === "part") return `Unused: ${r.days_left} of ${r.days_total} days`;
  const when = r.days_since === 0 ? "Paid today" : `Paid ${r.days_since} ${r.days_since === 1 ? "day" : "days"} ago`;
  const what = r.first_payment ? "a first payment" : "a yearly renewal";
  return `${when}, within 14 days of ${what}, so this is ${r.refunded_cents > 0 ? "the rest of that payment" : "the whole payment"}`;
}

type Line = string | { html: string; text: string };
const link = (href: string, label: string): string => `<a href="${escapeHtml(href)}" style="color:#1a3d2e;font-weight:700">${escapeHtml(label)}</a>`;

/** Plain, so it reads the same in any mail app. */
export function buildRemovalAlert(alert: AdminAlert, f: RemovalFacts, opts: { customerId?: string | null; test?: boolean } = {}): BuiltEmail {
  const name = f.name ?? "A member";
  const since = f.since ?? f.ends_removed_at;
  const who = f.barred === "email_blocked"
    ? `${name} has a new account with a removed person's email address, so it can't use the Flock.`
    : `${name} was removed from the Flock${since ? ` on ${easternDate(since)} at ${standingTime(since)}` : ""}${f.acted_by ? `, by ${f.acted_by}` : ""}.`;
  const lines: Line[] = [];
  let subject: string;
  const dash = (path: string) => stripeDashboardUrl(path);
  const giftLine = (until: string) => {
    const days = Math.max(0, Math.ceil((Date.parse(until) - Date.now()) / 86_400_000));
    return `They also have time left on a gift: it runs until ${standingDay(until)} (${days} ${days === 1 ? "day" : "days"}). It gives no access while they're removed. Nothing is refunded automatically, so that's yours to decide.`;
  };

  if (alert.kind === "refund") {
    const r = alert.refund;
    const amount = money(r.amount_cents, r.currency);
    subject = `Refund ${amount} in Stripe: a member was removed`;
    lines.push(who, "Their website membership is canceled and they won't be charged again. Nothing has been refunded.");
    lines.push({ html: `<strong>Refund to send by hand: ${escapeHtml(amount)}</strong>`, text: `Refund to send by hand: ${amount}` });
    lines.push(`Plan: ${PLAN[r.plan] ?? r.plan}`);
    lines.push(`${r.why === "late" ? "Payment" : "Last payment"}: ${money(r.paid_cents, r.currency)} on ${easternDate(r.paid_at)}${r.refunded_cents > 0 ? ` (${money(r.refunded_cents, r.currency)} already refunded)` : ""}`);
    lines.push(refundWhy(r));
    const href = dash(r.charge_id ? `payments/${encodeURIComponent(r.charge_id)}` : `invoices/${encodeURIComponent(r.invoice_id)}`);
    const whole = r.amount_cents === r.paid_cents;
    const rest = `, choose Refund payment, ${whole ? "keep the full amount" : `type ${(r.amount_cents / 100).toFixed(2)}`}, pick a reason, and click Refund.`;
    lines.push({ html: `To send it: ${link(href, "open the payment in Stripe")}${escapeHtml(rest)}`, text: `To send it: open the payment in Stripe (${href})${rest}` });
    if (f.barred === "removed") lines.push(`${name} has been told a refund is coming to the card they paid with.`);
    if (alert.giftUntil) lines.push(giftLine(alert.giftUntil));
  } else if (alert.kind === "stripe_failed") {
    subject = "Action needed: a removed member could still be charged";
    lines.push(`${who} Their access has ended.`);
    lines.push({
      html: "<strong>Stripe hasn't confirmed that their membership is canceled,</strong> so they could still be charged. We're trying again every 15 minutes and will email you when it works.",
      text: "Stripe hasn't confirmed that their membership is canceled, so they could still be charged. We're trying again every 15 minutes and will email you when it works.",
    });
    const href = opts.customerId ? dash(`customers/${encodeURIComponent(opts.customerId)}`) : dash("subscriptions");
    const rest = ", choose Cancel subscription, then Immediately, with no refund. We'll work out the refund and email you the amount.";
    lines.push({ html: `To do it yourself: ${link(href, "open their subscription in Stripe")}${escapeHtml(rest)}`, text: `To do it yourself: open their subscription in Stripe (${href})${rest}` });
  } else if (alert.kind === "stripe_confirmed") {
    subject = "Fixed: a removed member's membership is canceled";
    lines.push(who, "Stripe has now confirmed that their membership is canceled. They won't be charged again, and there's nothing to refund.");
  } else if (alert.kind === "store") {
    const s = f.store_membership!;
    const [store, channel] = s.source === "apple" ? ["Apple", "the App Store"] : ["Google", "Google Play"];
    subject = alert.renewed ? `A removed member's ${store} membership renewed` : `A removed member still has ${s.source === "apple" ? "an Apple" : "a Google"} membership`;
    lines.push(who);
    lines.push(s.will_renew
      ? `They pay through ${channel}. We can't cancel or refund that for them, so ${store} keeps charging until they cancel. They have no access either way.`
      : `They pay through ${channel}, and they've already canceled, so ${store} won't charge them again. They have no access either way.`);
    lines.push(`Plan: ${PLAN[s.plan] ?? s.plan}`);
    if (s.renews_at) lines.push(`${s.will_renew ? "Renews" : "Ends"}: ${easternDate(s.renews_at)}`);
    if (s.will_renew) lines.push(`We've shown ${f.barred === "removed" ? "and emailed " : ""}them the steps to cancel and to ask ${store} for a refund. You don't need to do anything now. We'll email you if it renews.`);
    if (s.source === "google") lines.push("You can also cancel and refund the order yourself in the Play Console.");
  } else {
    subject = "A removed member has time left on a gift";
    lines.push(who, giftLine(alert.until));
  }
  if (f.barred === "removed" && alert.kind === "refund") lines.push("The reason they were given is in the private history, not in this email.");
  lines.push({ html: link(REMOVED_PAGE, "See the removal in Kya & Co."), text: `See the removal in Kya & Co.: ${REMOVED_PAGE}` });

  const html = `<div style="font-family:-apple-system,Segoe UI,Arial,sans-serif;font-size:15px;line-height:1.5;color:#1a3d2e">${
    opts.test ? '<p style="display:inline-block;padding:4px 10px;border-radius:999px;background:#fde68a;font-weight:700">TEST</p>' : ""
  }${lines.map((l) => `<p>${typeof l === "string" ? escapeHtml(l) : l.html}</p>`).join("")}</div>`;
  return { subject: `${opts.test ? "TEST · " : ""}${subject}`, html, text: lines.map((l) => (typeof l === "string" ? l : l.text)).join("\n\n") };
}
