import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Route as RouteIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { K, SERIF } from "@/components/kya";
import { BirdAvatar } from "@/components/BirdAvatar";
import { FlockEmpty } from "@/components/flock/FlockChips";
import { MemberSuppliedTag } from "@/components/flock/JourneyParts";
import { journeyCardLine } from "@/components/flock/JourneyBrowse";
import { useOwnBirdPhotoUrls, type FlockPhotoSrc } from "@/lib/flockData";
import { useJourneyBirds, type JourneyCard, type YourJourney } from "@/lib/journeyData";
import { daysSince, isMemberSupplied, journeyDays, skillInSentence } from "@/lib/journeys";

// Journeys in a desktop window (backlog CD6, docs/desktop-audit/mockups/
// Journeys.dc.html): the band's description and a lime "Start a journey",
// "Your journeys" two across on a white card, each open one with its own
// "Post an update", then "From the Flock" as a grid (two across, three at
// 1280px and wider) with a Following / Everyone switch over the same
// journey_feed reads the phone's chips use. The Journeys page draws these
// only once useDesktopLayout() says it's a desktop window, so phones, the
// Duo, iPads and the apps never render them.

const FOCUS = "outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2d6a4f]";
const LINK = `text-[14px] font-[600] hover:underline ${FOCUS}`;

/** Where one of your journeys stands: how it ended, Paused, or when it was
 *  last posted to. The phone's "Your journeys" rows use the same lines. */
export function yourJourneyLine(t: TFunction, j: YourJourney): string {
  const since = daysSince(j.last_posted);
  return j.status === "finished"
    ? t("flock.journeys.card.learned", "Learned it · {{count}} days", { count: journeyDays(j.started_at, j.finished_at) })
    : j.status === "happy_where_we_are" ? t("flock.journeys.card.happy", "Happy where we are")
    : j.status === "paused" ? t("flock.journeys.yours.paused", "Paused")
    : since == null ? t("flock.journeys.which.never", "Nothing posted yet")
    : since === 0 ? t("flock.journeys.which.today", "Last posted today")
    : since === 1 ? t("flock.journeys.which.yesterday", "Last posted yesterday")
    : t("flock.journeys.which.days", "Last posted {{count}} days ago", { count: since });
}

/** "Pepper is learning step up" while it's going; "Pepper · Step up" once
 *  it's finished. */
function journeyTitle(t: TFunction, bird: string, skill: string, open: boolean): string {
  return open
    ? t("flock.journeys.desk.learning", "{{bird}} is learning {{skill}}", { bird, skill: skillInSentence(skill) })
    : `${bird} · ${skill}`;
}

/** Under the band's title: the page's description (only when the community
 *  is there to describe) and "Start a journey" at the right, level with it. */
export function JourneysHeaderLine({ community }: { community: boolean }) {
  const { t } = useTranslation();
  return (
    <span className="flex items-end justify-between gap-4" data-testid="journeys-desk-line">
      <span className="min-w-0">{community ? t("flock.journeys.desk.line", "What members are teaching their birds, and how they're doing it.") : null}</span>
      <Link to="/flock/journeys/start" data-testid="journeys-desk-start"
        className={`-mt-5 inline-flex h-[42px] shrink-0 items-center rounded-full px-5 text-[14.5px] font-[600] transition-[filter] hover:brightness-95 ${FOCUS} focus-visible:outline-white`}
        style={{ background: K.lime, color: K.forest }}>
        {t("flock.add.startJourney", "Start a journey")}
      </Link>
    </span>
  );
}

function YourJourneyTile({ j, photo, position }: { j: YourJourney; photo: FlockPhotoSrc; position?: string | null }) {
  const { t } = useTranslation();
  const bird = j.bird?.name ?? "";
  const open = j.status === "active" || j.status === "paused";
  const canPost = j.status === "active" && !j.bird?.passed_at;
  return (
    <li className="flex items-center gap-3.5 rounded-[14px] p-3" style={{ background: K.mist }} data-your-journey={j.id} data-status={j.status}>
      <BirdAvatar name={bird} photo={photo} position={position} size={64} />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <Link to="/flock/journeys/$journeyId" params={{ journeyId: j.id }} className={`truncate text-[15px] font-[600] hover:underline ${FOCUS}`}>
          {journeyTitle(t, bird, j.template?.name ?? j.custom_name ?? "", open)}
        </Link>
        <span className="text-[13px]" style={{ color: K.quiet }}>{yourJourneyLine(t, j)}</span>
      </span>
      {canPost && (
        <Link to="/flock/journeys/$journeyId/post" params={{ journeyId: j.id }} search={{}} data-testid="journey-desk-post"
          className={`shrink-0 ${LINK}`} style={{ color: K.moss }}>
          {t("flock.journeys.page.post", "Post an update")}
        </Link>
      )}
    </li>
  );
}

/** Your journeys (yours and your household's, in the phone's order), two
 *  across on a white card. */
