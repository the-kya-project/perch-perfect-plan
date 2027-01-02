/**
 * The emails trial-first billing sends (Nov 30, 2026), switched off with
 * billing (BILLING_ENABLED):
 *   - the trial reminder, 30 and 7 days before a trial ends with no card on
 *     file (the 30-day one is skipped for trials shorter than 30 days), sent
 *     by the daily hook /api/public/hooks/trial-reminders;
 *   - the emails before a charge (billingNotices.ts, same hook): a yearly
 *     renewal 30 days ahead, and a trial with a card saved 7 days ahead, plus
 *     an alert to Brittany when one couldn't go;
 *   - the founding payment alert to Brittany, for every failed payment on a
 *     founding membership, sent by the billing webhook;
 *   - the refund alert to Brittany, for a refund that left the membership in
 *     place (part of a payment, or an older one), sent by the same webhook.
 *
 * The reminder wording is a DRAFT for Brittany's review (docs/REVIEW_QUEUE.md,
 * "Copy that merged" once she approves it), English only until then. It's
 * written here, not in emails.en.jsonc, so the review can change it in one
 * place; it moves to the email strings with the Dutch pass.
 */
import { stripeDashboardUrl } from "./webBillingAccess";
import { flockShell, type FlockBlock } from "./flockClub";
import { escapeHtml, type BuiltEmail } from "./emailTemplates";
import type { ReminderKind } from "./billingTrials";
import type { RefundAlert } from "./billingRefunds";
import { isCrewPlan, type PaidPlan } from "./billing";
import { isYearly, type ChargePreview, type NoticeAlertReason, type NoticeKind, type UpcomingCharge } from "./billingNotices";

const APP_URL = "https://app.thekyaproject.com";
/** The screen where a member adds a card. */
export const ADD_CARD_PATH = "/flock/you/membership";

/** Where the founding payment alerts go (Brittany's decision). */
export function foundingAlertTo(env: Record<string, string | undefined>): string {
  return env.FOUNDING_ALERT_TO?.trim() || "brittany@thekyaproject.com";
}

export function trialDay(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "America/New_York" });
}

/** The words, so the review queue and the tests read the same lines. */
export function trialReminderCopy(kind: ReminderKind, opts: { date: string; founder: boolean }) {
  const { date } = opts;
  if (kind === "30_day") {
    return {
      subject: `Your free Flock membership runs until ${date}`,
      preheader: "A month to go. Add a card whenever suits you.",
      body: [
        `Your free time in the Flock runs until ${date}, about a month from now. We hope it's been a good place for you and your bird.`,
        opts.founder
          ? "If you'd like to stay, add a card any time before then. Your founding price of $15 a month stays yours, and nothing is charged until your free time ends."
          : "If you'd like to stay, add a card any time before then. Nothing is charged until your free time ends, and you can cancel whenever you like.",
        "If you'd rather not, there's nothing to do. Your membership will pause, everything you've shared stays saved, and your birds and the care app stay free.",
      ],
      button: "Add a card",
    };
  }
  return {
    subject: `Your free Flock membership ends on ${date}`,
    preheader: "One week left of your free time.",
    body: [
      `Just a note that your free time in the Flock ends on ${date}, a week from now.`,
      opts.founder
        ? "To keep your membership going at your founding price of $15 a month, add a card before then. Your first charge would be on that day."
        : "To keep your membership going, add a card before then. Your first charge would be on that day, and you can cancel any time.",
      "No card is fine too. Your membership will pause, nothing you've shared is lost, and you can add a card later to pick up where you left off. Your birds and the care app stay free either way.",
    ],
    button: "Add a card",
  };
}

