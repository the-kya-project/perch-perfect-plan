// A paused Flock member's screens (backlog 2.14, mockups 7 and 8 in
// docs/flock/mockups/removing-members/): the banner on the Feed, and the
// message that also opens on tapping Comment, React, Add or anything else that
// takes part. Reading, flagging, blocking, deleting and "Just me" journeys
// carry on as usual.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { K, KyaHeading, KyaPrimaryButton, KyaSheet } from "@/components/kya";
import { FLOCK_CONTACT_EMAIL } from "@/lib/flockGuidelines";
import { FLOCK_REFUSED_EVENT } from "@/lib/flockRefusal";
import { FLOCK_STANDING_QUERY, pausedNow, standingDay, standingTime, type Paused } from "@/lib/flockStanding";

/** Sentences on the amber panels: darker than K.amberText, which is for tags. */
export const AMBER_INK = "#5c3a06";

type PauseApi = {
  paused: Paused | null;
  /** Opens the pause message and answers true when this person is paused. */
  guard: () => boolean;
};
const PauseContext = createContext<PauseApi>({ paused: null, guard: () => false });
export const usePause = () => useContext(PauseContext);

/** Around the member Flock. While paused, a tap on anything marked
 *  `data-takes-part` opens the message instead of doing what it does; a tap
 *  that wasn't marked is refused by the database, which opens it too. */
export function PauseProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const { data } = useQuery(FLOCK_STANDING_QUERY);
  const [, setTick] = useState(0);
  const paused = pausedNow(data);
  const [open, setOpen] = useState(false);
  // Ends by itself, on an open page too.
  const endsAt = paused?.ends_at;
  useEffect(() => {
    if (!endsAt) return;
    const ms = new Date(endsAt).getTime() - Date.now();
    if (ms > 2 ** 31 - 1) return;
    const id = setTimeout(() => { setOpen(false); setTick((n) => n + 1); }, ms + 500);
    return () => clearTimeout(id);
  }, [endsAt]);
  // Paused or removed while this page was open.
  useEffect(() => {
    const on = (e: Event) => {
      void qc.invalidateQueries({ queryKey: FLOCK_STANDING_QUERY.queryKey });
      if ((e as CustomEvent).detail === "paused") setOpen(true);
    };
    window.addEventListener(FLOCK_REFUSED_EVENT, on);
    return () => window.removeEventListener(FLOCK_REFUSED_EVENT, on);
  }, [qc]);
  const guard = useCallback(() => { if (paused) setOpen(true); return !!paused; }, [paused]);
  const api = useMemo(() => ({ paused, guard }), [paused, guard]);
  return (
    <PauseContext.Provider value={api}>
      <div className="contents" onClickCapture={paused ? (e) => {
        if (!(e.target instanceof Element) || !e.target.closest("[data-takes-part]")) return;
        e.preventDefault();
        e.stopPropagation();
        setOpen(true);
      } : undefined}>
        {children}
      </div>
      {open && paused && <PausedSheet paused={paused} onClose={() => setOpen(false)} />}
    </PauseContext.Provider>
  );
}

/** Text with some of it bold, and the contact address as a link. */
export function Rich({ text, bold = [] }: { text: string; bold?: string[] }) {
  const marks = [...bold.filter(Boolean), FLOCK_CONTACT_EMAIL];
  const re = new RegExp(`(${marks.map((m) => m.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`);
  return <>{text.split(re).map((part, i) => part === FLOCK_CONTACT_EMAIL
    ? <a key={i} href={`mailto:${FLOCK_CONTACT_EMAIL}`} className="break-words font-[700]" style={{ color: K.forest }}>{part}</a>
    : marks.includes(part) ? <b key={i}>{part}</b> : part)}</>;
}

