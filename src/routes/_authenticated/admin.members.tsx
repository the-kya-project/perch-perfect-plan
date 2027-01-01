import { useId, useState } from "react";
import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Loader2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { K, KyaBackRow, KyaBody, KyaCard, KyaField, KyaHeader, KyaHeading, KyaPage, KyaPrimaryButton, KyaSecondaryButton, KyaTitle } from "@/components/kya";
import { AdminOnly } from "@/components/flock/AdminOnly";
import { FlockChips } from "@/components/flock/FlockChips";
import { Amber, standingFailure, StandingUndoSheet, storeName } from "@/components/flock/StandingAdmin";
import { FromTheTeam } from "@/components/flock/StandingParts";
import { FLOCK_ENABLED_QUERY } from "@/lib/flock";
import { DEPLOY_ENV } from "@/lib/deployEnv";
import { stripeDashboardUrl } from "@/lib/webBillingAccess";
import {
  findRemovedEmail, historyHasMore, letEmailBackIn, olderHistory, refundTotal, standingDay, standingTime, useInvalidateStanding,
  useStandingHistory, useStandingList, type FoundEmail, type HistoryRow, type StandingRow,
} from "@/lib/flockStanding";
import { retryCancellation } from "@/lib/flockStanding.functions";
import { money } from "@/lib/removalRefund";

// Paused and removed members, and the private history (backlog 2.14, mockups 6
// and 6b in docs/flock/mockups/removing-members/). Behind the Flock gate, then
// admins only: the database refuses chapter leads, reviewers and everyone else.
const SHOW = ["removed", "paused", "history"] as const;
type Show = (typeof SHOW)[number];

export const Route = createFileRoute("/_authenticated/admin/members")({
  validateSearch: (s: Record<string, unknown>): { show?: Show } => ({ show: SHOW.find((x) => x === s.show) }),
  head: () => ({ meta: [{ title: "Paused and removed — Kya & Co." }, { name: "robots", content: "noindex,nofollow" }] }),
  beforeLoad: async ({ context }) => {
    const enabled = await context.queryClient.fetchQuery(FLOCK_ENABLED_QUERY).catch(() => false);
    if (!enabled) throw redirect({ to: "/dashboard", replace: true });
  },
  component: () => <AdminOnly><AdminMembers /></AdminOnly>,
});

const P = "m-0 text-[15px] leading-[1.5]";

function AdminMembers() {
  const { t } = useTranslation();
  const navigate = useNavigate({ from: Route.fullPath });
  const { show = "removed" } = Route.useSearch();
  const { data: list, isLoading, isError } = useStandingList(true);
  const [undo, setUndo] = useState<StandingRow | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const removed = (list ?? []).filter((r) => r.state === "removed");
  const paused = (list ?? []).filter((r) => r.state === "paused");
  const rows = show === "paused" ? paused : removed;
  return (
    <KyaPage>
      <KyaHeader>
        <KyaBackRow label={t("headers.back", "Back")} onBack={() => void navigate({ to: "/flock/you" })} />
        <KyaTitle title={t("flock.standingAdmin.list", "Paused and removed")} line={t("flock.standingAdmin.listLine", "Only admins can see this.")} />
      </KyaHeader>
      <KyaBody>
        <div className="flex flex-col gap-4" style={{ color: K.ink }}>
          <FlockChips label={t("flock.standingAdmin.filterAria", "Show")} testId="standing-chips" value={show}
            onChange={(v) => { setDone(null); void navigate({ search: { show: !v || v === "removed" ? undefined : v }, replace: true }); }}
            options={[
              { value: "removed" as const, label: t("flock.standingAdmin.chipRemoved", "Removed · {{n}}", { n: removed.length }) },
              { value: "paused" as const, label: t("flock.standingAdmin.chipPaused", "Paused · {{n}}", { n: paused.length }) },
              { value: "history" as const, label: t("flock.standingAdmin.history", "History") },
            ]} />
          {done && <p role="status" className="m-0 rounded-[14px] px-4 py-3 text-[15px]" style={{ background: K.limeLight, color: K.forest }}>{done}</p>}
          {show === "history" ? <History />
            : isLoading ? <div className="grid min-h-[120px] place-items-center" role="status" aria-label="Loading"><Loader2 className="size-7 animate-spin" style={{ color: K.moss }} /></div>
            : isError ? <p role="alert" className={P} style={{ color: K.red }}>{t("flock.standingAdmin.loadError", "We couldn't load this. Go back and try again.")}</p>
            : rows.length === 0
              ? <div className="rounded-[18px] bg-white p-5 text-[15px] leading-[1.55]">{show === "paused" ? t("flock.standingAdmin.nonePaused", "Nobody is paused right now.") : t("flock.standingAdmin.noneRemoved", "Nobody is removed right now.")}</div>
              : rows.map((r) => <PersonCard key={r.user_id} r={r} onUndo={() => setUndo(r)} />)}
          {show === "removed" && !isLoading && <DeletedAccount />}
        </div>
      </KyaBody>
      {undo && (
        <StandingUndoSheet userId={undo.user_id} name={undo.name ?? t("flock.standingAdmin.someone", "This member")} state={undo.state} contentDeleted={!!undo.content_deleted_at}
          onClose={() => setUndo(null)} onDone={(note) => { setUndo(null); setDone(note); }} />
      )}
    </KyaPage>
  );
}

