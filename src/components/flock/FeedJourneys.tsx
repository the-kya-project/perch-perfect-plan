import { useState, type ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { K, KyaHeading } from "@/components/kya";
import { WhichJourneySheet } from "@/components/flock/JourneyParts";
import { useCardBirdPhotos } from "@/components/flock/JourneyBrowse";
import { useOwnBirdPhotoUrls, type FlockPhotoSrc } from "@/lib/flockData";
import { useJourneyBirds, useStoryRow, useYourJourneys, type StoryRowItem } from "@/lib/journeyData";
import { daysSince, journeyDay, sortYourJourneys } from "@/lib/journeys";
import { BirdAvatar } from "@/components/BirdAvatar";

const OUTER = 68;
const RING = 3;
const GAP = 3;
const INNER = OUTER - 2 * (RING + GAP);
// The plain ring once everything's been seen (Final-01-Feed).
const SEEN_RING = "#d6ddd4";

function Circle({ label, ring, children, badge, onClick, testId, ariaLabel, data }: {
  label: string; ring: string; children: ReactNode; badge?: boolean; onClick: () => void; testId?: string; ariaLabel?: string;
  data?: Record<string, string>;
}) {
  return (
    <button type="button" onClick={onClick} data-testid={testId} aria-label={ariaLabel} {...data}
      className="flex w-[74px] shrink-0 flex-col items-center gap-1.5 text-center text-[12px] font-[600]" style={{ color: K.forest }}>
      <span className="relative grid place-items-center rounded-full" style={{ width: OUTER, height: OUTER, border: `${RING}px solid ${ring}` }}>
        {children}
        {badge && (
          <span className="absolute grid place-items-center rounded-full text-[15px] font-[800] leading-none" aria-hidden="true"
            style={{ right: -2 - RING, bottom: -2 - RING, width: 24, height: 24, background: K.gold, border: `3px solid ${K.mist}`, color: K.forest }}>+</span>
        )}
      </span>
      <span className="w-full truncate" data-testid="circle-label">{label}</span>
    </button>
  );
}

function StoryCircle({ item, photo, onOpen }: { item: StoryRowItem; photo: FlockPhotoSrc; onOpen: () => void }) {
  const { t } = useTranslation();
  return (
    <Circle label={item.bird_name} ring={item.unseen ? K.moss : SEEN_RING} onClick={onOpen}
      ariaLabel={item.unseen
        ? t("flock.feed.journeys.circleNew", "{{name}}'s {{skill}}, new clip", { name: item.bird_name, skill: item.skill })
        : t("flock.feed.journeys.circle", "{{name}}'s {{skill}}", { name: item.bird_name, skill: item.skill })}
      data={{ "data-story": item.journey_id, "data-source": item.source, "data-unseen": item.unseen ? "true" : "false" }}>
      <BirdAvatar name={item.bird_name} photo={photo} size={INNER} />
    </Circle>
  );
}

/** The Feed's Journeys row (CR4, spec §4.1): "Your journey" with a gold plus,
 *  then journeys you follow, then community journeys to fill the row. A
 *  moss ring means a clip you haven't seen; tapping opens the story viewer.
 *  In a desktop window it sits on a white card (CD4, mockup Main.dc.html). */
export function FeedJourneysRow() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data: row } = useStoryRow();
  const photos = useCardBirdPhotos(row);
  const { data: yours } = useYourJourneys();
  const open = sortYourJourneys(yours ?? []).filter((j) => j.status === "active" && !j.bird?.passed_at);
  const { data: birds } = useJourneyBirds();
  // Your journey shows the bird of your newest open journey, else your first bird.
  const yourBird = (birds ?? []).find((b) => b.id === open[0]?.bird_id) ?? (birds ?? [])[0];
  const { data: yourPhotos } = useOwnBirdPhotoUrls(yourBird ? [yourBird] : [], 160);
  const [picking, setPicking] = useState(false);

  const openYours = () => {
    if (open.length === 0) void navigate({ to: "/flock/journeys/start" });
    else setPicking(true);
  };
  return (
    <section className="flex flex-col gap-2.5 desk:rounded-[20px] desk:bg-white desk:px-5 desk:pb-4 desk:pt-[18px]" data-testid="feed-journeys">
      <div className="flex items-baseline justify-between px-1">
        <KyaHeading size={20} as="h2">{t("flock.feed.journeys.title", "Journeys")}</KyaHeading>
        <Link to="/flock/journeys" className="text-[14px] font-[600]" style={{ color: K.moss }} data-testid="feed-journeys-all">
          {t("flock.feed.journeys.seeAll", "See all")}
        </Link>
      </div>
      <div className="-mx-4 flex gap-2.5 overflow-x-auto px-3 pb-1 desk:mx-0 desk:px-0" data-testid="story-row">
        <Circle label={t("flock.feed.journeys.yours", "Your journey")} ring={K.moss} badge onClick={openYours} testId="your-journey"
          ariaLabel={open.length === 0 ? t("flock.feed.journeys.startAria", "Start a journey") : t("flock.feed.journeys.yoursAria", "Your journeys: post an update")}>
          {yourBird && yourPhotos[yourBird.id]
            ? <BirdAvatar name={yourBird.name} photo={yourPhotos[yourBird.id]} position={yourBird.photo_position} size={INNER} />
            : <span className="block rounded-full" style={{ width: INNER, height: INNER, background: "#a8cbbd" }} aria-hidden="true" />}
        </Circle>
        {(row ?? []).map((item) => (
          <StoryCircle key={item.journey_id} item={item} photo={photos[item.bird_id]}
            onOpen={() => void navigate({
              to: "/flock/journeys/$journeyId/story", params: { journeyId: item.journey_id },
              search: item.source === "following" ? { queue: "following" } : {},
            })} />
        ))}
      </div>
      {picking && (
        <WhichJourneySheet
          journeys={open.map((j) => ({
            id: j.id, title: `${j.bird?.name ?? ""} · ${j.template?.name ?? j.custom_name ?? ""}`, day: journeyDay(j.started_at), daysSince: daysSince(j.last_posted),
          }))}
          onPick={(id) => void navigate({ to: "/flock/journeys/$journeyId/post", params: { journeyId: id }, search: {} })}
          onStartNew={() => void navigate({ to: "/flock/journeys/start" })}
          onClose={() => setPicking(false)}
        />
      )}
    </section>
  );
}