export function buildTrialReminderEmail(kind: ReminderKind, opts: { trialEnd: string; founder: boolean; firstName?: string | null }): BuiltEmail {
  const date = trialDay(opts.trialEnd);
  const c = trialReminderCopy(kind, { date, founder: opts.founder });
  const first = opts.firstName ? escapeHtml(opts.firstName.trim().split(/\s+/)[0]) : "";
  const blocks: FlockBlock[] = [
    { kind: "p", text: first ? `Hi ${first},` : "Hi there," },
    ...c.body.map((text) => ({ kind: "p" as const, text: escapeHtml(text) })),
    { kind: "button", label: c.button, href: `${APP_URL}${ADD_CARD_PATH}` },
    { kind: "signature" } as FlockBlock,
  ];
  return flockShell({
    headline: c.subject,
    preheader: c.preheader,
    pill: "The Flock",
    blocks,
    footerWhy: "You're getting this because your free Flock membership is ending. It's about your account, so there's no unsubscribe link.",
    link: APP_URL,
    locale: "en",
  });
}

/** The words of the two emails before a charge. A DRAFT for Brittany's review
 *  (docs/REVIEW_QUEUE.md), English only until the Dutch is written. */
export function chargeNoticeCopy(kind: NoticeKind, opts: { chargeOn: string; plan: PaidPlan; charge: ChargePreview }) {
  const { plan, charge } = opts;
  const date = trialDay(opts.chargeOn);
  const amount = refundMoney(charge.firstCents, charge.currency);
  const later = refundMoney(charge.laterCents, charge.currency);
  const every = isYearly(plan) ? "every year" : "every month";
  // A yearly membership that changes to monthly that day (a waiting switch).
  if (kind === "yearly_renewal" && !isYearly(plan)) {
    return {
      subject: `Your membership changes to monthly on ${date}`,
      preheader: `We'll charge ${amount} to the card you have on file.`,
      body: [
        `Your membership changes to ${isCrewPlan(plan) ? "Kya's Crew" : "the Flock"}, monthly, on ${date}. We'll charge ${amount} to the card you have on file that day, and ${charge.laterCents === charge.firstCents ? "the same amount" : later} every month after that until you cancel.`,
        `If you'd like to update your card, change your plan, or cancel, you can do that in Membership and billing any time before ${date}.`,
        "Your birds and the care app stay free either way.",
      ],
      button: "Manage my membership",
    };
  }
  if (kind === "yearly_renewal") {
    return {
      subject: `Your yearly membership renews on ${date}`,
      preheader: `We'll charge ${amount} to the card you have on file.`,
      body: [
        `Your yearly ${isCrewPlan(plan) ? "Kya's Crew" : "Flock"} membership renews on ${date}. We'll charge ${amount} to the card you have on file, and you'll have another year in the Flock.`,
        `If you'd like to stay, there's nothing you need to do. If you'd like to update your card, change your plan, or cancel, you can do that in Membership and billing any time before ${date}.`,
        "If you change your mind after it renews, let us know within 14 days and we'll refund that payment in full. Your birds and the care app stay free either way.",
      ],
      button: "Manage my membership",
    };
  }
  const lower = charge.lower;
  const starts = `Your free time in the Flock ends on ${date}, and your paid membership starts that day.`;
  const pays =
    charge.firstCents <= 0 ? "Nothing will be charged that day."
    : lower || charge.laterCents !== charge.firstCents ? `We'll charge ${amount} to the card you have on file.`
    : `We'll charge ${amount} to the card you have on file, then the same amount ${every} until you cancel.`;
  const after =
    lower?.why === "first" ? `${charge.firstCents <= 0 ? "Your discount covers the first payment." : "That first payment is lower because of your discount."} After that, we'll charge ${later} ${every} until you cancel.`
    : lower?.why === "until" ? `Your discount lasts until ${trialDay(lower.until)}. After that, we'll charge ${later} ${every} until you cancel.`
    : lower?.why === "steps" ? `Your discounts end at different times, so later payments will be higher, up to ${later} ${every} until you cancel.`
    : lower?.why === "credit" ? `${charge.firstCents <= 0 ? "The credit on your account covers the first payment." : "That first payment is lower because of a credit on your account."} After that, we'll charge ${later} ${every} until you cancel.`
    : charge.laterCents !== charge.firstCents ? `After that, we'll charge ${later} ${every} until you cancel.`
    : null;
  return {
    subject: `Your free trial ends on ${date}`,
    preheader: charge.firstCents <= 0 ? "Your paid membership starts that day." : `We'll charge ${amount} to the card you have on file.`,
    body: [
      [starts, pays, after].filter(Boolean).join(" "),
      `If you'd like to stay, there's nothing you need to do. If you'd rather not, cancel in Membership and billing before ${date} and you won't be charged.`,
      "Your birds and the care app stay free either way.",
    ],
    button: "Manage my membership",
  };
}