function StripeLink({ id }: { id: string | null | undefined }) {
  const { t } = useTranslation();
  // The live site uses live Stripe; previews use test mode.
  return id ? <a href={stripeDashboardUrl(`customers/${encodeURIComponent(id)}`, DEPLOY_ENV === "production" ? "live" : "test")} target="_blank" rel="noreferrer" className="font-[700] underline underline-offset-4" style={{ color: K.forest }}>{t("flock.standingAdmin.openStripe", "Open in Stripe")}</a> : null;
}

function PersonCard({ r, onUndo }: { r: StandingRow; onUndo: () => void }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const name = r.name ?? t("flock.standingAdmin.someone", "This member");
  const isPaused = r.state === "paused";
  const m = r.membership?.had_membership || r.membership?.refunds.length ? r.membership : null;
  const total = refundTotal(m?.refunds);
  return (
    <div data-testid="standing-row" data-state={r.state}><KyaCard className="flex flex-col gap-3 p-5">
      <div className="flex items-start justify-between gap-3">
        <KyaHeading size={20}>{name}</KyaHeading>
        <span className="shrink-0 rounded-full px-2.5 py-1 text-[13px] font-[700]" style={isPaused ? { background: K.amberBg, color: K.amberText } : { background: "#f6dcda", color: K.red }}>
          {isPaused ? t("flock.standingAdmin.pillPaused", "Paused") : t("flock.standingAdmin.pillRemoved", "Removed")}
        </span>
      </div>
      <p className={`${P} -mt-2`}>{r.acted_by_name
        ? t("flock.standingAdmin.dateBy", "{{date}}, by {{name}}", { date: standingDay(r.since, lang), name: r.acted_by_name })
        : standingDay(r.since, lang)}</p>
      {!isPaused && m && (m.status === "pending"
        ? <Unconfirmed r={r} name={name} />
        : (
          <Amber testId="standing-row-refund">
            {total && <><b>{t("flock.standingAdmin.refundByHand", "Refund to send by hand: {{amount}}.", { amount: money(total.cents, total.currency, lang) })}</b>{" "}</>}
            {t("flock.standingAdmin.canceledStripe", "Membership canceled in Stripe.")}{" "}<StripeLink id={m.customer_id} />
          </Amber>
        ))}
      {!isPaused && r.store && <Amber>{t("flock.standingAdmin.storeRow", "They pay through {{store}}, and only they can cancel it. Their message explains how.", { store: storeName(t, r.store.source) })}</Amber>}
      {!r.message_emailed && <Amber>{t("flock.standingAdmin.notEmailed", "The email to them hasn't gone yet. We'll try again. They'll see the message in the app.")}</Amber>}
      <FromTheTeam reason={r.reason} label={t("flock.standingAdmin.reasonGiven", "Reason they were given")} />
      <dl className="m-0 flex flex-col">
        {r.note && <Line label={t("flock.standingAdmin.privateNote", "Private note")} value={r.note} />}
        {isPaused && r.ends_at && <Line label={t("flock.standingAdmin.ends", "Ends")} value={`${standingDay(r.ends_at, lang)}, ${standingTime(r.ends_at, lang)}`} />}
        {!isPaused && r.content_due_at && <Line label={t("flock.standingAdmin.deletedForGood", "Posts and comments deleted for good")} value={standingDay(r.content_deleted_at ?? r.content_due_at, lang, true)} />}
      </dl>
      <KyaSecondaryButton className="w-full" onClick={onUndo}>{isPaused ? t("flock.standingAdmin.end", "End the pause") : t("flock.standingAdmin.back", "Let back in")}</KyaSecondaryButton>
    </KyaCard></div>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-t py-2.5 first:border-t-0" style={{ borderColor: K.line }}>
      <dt className="text-[14.5px]" style={{ color: K.quiet }}>{label}</dt>
      <dd className="m-0 max-w-[60%] whitespace-pre-wrap break-words text-right text-[15px] font-[700]" style={{ color: K.forest }}>{value}</dd>
    </div>
  );
}