/** The reason, word for word as the admin wrote it. */
export function FromTheTeam({ reason, label }: { reason: string; label?: string }) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-1 rounded-[14px] px-4 py-3" style={{ background: K.mist }} data-testid="standing-reason">
      <span className="text-[13px] font-[700]" style={{ color: K.quiet }}>{label ?? t("flock.standing.fromTeam", "From the Kya team")}</span>
      <p className="m-0 whitespace-pre-wrap break-words text-[15px] leading-[1.5]" style={{ color: K.forest }}>{reason}</p>
    </div>
  );
}

function usePausedTitle(paused: Paused): string {
  const { t, i18n } = useTranslation();
  return t("flock.standing.paused.title", "You're paused until {{date}}", { date: standingDay(paused.ends_at, i18n.language) });
}

function PausedSheet({ paused, onClose }: { paused: Paused; onClose: () => void }) {
  const { t, i18n } = useTranslation();
  const p = "m-0 text-[15px] leading-[1.5]";
  return (
    <KyaSheet onClose={onClose} closeLabel={t("flock.region.close", "Close")} title={<KyaHeading size={23}>{usePausedTitle(paused)}</KyaHeading>}>
      <div className="flex flex-col gap-3.5" style={{ color: K.ink }} data-testid="paused-sheet">
        <FromTheTeam reason={paused.reason} />
        <p className={p}>{t("flock.standing.paused.sheet", "You can still read the Flock, flag a post, and keep your \"Just me\" journeys going. The pause ends by itself on {{date}} at {{time}} Eastern. Your membership and its billing stay the same.",
          { date: standingDay(paused.ends_at, i18n.language), time: standingTime(paused.ends_at, i18n.language) })}</p>
        <p className={p}><Rich text={t("flock.standing.appeal", "Think we got this wrong? Write to {{email}} and we'll take another look.", { email: FLOCK_CONTACT_EMAIL })} /></p>
        <KyaPrimaryButton onClick={onClose}>{t("flock.standing.paused.back", "Back to reading")}</KyaPrimaryButton>
      </div>
    </KyaSheet>
  );
}

/** At the top of the Feed. Nothing for anyone who isn't paused. */
export function PausedBanner() {
  const { paused } = usePause();
  return paused ? <PausedCard paused={paused} /> : null;
}
function PausedCard({ paused }: { paused: Paused }) {
  const { t } = useTranslation();
  const { guard } = usePause();
  return (
    <section className="flex flex-col items-start gap-1 rounded-[20px] px-5 py-4" style={{ background: K.amberBg }} data-testid="paused-banner">
      <KyaHeading size={20}><span style={{ color: K.forest }}>{usePausedTitle(paused)}</span></KyaHeading>
      <p className="m-0 text-[15px] leading-[1.5]" style={{ color: AMBER_INK }}>
        {t("flock.standing.paused.banner", "You can still read the Flock. Posting, commenting, reacting, RSVPs and voting are off until then. Your birds and care app haven't changed.")}
      </p>
      <button type="button" onClick={guard} data-testid="paused-why" className="min-h-[44px] text-[15px] font-[700] underline underline-offset-4" style={{ color: K.forest }}>
        {t("flock.standing.paused.why", "Read why")}
      </button>
    </section>
  );
}

/** In place of the comment box. */
export function PausedBar() {
  const { t } = useTranslation();
  const { paused, guard } = usePause();
  if (!paused) return null;
  return (
    <div className="fixed inset-x-0 bottom-0 z-20 flex items-center justify-center gap-3 px-4 pb-[max(10px,env(safe-area-inset-bottom))] pt-2 text-[14px]" style={{ background: K.amberBg, color: AMBER_INK }} data-testid="paused-bar">
      <PausedBarTitle paused={paused} />
      <button type="button" onClick={guard} className="min-h-[44px] font-[700] underline underline-offset-4" style={{ color: K.forest }}>{t("flock.standing.paused.why", "Read why")}</button>
    </div>
  );
}
function PausedBarTitle({ paused }: { paused: Paused }) {
  return <span>{usePausedTitle(paused)}</span>;
}