function YourJourneysCard({ journeys }: { journeys: YourJourney[] }) {
  const { t } = useTranslation();
  const { data: birds } = useJourneyBirds();
  const shown = (birds ?? []).filter((b) => journeys.some((j) => j.bird_id === b.id));
  const { data: photos } = useOwnBirdPhotoUrls(shown, 160);
  return (
    <section className="flex flex-col gap-3.5 rounded-[20px] bg-white px-5 py-[18px]" style={{ color: K.forest }} data-testid="your-journeys">
      <h2 className="m-0 text-[20px] font-[600]" style={{ fontFamily: SERIF }}>{t("flock.journeys.yours.title", "Your journeys")}</h2>
      <ul className="m-0 grid list-none grid-cols-2 gap-3.5 p-0">
        {journeys.map((j) => (
          <YourJourneyTile key={j.id} j={j} photo={photos[j.bird_id]} position={shown.find((b) => b.id === j.bird_id)?.photo_position} />
        ))}
      </ul>
    </section>
  );
}

/** One community journey: the bird on the cover with the skill, then
 *  "[Bird] is learning [skill]" and whose it is. */
function JourneyGridCard({ card, photo }: { card: JourneyCard; photo: FlockPhotoSrc }) {
  const { t } = useTranslation();
  const open = card.status === "active" || card.status === "paused";
  return (
    <Link to="/flock/journeys/$journeyId" params={{ journeyId: card.journey_id }} data-journey-card={card.journey_id}
      className={`flex flex-col overflow-hidden rounded-[18px] bg-white transition-shadow hover:shadow-[0_2px_10px_rgba(26,61,46,0.10)] ${FOCUS}`}
      style={{ color: K.forest }}>
      <span className="relative grid aspect-[4/3] place-items-center" style={{ background: "linear-gradient(180deg,#3b5d4c,#1d3328)" }}>
        <BirdAvatar name={card.bird_name} photo={photo} size={112} />
        <span className="absolute left-3 top-3 max-w-[calc(100%-24px)] truncate rounded-full px-2.5 py-1 text-[11.5px] font-[600] text-white"
          style={{ background: "rgba(26,61,46,0.82)" }} data-testid="journey-card-skill">
          {card.skill}
        </span>
        {card.status === "finished" && (
          <span className="absolute right-3 top-3 rounded-full px-2.5 py-1 text-[11.5px] font-[700]" style={{ background: K.lime, color: K.forest }}>
            {t("flock.journeys.card.learnedPill", "Learned it")}
          </span>
        )}
      </span>
      <span className="flex flex-col gap-1 px-4 pb-4 pt-3.5">
        <span className="text-[15.5px] font-[600]">{journeyTitle(t, card.bird_name, card.skill, open)}</span>
        <span className="text-[13px]" style={{ color: K.quiet }} data-testid="journey-card-line">
          {[card.owner_name, journeyCardLine(t, card)].filter(Boolean).join(" · ")}
        </span>
        {isMemberSupplied(card) && <MemberSuppliedTag className="mt-1.5" />}
      </span>
    </Link>
  );
}

export type JourneysShow = "following" | "everyone" | null;

/** Following / Everyone. Neither is lit when a phone link narrowed the list
 *  some other way (?filter=tricks or basics). */
function ShowSwitch({ value, onChange }: { value: JourneysShow; onChange: (v: "following" | "everyone") => void }) {
  const { t } = useTranslation();
  const opt = (v: "following" | "everyone", label: string) => {
    const on = value === v;
    return (
      <button type="button" aria-pressed={on} data-show={v} onClick={() => onChange(v)}
        className={`rounded-full px-3.5 py-[7px] text-[13.5px] transition-colors ${on ? "font-[600]" : "font-[500] hover:bg-[#f1f5f0]"} ${FOCUS}`}
        style={on ? { background: K.forest, color: "#fff" } : { color: K.forest }}>
        {label}
      </button>
    );
  };
  return (
    <div role="group" aria-label={t("flock.journeys.filterAria", "Filter journeys")} className="flex gap-1.5 rounded-full bg-white p-1" data-testid="journeys-show">
      {opt("following", t("flock.journeys.following", "Following"))}
      {opt("everyone", t("flock.members.everyone", "Everyone"))}
    </div>
  );
}

/** The page under the band in a desktop window. `extra` is what sits
 *  between Your journeys and the grid on every size (challenges). */
export function JourneysDesktop({ yours, community, cards, photos, loading, show, onShow, empty, extra }: {
  yours: YourJourney[];
  community: boolean;
  cards: JourneyCard[];
  /** The cards' bird photos (useCardBirdPhotos). */
  photos: Record<string, FlockPhotoSrc>;
  loading: boolean;
  show: JourneysShow;
  onShow: (v: "following" | "everyone") => void;
  empty: { title: string; line: string };
  extra: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-4" data-testid="journeys-desktop">
      {yours.length > 0 && <YourJourneysCard journeys={yours} />}
      {extra}
      {community && (
        <section className="flex flex-col gap-3.5 pt-3" data-testid="from-the-flock">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="m-0 text-[20px] font-[600]" style={{ fontFamily: SERIF, color: K.forest }}>{t("flock.journeys.fromFlock", "From the Flock")}</h2>
            <ShowSwitch value={show} onChange={onShow} />
          </div>
          {cards.length > 0 ? (
            <div className="grid grid-cols-2 gap-4 desk-wide:grid-cols-3" data-testid="journey-cards">
              {cards.map((c) => <JourneyGridCard key={c.journey_id} card={c} photo={photos[c.bird_id]} />)}
            </div>
          ) : !loading ? (
            <FlockEmpty icon={<RouteIcon className="size-6" />} title={empty.title}>{empty.line}</FlockEmpty>
          ) : null}
        </section>
      )}
    </div>
  );
}