function Unconfirmed({ r, name }: { r: StandingRow; name: string }) {
  const { t } = useTranslation();
  const retry = useServerFn(retryCancellation);
  const invalidate = useInvalidateStanding();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const go = async () => {
    setBusy(true); setError(null);
    try {
      const x = await retry({ data: { userId: r.user_id } });
      if (!x.ok) setError(standingFailure(t, x.reason));
      else if (!x.confirmed) setError(t("flock.standingAdmin.stillNot", "Stripe still hasn't confirmed it."));
      await invalidate();
    } catch { setError(standingFailure(t, "error")); } finally { setBusy(false); }
  };
  return (
    <>
      <p className="m-0 rounded-[14px] px-4 py-3 text-[14.5px] leading-[1.5]" style={{ background: "#f6dcda", color: "#7a1f1f" }} data-testid="standing-unconfirmed">
        <b>{t("flock.standingAdmin.unconfirmedLead", "Stripe hasn't confirmed the cancellation.")}</b>{" "}
        {t("flock.standingAdmin.unconfirmed", "{{name}} has no access, but could still be charged. We're trying again every 15 minutes. You can also cancel it by hand.", { name })}{" "}<StripeLink id={r.membership?.customer_id} />
      </p>
      {error && <p role="alert" className="m-0 text-[14px]" style={{ color: K.red }}>{error}</p>}
      <KyaSecondaryButton className="w-full" disabled={busy} onClick={() => void go()}>{t("flock.standingAdmin.tryNow", "Try again now")}</KyaSecondaryButton>
    </>
  );
}

/** Someone who was removed and then deleted their account: found by address,
 *  because only its coded version is kept. */