export function buildChargeNoticeEmail(kind: NoticeKind, opts: { chargeOn: string; plan: PaidPlan; charge: ChargePreview; firstName?: string | null }): BuiltEmail {
  const c = chargeNoticeCopy(kind, opts);
  const first = opts.firstName ? escapeHtml(opts.firstName.trim().split(/\s+/)[0]) : "";
  return flockShell({
    headline: c.subject,
    preheader: c.preheader,
    pill: "The Flock",
    blocks: [
      { kind: "p", text: first ? `Hi ${first},` : "Hi there," },
      ...c.body.map((text) => ({ kind: "p" as const, text: escapeHtml(text) })),
      { kind: "button", label: c.button, href: `${APP_URL}${ADD_CARD_PATH}` },
      { kind: "signature" } as FlockBlock,
    ],
    footerWhy: `You're getting this because your ${kind === "yearly_renewal" ? "yearly membership is about to renew" : "free trial is ending and you have a card on file"}. It's about your account, so there's no unsubscribe link.`,
    link: APP_URL,
    locale: "en",
  });
}

/** The words of the email after joining on our website (backlog 1.25), as
 *  Brittany approved them (docs/flock/specs/join-pages-copy.md, section 2).
 *  `firstOn` is the first payment after a free trial; without it they paid
 *  today. English only until the Dutch is written. */
export type JoinedEmail = {
  plan: Exclude<PaidPlan, "founding">;
  /** The first payment: today, or on `firstOn`. */
  firstCents: number;
  /** Every payment after that. */
  laterCents: number;
  firstOn: string | null;
  renewsOn: string | null;
  /** "Visa ending in 4242". */
  card: string | null;
  firstName?: string | null;
};
export function joinedCopy(o: Omit<JoinedEmail, "firstName">) {
  const crew = isCrewPlan(o.plan);
  const yearly = isYearly(o.plan);
  const name = crew ? "Kya's Crew" : "The Flock";
  const inText = crew ? "Kya's Crew" : "the Flock";
  const subjectName = crew ? "Kya's Crew" : "Flock";
  const cents = (n: number) => refundMoney(n, "usd");
  const facts = [["Your membership", `${name}, ${yearly ? "yearly" : "monthly"}`]];
  if (o.firstOn) facts.push(["Your first payment", `${cents(o.firstCents)} on ${trialDay(o.firstOn)}`]);
  if (o.card) facts.push(["Paying with", o.card]);
  const change = "You can change your plan, update your card or cancel any time in Manage your account.";
  return {
    subject: o.firstOn ? `Your ${subjectName} membership is set up` : `Your ${subjectName} membership has started`,
    preheader: o.firstOn ? "You paid nothing today. Here's what happens next." : "Your receipt and renewal date.",
    open: o.firstOn
      ? `Welcome to ${inText}. You paid nothing today.`
      : `Welcome back to ${inText}. You paid ${cents(o.firstCents)} today, and your membership renews${o.renewsOn ? ` on ${trialDay(o.renewsOn)}` : ""} at ${cents(o.laterCents)} a ${yearly ? "year" : "month"} until you cancel.`,
    facts,
    after: o.firstOn
      ? [
          `After that, your membership renews every ${yearly ? "year" : "month"} at ${cents(o.laterCents)} until you cancel. We'll email you before your first payment.`,
          `${change} If you cancel before ${trialDay(o.firstOn)}, you won't be charged.`,
        ]
      : [change],
    button: "Open Kya & Co.",
    close: "Questions? Reply to this email and I'll help.",
    sign: "Brittany and Kya",
  };
}

