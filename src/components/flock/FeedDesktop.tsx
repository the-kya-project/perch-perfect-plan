import { useEffect, useId, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { K, SERIF } from "@/components/kya";
import { BirdAvatar } from "@/components/BirdAvatar";
import { FlockAvatar } from "@/components/flock/FlockPeople";
import { lastPostedLine } from "@/components/flock/JourneyParts";
import { useAvatarUrls, useMyProfile, useOwnBirdPhotoUrls, useRegions } from "@/lib/flockData";
import { shortWhen, useChapterEvents } from "@/lib/flockEvents";
import { chapterName } from "@/lib/flockNav";
import { useJourneyBirds, useYourJourneys } from "@/lib/journeyData";
import { daysSince, skillInSentence, sortYourJourneys } from "@/lib/journeys";
import type { TodaysIdea } from "@/lib/flockIdeas";
import { useAppSurface } from "@/lib/appSurface";
import { dismissGetAppCard, getAppCardDue, GET_APP_CARD_PATH, qrModulesPath } from "@/lib/getAppCard";

// The Feed in a desktop window (backlog CD4, docs/desktop-audit/mockups/
// Main.dc.html): the "Ask a question…" prompt under the Journeys row, the
// right-hand column at 1280px and wider, and the "Get the app" card (CD9). The Feed draws these only once
// useDesktopLayout() says it's a desktop window, so phones, the Duo, iPads
// and the apps never render them or fetch what they read.

const FOCUS = "outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2d6a4f]";
const LINK = `text-[14px] font-[600] hover:underline ${FOCUS}`;
/** At most this many of your journeys in the right-hand column. */
const MAX_JOURNEYS = 3;

/** Under the Journeys row: opens New post. */
export function FeedPrompt() {
  const { t } = useTranslation();
  const { data: me } = useMyProfile();
  const { data: avatars } = useAvatarUrls([me?.photo_path]);
  const name = me?.display_name ?? "";
  return (
    <Link to="/flock/post/new" data-testid="feed-prompt" data-takes-part
      className={`flex items-center gap-3 rounded-[16px] border bg-white px-3.5 py-3 text-left text-[15px] transition-colors hover:border-[#cfdccf] ${FOCUS}`}
      style={{ borderColor: K.line, color: K.quiet }}>
      <FlockAvatar name={name || "?"} url={me?.photo_path ? avatars?.get(me.photo_path) : null} size={34} />
      <span className="min-w-0 flex-1">{t("flock.posts.bodyPlaceholder", "Ask a question, share what worked, or say hello.")}</span>
    </Link>
  );
}

function SideCard({ label, children, testId }: { label: string; children: ReactNode; testId: string }) {
  return (
    <section className="flex flex-col rounded-[20px] bg-white px-5 py-[18px]" style={{ color: K.forest }} data-testid={testId}>
      <span className="text-[11px] font-[600] uppercase tracking-[0.08em]" style={{ color: K.moss }}>{label}</span>
      {children}
    </section>
  );
}

/** Today's idea (flock_todays_idea), and the way to the idea's page. */
function IdeaCard({ idea }: { idea: TodaysIdea }) {
  const { t } = useTranslation();
  return (
    <SideCard label={t("flock.idea.title", "Today's idea")} testId="feed-side-idea">
      <p className="m-0 mb-3 mt-2 text-[18px] font-[500] leading-[1.35]" style={{ fontFamily: SERIF }}>{idea.title}</p>
      <Link to="/flock/idea" className={`self-start ${LINK}`} style={{ color: K.moss }}>
        {idea.my_outcome ? t("flock.feed.seeHow", "See how everyone did") : t("flock.idea.save", "Share how it went")}
      </Link>
    </SideCard>
  );
}

/** Your chapter's next live event; nothing without a chapter or an event. */
function ChapterEventCard() {
  const { t, i18n } = useTranslation();
  const { data: me } = useMyProfile();
  const { data: regions } = useRegions();
  const slug = me?.region_slug && me.region_slug !== "other" ? me.region_slug : null;
  const region = slug ? regions?.find((r) => r.slug === slug) : undefined;
  const { data: events } = useChapterEvents("upcoming", !!slug);
  const next = (events ?? []).filter((e) => e.status === "live").sort((a, b) => a.starts_at.localeCompare(b.starts_at))[0];
  if (!region || !next) return null;
  const where = next.mode === "online" ? t("flock.events.online", "Online") : next.place_name;
  return (
    <SideCard label={t("flock.events.chapterLine", "{{name}} chapter", { name: chapterName(t, region.name) })} testId="feed-side-event">
      <Link to="/flock/events/$eventId" params={{ eventId: next.event_id }} className={`mt-2 text-[15px] font-[600] hover:underline ${FOCUS}`}>{next.title}</Link>
      <p className="m-0 mb-3 mt-0.5 text-[13.5px]" style={{ color: K.quiet }}>
        {[shortWhen(next.starts_at, next.ends_at, i18n.language), where].filter(Boolean).join(" · ")}
      </p>
      <Link to="/flock/chapter" className={`self-start ${LINK}`} style={{ color: K.moss }}>{t("flock.feed.side.seeChapter", "See the chapter")}</Link>
    </SideCard>
  );
}

/** Your open journeys (yours and your household's), each with Post an update. */
function YourJourneysCard() {
  const { t } = useTranslation();
  const { data: yours } = useYourJourneys();
  const { data: birds } = useJourneyBirds();
  const open = sortYourJourneys(yours ?? []).filter((j) => j.status === "active" && !j.bird?.passed_at).slice(0, MAX_JOURNEYS);
  const shownBirds = (birds ?? []).filter((b) => open.some((j) => j.bird_id === b.id));
  const { data: photos } = useOwnBirdPhotoUrls(shownBirds, 120);
  if (open.length === 0) return null;
  return (
    <SideCard label={t("flock.journeys.yours.title", "Your journeys")} testId="feed-side-journeys">
      <ul className="m-0 mt-2.5 flex list-none flex-col gap-3 p-0">
        {open.map((j) => {
          const bird = shownBirds.find((b) => b.id === j.bird_id);
          const birdName = j.bird?.name ?? "";
          return (
            <li key={j.id} className="flex items-start gap-3" data-journey={j.id}>
              <BirdAvatar name={birdName} photo={photos[j.bird_id]} position={bird?.photo_position} size={44} />
              <span className="flex min-w-0 flex-1 flex-col">
                <Link to="/flock/journeys/$journeyId" params={{ journeyId: j.id }} className={`text-[14.5px] font-[600] hover:underline ${FOCUS}`}>
                  {t("flock.feed.side.learning", "{{bird}} is learning {{skill}}", { bird: birdName, skill: skillInSentence(j.template?.name ?? j.custom_name ?? "") })}
                </Link>
                <span className="text-[12.5px]" style={{ color: K.quiet }}>{lastPostedLine(t, daysSince(j.last_posted))}</span>
                <Link to="/flock/journeys/$journeyId/post" params={{ journeyId: j.id }} search={{}} className={`mt-1 self-start ${LINK}`} style={{ color: K.moss }}>
                  {t("flock.journeys.page.post", "Post an update")}
                </Link>
              </span>
            </li>
          );
        })}
      </ul>
    </SideCard>
  );
}

const ON_FOREST_FOCUS = "outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#cdeab0]";

/** The "Get the app" card (CD9): desktop browsers only (never the apps, an
 *  installed web app or a phone browser), until "Not now" (lib/getAppCard.ts).
 *  The last card in the right-hand column, or `compact` at the bottom of the
 *  Feed from 1024 to 1279px. The QR code is drawn here, with the QR library
 *  loaded only once the card shows, so nothing is fetched from elsewhere. */
export function GetAppCard({ compact = false }: { compact?: boolean }) {
  const { t } = useTranslation();
  const { surface } = useAppSurface();
  // Drawn only after the page knows it's a desktop window, so storage is readable here.
  const [due, setDue] = useState(() => getAppCardDue());
  const [qr, setQr] = useState<{ size: number; path: string } | null>(null);
  const titleId = useId();
  const shown = surface === "desktop" && due;
  const href = typeof window === "undefined" ? GET_APP_CARD_PATH : `${window.location.origin}${GET_APP_CARD_PATH}`;
  useEffect(() => {
    if (!shown) return;
    let cancelled = false;
    void import("qrcode-generator").then(({ default: qrcode }) => {
      try {
        const code = qrcode(0, "M");
        code.addData(href);
        code.make();
        const size = code.getModuleCount();
        if (!cancelled) setQr({ size, path: qrModulesPath(size, (r, c) => code.isDark(r, c)) });
      } catch { /* the card still works as a link */ }
    }).catch(() => { /* a chunk that won't load leaves the white square */ });
    return () => { cancelled = true; };
  }, [shown, href]);
  if (!shown) return null;
  const box = compact ? 64 : 76;
  return (
    <section className={`flex items-center rounded-[20px] ${compact ? "gap-3 px-4 py-3.5" : "gap-3.5 px-5 py-[18px]"}`}
      style={{ background: K.forest, color: "#ffffff" }} data-testid="get-app-card" data-compact={compact ? "true" : undefined}>
      <a href={href} target="_blank" rel="noopener" aria-labelledby={titleId} data-testid="get-app-qr"
        className={`flex flex-none items-center justify-center rounded-[10px] bg-white p-1.5 ${ON_FOREST_FOCUS}`}
        style={{ width: box, height: box }}>
        {qr && (
          <svg viewBox={`0 0 ${qr.size} ${qr.size}`} className="size-full" shapeRendering="crispEdges" aria-hidden="true">
            <path d={qr.path} fill={K.forest} />
          </svg>
        )}
      </a>
      <div className="flex min-w-0 flex-col gap-1">
        <span id={titleId} className={`${compact ? "text-[14.5px]" : "text-[15px]"} font-[600] leading-[1.3]`}>
          {t("flock.feed.getApp.title", "Get the Kya & Co. app for daily care")}
        </span>
        <span className="text-[13px] leading-[1.4]" style={{ color: K.paleGreen }}>
          {t("flock.feed.getApp.body", "Weigh-ins, health checks, and reminders work best on your phone.")}
        </span>
        <button type="button" data-testid="get-app-not-now"
          onClick={() => { dismissGetAppCard(); setDue(false); }}
          className={`mt-1 cursor-pointer self-start border-0 bg-transparent p-0 text-[13px] font-[600] hover:underline ${ON_FOREST_FOCUS}`}
          style={{ color: K.lime }}>
          {t("flock.feed.getApp.notNow", "Not now")}
        </button>
      </div>
    </section>
  );
}

/** The right-hand column (1280px and wider): Today's idea, your chapter's
 *  next event and your journeys, each left out when there's nothing real to
 *  show, then the "Get the app" card. */
export function FeedSideColumn({ idea }: { idea: TodaysIdea | null | undefined }) {
  return (
    <>
      {idea && <IdeaCard idea={idea} />}
      <ChapterEventCard />
      <YourJourneysCard />
      <GetAppCard />
    </>
  );
}