function DeletedAccount() {
  const { t, i18n } = useTranslation();
  const id = useId();
  const [email, setEmail] = useState("");
  const [found, setFound] = useState<FoundEmail | null | "none">(null);
  const [note, setNote] = useState<{ text: string; bad?: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const invalidate = useInvalidateStanding();
  const find = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || busy) return;
    setBusy(true); setNote(null); setFound(null);
    try { setFound((await findRemovedEmail(email))[0] ?? "none"); }
    catch { setNote({ text: t("flock.standingAdmin.findError", "We couldn't check that address. Try again."), bad: true }); }
    finally { setBusy(false); }
  };
  const allow = async () => {
    setBusy(true); setNote(null);
    const r = await letEmailBackIn(email).catch(() => "error" as const);
    setBusy(false);
    if (r !== "ok") { setNote({ text: standingFailure(t, r), bad: true }); return; }
    setFound(null); setEmail("");
    setNote({ text: t("flock.standingAdmin.emailBack", "That address can join the Flock again.") });
    await invalidate();
  };
  return (
    <div data-testid="standing-email"><KyaCard className="flex flex-col gap-3 p-5">
      <KyaHeading size={20}>{t("flock.standingAdmin.emailTitle", "Someone who deleted their account")}</KyaHeading>
      <p className={P}>{t("flock.standingAdmin.emailLine", "We keep only a coded version of a removed member's email address, so type it to look it up.")}</p>
      <form onSubmit={find} className="flex flex-col gap-3">
        <KyaField id={id} type="email" autoComplete="off" label={t("flock.standingAdmin.email", "Email address")} value={email} onChange={(e) => { setEmail(e.target.value); setFound(null); setNote(null); }} />
        <button type="submit" disabled={busy || !email.trim()} className="min-h-[48px] w-full rounded-full border-[1.5px] bg-white px-5 text-[15px] font-[700] disabled:opacity-50" style={{ borderColor: K.forest, color: K.forest }}>{t("flock.standingAdmin.lookUp", "Look it up")}</button>
      </form>
      <div role="status" className="flex flex-col gap-3 empty:hidden">
        {found === "none" && <p className={P}>{t("flock.standingAdmin.emailNone", "That address isn't blocked.")}</p>}
        {found && found !== "none" && (found.user_id
          ? <p className={P}>{t("flock.standingAdmin.errAccount", "This person still has an account. Let them back in from the list.")}</p>
          : (
            <>
              <p className={P}>{t("flock.standingAdmin.emailFound", "Removed on {{date}}. That address can't join the Flock.", { date: standingDay(found.removed_at, i18n.language, true) })}</p>
              <KyaPrimaryButton disabled={busy} onClick={() => void allow()}>{t("flock.standingAdmin.back", "Let back in")}</KyaPrimaryButton>
            </>
          ))}
        {note && <p className={P} style={{ color: note.bad ? K.red : K.forest }}>{note.text}</p>}
      </div>
    </KyaCard></div>
  );
}

function doorLine(t: TFunction, name: string, door: unknown): string {
  switch (door) {
    case "gift": return t("flock.standingAdmin.h.gift", "{{name}} tried to redeem a gift", { name });
    case "rescue": return t("flock.standingAdmin.h.rescue", "{{name}} tried to use a rescue code", { name });
    case "founding": return t("flock.standingAdmin.h.founding", "{{name}} tried to claim a founding spot", { name });
    case "store": return t("flock.standingAdmin.h.store", "{{name}} tried to join through an app store", { name });
    case "join": return t("flock.standingAdmin.h.join", "{{name}} tried to join the Flock", { name });
    default: return t("flock.standingAdmin.h.pay", "{{name}} tried to start a membership", { name });
  }
}

function historyTitle(t: TFunction, h: HistoryRow): string {
  const name = h.name ?? t("flock.standingAdmin.deleted", "(deleted account)");
  switch (h.action) {
    case "paused": return t("flock.standingAdmin.h.paused", "Paused {{name}} for 30 days", { name });
    case "pause_ended": return t("flock.standingAdmin.h.ended", "Ended {{name}}'s pause early", { name });
    case "removed": return t("flock.standingAdmin.h.removed", "Removed {{name}}", { name });
    case "let_back_in": return t("flock.standingAdmin.h.back", "Let {{name}} back in", { name });
    case "blocked_attempt": return doorLine(t, name, h.detail?.door);
    case "membership_canceled": return t("flock.standingAdmin.h.canceled", "{{name}}'s website membership was canceled", { name });
    case "membership_unconfirmed": return t("flock.standingAdmin.h.unconfirmed", "Stripe didn't confirm {{name}}'s cancellation", { name });
    case "late_charge": return t("flock.standingAdmin.h.late", "{{name}} was charged after being removed", { name });
    case "store_charge": return t("flock.standingAdmin.h.storeCharge", "{{name}} was charged by an app store after being removed", { name });
    case "content_deleted": return t("flock.standingAdmin.h.deleted", "{{name}}'s posts and comments were deleted for good", { name });
  }
}