/** SWITCHED OFF: nothing sends this yet. When something does, put "and we've
 *  emailed you the details" back on the welcome page (routes/checkout.tsx).
 *  Never for people who join with Apple: Apple sends its own receipt. */
export function buildJoinedEmail(o: JoinedEmail): BuiltEmail {
  const c = joinedCopy(o);
  const first = o.firstName ? escapeHtml(o.firstName.trim().split(/\s+/)[0]) : "";
  const p = (text: string) => ({ kind: "p" as const, text: escapeHtml(text) });
  return flockShell({
    headline: c.subject,
    preheader: c.preheader,
    pill: isCrewPlan(o.plan) ? "Kya's Crew" : "The Flock",
    blocks: [
      { kind: "p", text: first ? `Hi ${first},` : "Hi there," },
      p(c.open),
      { kind: "p", text: c.facts.map(([label, value]) => `<strong>${escapeHtml(label)}:</strong> ${escapeHtml(value)}`).join("<br>") },
      ...c.after.map(p),
      { kind: "button", label: escapeHtml(c.button), href: `${APP_URL}/flock` },
      p(c.close),
      p(c.sign),
    ],
    footerWhy: "You're getting this because you joined on our website. It's about your account, so there's no unsubscribe link.",
    link: APP_URL,
    locale: "en",
  });
}

/** To Brittany only: an email before a charge that couldn't go. Stripe ids,
 *  never the member's name or email. */
export function buildNoticeAlertEmail(input: { item: UpcomingCharge; reason: NoticeAlertReason; test?: boolean }): BuiltEmail {
  const { item, reason } = input;
  const yearly = item.kind === "yearly_renewal";
  const date = trialDay(item.charge_on);
  const subject = `${input.test ? "TEST · " : ""}A member wasn't emailed before their ${yearly ? "yearly renewal" : "trial ends"}`;
  const what = yearly ? `A yearly membership renews on ${date}` : `A free trial with a card on file ends on ${date}`;
  const lines = [
    reason === "late"
      ? `${what}, and the member hasn't had the email about it. There are fewer than ${yearly ? 15 : 3} days left, so it wasn't sent.${yearly ? "" : " This can simply mean they added their card in the last few days."}`
      : `${what}, and the email about it can't reach the member: there's no address on the account, or our email service won't deliver to it (an earlier bounce, complaint or unsubscribe).`,
    "They'll still be charged on that day unless they cancel. You can write to them yourself, or change the subscription in Stripe. You won't get another email about this one.",
    `Subscription: ${stripeDashboardUrl(`subscriptions/${encodeURIComponent(item.subscription_id)}`)}`,
  ];
  const html = `<div style="font-family:-apple-system,Segoe UI,Arial,sans-serif;font-size:15px;line-height:1.5;color:#1a3d2e">${
    input.test ? '<p style="display:inline-block;padding:4px 10px;border-radius:999px;background:#fde68a;font-weight:700">TEST</p>' : ""
  }${lines.map((l) => `<p>${escapeHtml(l)}</p>`).join("")}</div>`;
  return { subject, html, text: lines.join("\n\n") };
}

/** To Brittany only: a charge that should have moved past a gift, or a rescue
 *  adopter's free months, and hasn't (freeTime.ts). At most once a day each. */
