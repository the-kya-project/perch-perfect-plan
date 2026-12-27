// Pausing and removing a member, for admins (backlog 2.14, mockups 1 to 6 in
// docs/flock/mockups/removing-members/): the card on a member's profile, the
// two forms with their confirm step, and ending a pause or letting someone
// back in. The database refuses anyone but an admin, yourself and other
// admins, whatever this shows.
import { useId, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { K, KyaCard, KyaHeading, KyaPrimaryButton, KyaSheet } from "@/components/kya";
import { FlockSubPage } from "@/components/flock/FlockSubPage";
import { TextBox } from "@/components/flock/LibraryAdminParts";
import { AMBER_INK, FromTheTeam } from "@/components/flock/StandingParts";
import {
  CONTENT_DAYS, daysFrom, PAUSE_DAYS, refundTotal, standingDay, standingTime, useInvalidateStanding, useStandingPerson,
  type StandingPerson, type StoreSource,
} from "@/lib/flockStanding";
import { endPause, letMemberBackIn, pauseMember, previewRemovalRefund, removeMember, type StandingFailure } from "@/lib/flockStanding.functions";
import { money, type RemovalRefund } from "@/lib/removalRefund";

const P = "m-0 text-[15px] leading-[1.5]";

export function standingFailure(t: TFunction, reason: StandingFailure): string {
  switch (reason) {
    case "not_allowed": return t("flock.standingAdmin.errAdmins", "Only admins can do this.");
    case "self": return t("flock.standingAdmin.errSelf", "You can't pause or remove yourself.");
    case "admin": return t("flock.standingAdmin.errAdmin", "They're an admin, so they can't be paused or removed.");
    case "reason": return t("flock.standingAdmin.errReason", "Write a reason first. They'll read it.");
    case "already": return t("flock.standingAdmin.errAlready", "Someone else has just changed this. Go back and look again.");
    case "account_exists": return t("flock.standingAdmin.errAccount", "This person still has an account. Let them back in from the list.");
    default: return t("flock.review.error", "That didn't save. Try again.");
  }
}

export function storeName(t: TFunction, s: StoreSource): string {
  return s === "apple" ? t("flock.standingAdmin.apple", "the App Store") : t("flock.standingAdmin.google", "Google Play");
}

type Step = "pause" | "remove";

/** On a member's profile, for admins. Nothing on your own or another admin's. */
export function StandingAdminCard({ userId, onStart }: { userId: string; onStart: (s: Step) => void }) {
  const { t, i18n } = useTranslation();
  const { data: p } = useStandingPerson(userId, true);
  if (!p?.can_act) return null;
  const name = p.name ?? t("flock.standingAdmin.someone", "This member");
  const paused = p.standing?.state === "paused";
  const pill = "min-h-[48px] flex-1 rounded-full border-[1.5px] bg-white px-4 text-[15px] font-[700]";
  return (
    <div data-testid="standing-admin"><KyaCard className="flex flex-col items-start gap-2 p-5">
      <span className="rounded-full px-2.5 py-1 text-[12px] font-[700]" style={{ background: K.mist, color: K.quiet }}>{t("flock.standingAdmin.adminsOnly", "Admins only")}</span>
      <KyaHeading size={20}>{paused
        ? t("flock.standingAdmin.pausedTitle", "Paused until {{date}}", { date: standingDay(p.standing!.ends_at!, i18n.language) })
        : t("flock.standingAdmin.title", "Pause or remove")}</KyaHeading>
      <p className={P} style={{ color: K.ink }}>{paused
        ? t("flock.standingAdmin.pausedLine", "{{name}} can read the Flock but can't take part. See the reason, or end the pause, under Paused and removed.", { name })
        : t("flock.standingAdmin.line", "A pause lasts 30 days: {{name}} can read the Flock but can't take part. Removing ends their access until an admin lets them back in.", { name })}</p>
      <div className="mt-1 flex w-full gap-2.5">
        {paused
          ? <Link to="/admin/members" search={{ show: "paused" }} className={`${pill} grid place-items-center text-center`} style={{ borderColor: K.forest, color: K.forest }}>{t("flock.standingAdmin.list", "Paused and removed")}</Link>
          : <button type="button" onClick={() => onStart("pause")} data-testid="standing-pause" className={pill} style={{ borderColor: K.forest, color: K.forest }}>{t("flock.standingAdmin.pause", "Pause")}</button>}
        <button type="button" onClick={() => onStart("remove")} data-testid="standing-remove" className={pill} style={{ borderColor: K.red, color: K.red }}>{t("flock.standingAdmin.remove", "Remove")}</button>
      </div>
    </KyaCard></div>
  );
}

function Row({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-t py-2 first:border-t-0" style={{ borderColor: K.line }}>
      <span className="text-[14px]" style={{ color: K.quiet }}>{label}</span>
      <span className="text-right text-[15px] font-[700]" style={{ color: K.forest }}>{value}</span>
    </div>
  );
}

export function Amber({ children, testId }: { children: ReactNode; testId?: string }) {
  return <p className="m-0 rounded-[14px] px-4 py-3 text-[14.5px] leading-[1.5]" style={{ background: K.amberBg, color: AMBER_INK }} data-testid={testId}>{children}</p>;
}

function RedButton({ children, disabled, onClick }: { children: ReactNode; disabled?: boolean; onClick: () => void }) {
  return <button type="button" disabled={disabled} onClick={onClick} className="min-h-[52px] w-full rounded-full text-[16px] font-[700] text-white disabled:opacity-60" style={{ background: K.red }}>{children}</button>;
}

/** The form, then "What they'll read" to confirm. */
export function StandingForm({ step, userId, onClose, onDone }: { step: Step; userId: string; onClose: () => void; onDone: () => void }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const ids = useId();
  const { data: p, isError } = useStandingPerson(userId, true);
  const invalidate = useInvalidateStanding();
  const pause = useServerFn(pauseMember);
  const remove = useServerFn(removeMember);
  const preview = useServerFn(previewRemovalRefund);
  const removing = step === "remove";
  const refund = useQuery({
    queryKey: ["flock", "standing-admin", "refund", userId],
    enabled: removing && !!p?.web,
    staleTime: 0,
    queryFn: () => preview({ data: { userId } }),
  });
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [now] = useState(() => new Date());

  if (!p) {
    return (
      <FlockSubPage title={removing ? t("flock.standingAdmin.remove", "Remove") : t("flock.standingAdmin.pause", "Pause")} fallback="/flock" onBack={onClose} dialog>
        {isError && <p role="alert" className={P} style={{ color: K.red }}>{t("flock.standingAdmin.loadError", "We couldn't load this. Go back and try again.")}</p>}
      </FlockSubPage>
    );
  }
  const name = p.name ?? t("flock.standingAdmin.someone", "This member");
  const end = daysFrom(now, PAUSE_DAYS);
  const pauseEnd = { date: standingDay(end, lang), time: standingTime(end, lang) };
  const deleted = standingDay(daysFrom(now, CONTENT_DAYS), lang, true);

  const review = () => {
    if (!reason.trim()) { setError(standingFailure(t, "reason")); return; }
    setError(null); setConfirming(true);
  };
  const confirm = async () => {
    setBusy(true); setError(null);
    try {
      const data = { userId, reason: reason.trim(), note: note.trim() || undefined };
      const r = await (removing ? remove({ data }) : pause({ data }));
      if (!r.ok) { setError(standingFailure(t, r.reason)); setConfirming(false); return; }
      await invalidate();
      onDone();
    } catch {
      setError(standingFailure(t, "error")); setConfirming(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <FlockSubPage dialog fallback="/flock" onBack={onClose}
      title={removing ? t("flock.standingAdmin.removeTitle", "Remove {{name}}", { name }) : t("flock.standingAdmin.pauseTitle", "Pause {{name}}", { name })}
      line={removing ? t("flock.standingAdmin.removeLine", "Their access ends until an admin lets them back in.") : t("flock.standingAdmin.pauseLine", "For 30 days, starting now.")}>
      <div className="flex flex-col gap-4" style={{ color: K.ink }} data-testid={`standing-form-${step}`}>
        <KyaCard className="flex flex-col gap-4 p-5">
          <TextBox id={`${ids}-reason`} label={t("flock.standingAdmin.reason", "Reason")} value={reason} max={2000} rows={4} onChange={(v) => { setReason(v); setError(null); }} testId="standing-reason-box"
            hint={t("flock.standingAdmin.reasonHint", "{{name}} sees this exactly as you write it. Leave out who flagged them.", { name })} />
          <TextBox id={`${ids}-note`} label={t("flock.standingAdmin.note", "Private note (optional)")} value={note} max={2000} rows={2} onChange={setNote} testId="standing-note-box"
            hint={t("flock.standingAdmin.noteHint", "Only admins can read this.")} />
        </KyaCard>
        <KyaCard className="flex flex-col gap-2.5 p-5">
          <KyaHeading size={20}>{t("flock.standingAdmin.happens", "What happens")}</KyaHeading>
          {removing ? (
            <ul className="m-0 flex list-disc flex-col gap-2 pl-5 text-[15px] leading-[1.5]">
              <li>{t("flock.standingAdmin.r1", "They lose the Flock right away and can't rejoin until an admin lets them back in.")}</li>
              <li>{t("flock.standingAdmin.r2", "Their posts and comments are hidden now and deleted for good on {{date}}.", { date: deleted })}</li>
              {p.shared_journeys > 0 && <li>{t("flock.standingAdmin.r3", "Journeys they shared become \"Just me\" now and stay with the bird. Other members' comments and reactions are hidden.")}</li>}
              <li>{t("flock.standingAdmin.r4", "Their care app, birds, records and sits don't change.")}</li>
            </ul>
          ) : (
            <p className={P}>
              {t("flock.standingAdmin.pauseHappens", "They're told in the app and by email. The pause ends by itself on {{date}} at {{time}} Eastern, and you can end it sooner.", pauseEnd)}
              {(p.web || p.store) && <>{" "}{t("flock.standingAdmin.pauseBilling", "Their membership keeps billing as normal.")}</>}
            </p>
          )}
        </KyaCard>
        {removing && <Money p={p} loading={refund.isLoading} refunds={refund.data?.ok ? refund.data.refunds : null} />}
        {p.events.map((e) => (
          <Amber key={e.id} testId="standing-event">
            <b>{t("flock.standingAdmin.hosting", "They're hosting an event.")}</b>{" "}
            {removing
              ? t("flock.standingAdmin.hostingRemove", "{{title}}, {{date}}, will be canceled, and everyone going ({{going}}) will be told. To keep it, change the host first.", { title: e.title, date: standingDay(e.starts_at, lang), going: e.going })
              : t("flock.standingAdmin.hostingPause", "{{title}}, {{date}}, stays on. Change the host or cancel it from the event if you'd rather.", { title: e.title, date: standingDay(e.starts_at, lang) })}{" "}
            <Link to="/flock/events/$eventId" params={{ eventId: e.id }} className="font-[700] underline underline-offset-4" style={{ color: K.forest }}>{t("flock.standingAdmin.openEvent", "Open the event")}</Link>
          </Amber>
        ))}
        {error && <p role="alert" className="m-0 text-[15px]" style={{ color: K.red }}>{error}</p>}
        <div data-testid="standing-review">
          {removing
            ? <RedButton onClick={review}>{t("flock.standingAdmin.reviewRemove", "Review the removal")}</RedButton>
            : <KyaPrimaryButton onClick={review}>{t("flock.standingAdmin.reviewPause", "Review the pause")}</KyaPrimaryButton>}
        </div>
      </div>
      {confirming && (
        <KyaSheet onClose={() => { if (!busy) setConfirming(false); }} closeLabel={t("flock.region.close", "Close")}
          title={<KyaHeading size={23}>{removing ? t("flock.standingAdmin.removeConfirm", "Remove {{name}} from the Flock?", { name }) : t("flock.standingAdmin.pauseConfirm", "Pause {{name}} for 30 days?", { name })}</KyaHeading>}>
          <div className="flex flex-col gap-3.5" style={{ color: K.ink }} data-testid="standing-confirm">
            <FromTheTeam reason={reason.trim()} label={t("flock.standingAdmin.willRead", "What {{name}} will read", { name })} />
            <p className={P}>
              {removing
                ? p.web ? t("flock.standingAdmin.removeConfirmWeb", "Their access ends and their website membership is canceled as soon as you confirm.") : t("flock.standingAdmin.removeConfirmLine", "Their access ends as soon as you confirm.")
                : t("flock.standingAdmin.pauseConfirmLine", "They can read the Flock but can't post or take part until {{date}} at {{time}} Eastern.", pauseEnd)}{" "}
              {t("flock.standingAdmin.notTold", "Other members aren't told.")}
              {removing && p.events.map((e) => <span key={e.id}>{" "}{t("flock.standingAdmin.eventTold", "Everyone going to {{title}} ({{going}}) will hear that it's canceled.", { title: e.title, going: e.going })}</span>)}
            </p>
            <div data-testid="standing-confirm-button">
              {removing
                ? <RedButton disabled={busy} onClick={() => void confirm()}>{t("flock.standingAdmin.removeGo", "Remove from the Flock")}</RedButton>
                : <KyaPrimaryButton disabled={busy} onClick={() => void confirm()}>{t("flock.standingAdmin.pauseGo", "Pause for 30 days")}</KyaPrimaryButton>}
            </div>
            <button type="button" disabled={busy} onClick={() => setConfirming(false)} className="min-h-[52px] rounded-full border text-[16px] font-[700]" style={{ borderColor: "#c9d3c8", color: K.forest }}>
              {t("flock.standingAdmin.goBack", "Go back")}
            </button>
          </div>
        </KyaSheet>
      )}
    </FlockSubPage>
  );
}

/** "Their membership" on the remove form. */
function Money({ p, refunds, loading }: { p: StandingPerson; refunds: RemovalRefund[] | null; loading: boolean }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  if (!p.web && !p.store && !p.gift_until && !p.is_founder) return null;
  const total = refundTotal(refunds);
  const last = refunds?.length ? refunds[refunds.length - 1] : null;
  const when = !last || last.days_since === 0 ? t("flock.standingAdmin.today", "today")
    : last.days_since === 1 ? t("flock.standingAdmin.yesterday", "yesterday")
    : t("flock.standingAdmin.daysAgo", "{{days}} days ago", { days: last.days_since });
  const cancels = t("flock.standingAdmin.cancels", "Removing them cancels it now. You send the refund yourself in Stripe; we'll email you the amount.");
  return (
    <div data-testid="standing-money"><KyaCard className="flex flex-col gap-2.5 p-5">
      <KyaHeading size={20}>{t("flock.standingAdmin.money", "Their membership")}</KyaHeading>
      {p.web && (
        <>
          <div>
            <Row label={t("flock.standingAdmin.through", "Paid through")} value={t("flock.standingAdmin.website", "Our website")} />
            {last && <Row label={t("flock.standingAdmin.lastPayment", "Last payment")} value={t("flock.standingAdmin.amountOn", "{{amount}} on {{date}}", { amount: money(last.paid_cents, last.currency, lang), date: standingDay(last.paid_at, lang) })} />}
            {last && last.refunded_cents > 0 && <Row label={t("flock.standingAdmin.alreadyRefunded", "Already refunded")} value={money(last.refunded_cents, last.currency, lang)} />}
            {total && <Row label={t("flock.standingAdmin.refund", "Refund to send")} value={<span data-testid="standing-refund">{money(total.cents, total.currency, lang)}</span>} />}
          </div>
          {loading ? <p className={P}>{t("flock.standingAdmin.asking", "Asking Stripe for the amount…")}</p>
            : refunds === null ? <Amber>{t("flock.standingAdmin.noAmount", "We couldn't reach Stripe for the amount. You can still remove them: we'll keep trying to cancel it, and email you the amount.")}</Amber>
            : last ? (
              <p className={P} style={{ color: K.ink }}>
                {last.why === "part"
                  ? t("flock.standingAdmin.unused", "That's the unused part: {{left}} of {{total}} days.", { left: last.days_left, total: last.days_total })
                  : last.first_payment
                    ? t("flock.standingAdmin.wholeFirst", "They paid {{when}}. That's within 14 days of a first payment, so it's the whole payment.", { when })
                    : t("flock.standingAdmin.wholeRenewal", "It renewed {{when}}. That's within 14 days of a yearly renewal, so it's the whole payment.", { when })}{" "}
                {cancels}
              </p>
            ) : <p className={P}>{t("flock.standingAdmin.nothingOwed", "There's nothing to refund. Removing them cancels it now.")}</p>}
        </>
      )}
      {p.store && (
        <>
          <Row label={t("flock.standingAdmin.through", "Paid through")} value={storeName(t, p.store.source)} />
          <Amber>{t("flock.standingAdmin.storeLine", "Only they can cancel it, and the refund comes from the store. Their message explains how, and we'll email you.")}</Amber>
        </>
      )}
      {p.gift_until && <Amber>{t("flock.standingAdmin.giftLine", "Their gift runs until {{date}}. Nothing is refunded by itself. We'll email you the time left, and you decide.", { date: standingDay(p.gift_until, lang, true) })}</Amber>}
      {p.is_founder && <p className={P}>{t("flock.standingAdmin.founderLine", "They're a founding member. Their spot and price are held for 180 days, then the price goes.")}</p>}
    </KyaCard></div>
  );
}

/** Ending a pause, or letting someone back in. */
export function StandingUndoSheet({ userId, name, state, contentDeleted, onClose, onDone }: {
  userId: string; name: string; state: "paused" | "removed"; contentDeleted: boolean; onClose: () => void; onDone: (note: string) => void;
}) {
  const { t } = useTranslation();
  const id = useId();
  const invalidate = useInvalidateStanding();
  const end = useServerFn(endPause);
  const letIn = useServerFn(letMemberBackIn);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const paused = state === "paused";
  const go = async () => {
    setBusy(true); setError(null);
    try {
      const r = await (paused ? end : letIn)({ data: { userId, note: note.trim() || undefined } });
      if (!r.ok) { setError(standingFailure(t, r.reason)); return; }
      await invalidate();
      onDone([
        paused ? t("flock.standingAdmin.endedDone", "{{name}}'s pause has ended.", { name }) : t("flock.standingAdmin.backDone", "{{name}} can join the Flock again.", { name }),
        r.emailed === false ? t("flock.standingAdmin.notEmailedUndo", "We couldn't email them, so you may want to tell them yourself.") : "",
      ].filter(Boolean).join(" "));
    } catch { setError(standingFailure(t, "error")); } finally { setBusy(false); }
  };
  return (
    <KyaSheet onClose={() => { if (!busy) onClose(); }} closeLabel={t("flock.region.close", "Close")}
      title={<KyaHeading size={23}>{paused ? t("flock.standingAdmin.endTitle", "End {{name}}'s pause now?", { name }) : t("flock.standingAdmin.backTitle", "Let {{name}} back in?", { name })}</KyaHeading>}>
      <div className="flex flex-col gap-3.5" style={{ color: K.ink }} data-testid="standing-undo">
        <p className={P}>{paused
          ? t("flock.standingAdmin.endLine", "They can post and take part again right away. We'll tell them by email.")
          : contentDeleted
            ? t("flock.standingAdmin.backLineGone", "They can join again, with a new membership. Their old posts and comments have been deleted. We'll tell them by email.")
            : t("flock.standingAdmin.backLine", "They can join again, with a new membership. Their posts and comments come back, and they choose which journeys to share again. We'll tell them by email.")}</p>
        <TextBox id={id} label={t("flock.standingAdmin.note", "Private note (optional)")} value={note} max={2000} rows={2} onChange={setNote} testId="standing-undo-note" hint={t("flock.standingAdmin.noteHint", "Only admins can read this.")} />
        {error && <p role="alert" className="m-0 text-[14px]" style={{ color: K.red }}>{error}</p>}
        <KyaPrimaryButton disabled={busy} onClick={() => void go()}>{paused ? t("flock.standingAdmin.end", "End the pause") : t("flock.standingAdmin.back", "Let back in")}</KyaPrimaryButton>
        <button type="button" disabled={busy} onClick={onClose} className="min-h-[52px] rounded-full border text-[16px] font-[700]" style={{ borderColor: "#c9d3c8", color: K.forest }}>{t("flock.standingAdmin.goBack", "Go back")}</button>
      </div>
    </KyaSheet>
  );
}