function historyDetail(t: TFunction, h: HistoryRow, lang: string): string | null {
  if (h.action === "blocked_attempt") {
    return h.detail?.door === "gift" || h.detail?.door === "rescue"
      ? t("flock.standingAdmin.h.codeKept", "Stopped. The code wasn't used.") : t("flock.standingAdmin.h.stopped", "Stopped.");
  }
  if (h.action === "membership_canceled" || h.action === "late_charge") {
    const total = refundTotal(Array.isArray(h.detail?.refunds) ? h.detail.refunds : null);
    return total ? t("flock.standingAdmin.h.refund", "Refund to send: {{amount}}.", { amount: money(total.cents, total.currency, lang) }) : t("flock.standingAdmin.h.noRefund", "Nothing to refund.");
  }
  if (h.action === "membership_unconfirmed") return t("flock.standingAdmin.h.trying", "Trying again every 15 minutes.");
  return null;
}

function History() {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const { data, isLoading, isError } = useStandingHistory(true);
  const [older, setOlder] = useState<HistoryRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const seen = new Set<string>();
  const rows = [...(data ?? []), ...older].filter((r) => !seen.has(r.id) && seen.add(r.id));
  const more = async () => {
    setBusy(true); setFailed(false);
    try {
      const next = await olderHistory(rows[rows.length - 1].created_at);
      setOlder((o) => [...o, ...next]);
    } catch { setFailed(true); } finally { setBusy(false); }
  };
  return (
    <div data-testid="standing-history"><KyaCard className="flex flex-col p-5">
      <KyaHeading size={20}>{t("flock.standingAdmin.history", "History")}</KyaHeading>
      <p className={`${P} mt-1.5 pb-3`}>{t("flock.standingAdmin.historyLine", "Every pause and removal, newest first. Entries can't be edited.")}</p>
      {isError && <p role="alert" className={P} style={{ color: K.red }}>{t("flock.standingAdmin.loadError", "We couldn't load this. Go back and try again.")}</p>}
      {!isLoading && !isError && rows.length === 0 && <p className={P}>{t("flock.standingAdmin.historyEmpty", "Nothing yet.")}</p>}
      <ul className="m-0 flex list-none flex-col p-0">
        {rows.map((h) => {
          const detail = historyDetail(t, h, lang);
          return (
            <li key={h.id} className="flex flex-col gap-1 border-t py-3" style={{ borderColor: K.line }} data-action={h.action}>
              <span className="text-[15px] font-[700]" style={{ color: K.forest }}>{historyTitle(t, h)}</span>
              <span className="text-[13px]" style={{ color: K.quiet }}>{[`${standingDay(h.created_at, lang, true)}, ${standingTime(h.created_at, lang)}`, h.acted_by_name].filter(Boolean).join(" · ")}</span>
              {h.reason && <span className="whitespace-pre-wrap break-words text-[14.5px] leading-[1.5]">{t("flock.standingAdmin.h.reason", "Reason: {{reason}}", { reason: h.reason })}</span>}
              {h.note && <span className="whitespace-pre-wrap break-words text-[14.5px] leading-[1.5]">{t("flock.standingAdmin.h.note", "Private note: {{note}}", { note: h.note })}</span>}
              {detail && <span className="text-[14.5px] leading-[1.5]">{detail}</span>}
            </li>
          );
        })}
      </ul>
      {failed && <p role="alert" className={P} style={{ color: K.red }}>{t("flock.standingAdmin.loadError", "We couldn't load this. Go back and try again.")}</p>}
      {historyHasMore(rows.length) && <KyaSecondaryButton disabled={busy} className="mt-2 w-full" onClick={() => void more()}>{t("flock.standingAdmin.older", "Show older entries")}</KyaSecondaryButton>}
    </KyaCard></div>
  );
}