export function buildFreeTimeAlertEmail(input: { subscriptionId: string; chargeOn: string }): BuiltEmail {
  const date = trialDay(input.chargeOn);
  const subject = `A member's free time hasn't been added in Stripe`;
  const lines = [
    `A member has a gift, or free months to add for a rescue adoption, and moving their next charge in Stripe didn't work. If it isn't moved, their card is charged on ${date}.`,
    "The app tries again every 15 minutes, so this may already be fixed. You'll get this once a day until it is.",
    `Subscription: ${stripeDashboardUrl(`subscriptions/${encodeURIComponent(input.subscriptionId)}`)}`,
  ];
  const html = `<div style="font-family:-apple-system,Segoe UI,Arial,sans-serif;font-size:15px;line-height:1.5;color:#1a3d2e">${lines.map((l) => `<p>${escapeHtml(l)}</p>`).join("")}</div>`;
  return { subject, html, text: lines.join("\n\n") };
}

export type HostlessEvent = { event_id: string; title: string; starts_at: string; region_name: string | null; online: boolean; going: number; has_host: boolean };

/** To Brittany only: someone who set up chapter events deleted their account.
 *  Never says who. `events` null: we couldn't do it, so she checks by hand. */
export function buildHostlessEventsEmail(events: HostlessEvent[] | null): BuiltEmail {
  const when = (iso: string) => new Date(iso).toLocaleString("en-US", { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/New_York", timeZoneName: "short" });
  const need = (e: HostlessEvent) => (e.has_host ? "It has a host, but needs a new meeting link." : e.online ? "It needs a host and a new meeting link." : "It needs a host.");
  const subject = events === null ? "Check chapter events after an account was deleted"
    : events.length === 1 ? "A chapter event needs someone to take over" : `${events.length} chapter events need someone to take over`;
  const lines = events === null
    ? ["Someone deleted their account, and we couldn't check whether they had chapter events coming up. Their events stay, without their name. Look through each chapter's Events tab for one that needs a host."]
    : [
        "The person who set this up deleted their account. Their name and any meeting link are off the event, and members can still see it and say they're going.",
        ...events.map((e) => `${e.title}\n${when(e.starts_at)} · ${e.region_name ?? "No chapter"} · ${e.going} going\n${need(e)}\nhttps://app.thekyaproject.com/flock/events/${e.event_id}`),
        "You or the chapter's lead can open the event and tap \"I'll host it\", change its details, or cancel it. Everyone going is told if it's canceled.",
      ];
  const html = `<div style="font-family:-apple-system,Segoe UI,Arial,sans-serif;font-size:15px;line-height:1.5;color:#1a3d2e">${lines.map((l) => `<p>${escapeHtml(l).replaceAll("\n", "<br>")}</p>`).join("")}</div>`;
  return { subject, html, text: lines.join("\n\n") };
}

/** To Brittany only. Plain, so it reads the same in any mail app. */
export function buildFoundingFailureEmail(input: { invoiceId: string; subscriptionId: string; memberEmail: string | null; test?: boolean }): BuiltEmail {
  const tag = input.test ? "TEST · " : "";
  const subject = `${tag}A founding member's payment didn't go through`;
  const who = input.memberEmail ?? "(no email on the account)";
  const invoice = `${stripeDashboardUrl(`invoices/${encodeURIComponent(input.invoiceId)}`)}`;
  const sub = `${stripeDashboardUrl(`subscriptions/${encodeURIComponent(input.subscriptionId)}`)}`;
  const lines = [
    "A payment on a founding membership failed. Stripe will retry it on its usual schedule; nothing in the app changes until the subscription's status does.",
    `Member: ${who}`,
    `Invoice: ${invoice}`,
    `Subscription: ${sub}`,
  ];
  const text = lines.join("\n\n");
  const html = `<div style="font-family:-apple-system,Segoe UI,Arial,sans-serif;font-size:15px;line-height:1.5;color:#1a3d2e">${
    input.test ? '<p style="display:inline-block;padding:4px 10px;border-radius:999px;background:#fde68a;font-weight:700">TEST</p>' : ""
  }${lines.map((l) => `<p>${escapeHtml(l)}</p>`).join("")}</div>`;
  return { subject, html, text };
}

/** To Brittany only: a refund that didn't end the membership. Stripe ids, never
 *  the member's name or email. */
export function buildRefundKeptEmail(input: Omit<RefundAlert, "userId"> & { test?: boolean }): BuiltEmail {
  const money = (cents: number) => refundMoney(cents, input.currency);
  const active = ["active", "trialing", "past_due"].includes(input.subscriptionStatus);
  const subject = `${input.test ? "TEST · " : ""}A refund went through, and the membership is still ${active ? "active" : "there"}`;
  const dash = (kind: string, id: string) => stripeDashboardUrl(`${kind}/${encodeURIComponent(id)}`);
  const lines = [
    input.why === "partial"
      ? `${money(input.refundCents)} was refunded on a ${money(input.chargeCents)} membership payment (${money(input.chargeRefundedCents)} refunded so far). It was only part of the payment, so the membership wasn't canceled.`
      : `${money(input.refundCents)} was refunded, and that payment of ${money(input.chargeCents)} is now fully refunded. It wasn't the payment for the latest paid period, so the membership wasn't canceled.`,
    `The membership is still ${active ? "active" : "in place"} (Stripe status: ${input.subscriptionStatus}). To end it, cancel the subscription in Stripe.`,
    `Refund: ${input.refundId}`,
    `Payment: ${dash("payments", input.chargeId)}`,
    `Invoice: ${dash("invoices", input.invoiceId)}`,
    `Subscription: ${dash("subscriptions", input.subscriptionId)}`,
  ];
  const html = `<div style="font-family:-apple-system,Segoe UI,Arial,sans-serif;font-size:15px;line-height:1.5;color:#1a3d2e">${
    input.test ? '<p style="display:inline-block;padding:4px 10px;border-radius:999px;background:#fde68a;font-weight:700">TEST</p>' : ""
  }${lines.map((l) => `<p>${escapeHtml(l)}</p>`).join("")}</div>`;
  return { subject, html, text: lines.join("\n\n") };
}

/** To Brittany only: a membership that started while its account was being
 *  deleted, or a deleted account we couldn't check in Stripe. */
export function buildLateMembershipEmail(
  input: { ended: true; subscriptionId: string; paid: { cents: number; currency: string } | null } | { ended: false; customerId: string },
): BuiltEmail {
  const subject = input.ended ? "A membership started while its account was being deleted" : "Please check Stripe: a deleted account may still have a membership";
  const lines = input.ended
    ? [
        "Someone deleted their account while a membership was still starting. We've canceled it in Stripe, so the card won't be charged again.",
        input.paid === null
          ? "We couldn't check whether they paid anything. Please look in Stripe."
          : input.paid.cents > 0
            ? `They paid ${refundMoney(input.paid.cents, input.paid.currency)}, and it hasn't been refunded. You can refund it in Stripe.`
            : "They weren't charged.",
        `Subscription: ${stripeDashboardUrl(`subscriptions/${encodeURIComponent(input.subscriptionId)}`)}`,
      ]
    : [
        "Someone deleted their account, and we couldn't confirm that nothing was left running in Stripe. Please open the customer and cancel any membership that's still active.",
        `Customer: ${stripeDashboardUrl(`customers/${encodeURIComponent(input.customerId)}`)}`,
      ];
  const html = `<div style="font-family:-apple-system,Segoe UI,Arial,sans-serif;font-size:15px;line-height:1.5;color:#1a3d2e">${lines.map((l) => `<p>${escapeHtml(l)}</p>`).join("")}</div>`;
  return { subject, html, text: lines.join("\n\n") };
}

function refundMoney(cents: number, currency: string): string {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: currency.toUpperCase() }).format(cents / 100);
}
