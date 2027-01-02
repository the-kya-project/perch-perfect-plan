import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Settings2, X } from "lucide-react";
import { K, KyaHeading } from "@/components/kya";
import { VoteCard } from "@/components/flock/VoteParts";
import { TodayBadges } from "@/components/flock/BadgeParts";
import { ChallengeCard } from "@/components/flock/ChallengeParts";
import { useCurrentChallenges } from "@/lib/flockChallenges";
import { useIsAdmin } from "@/lib/flockData";
import { useCurrentVotes, votesFor } from "@/lib/flockVotes";
import { JourneyMomentCard } from "@/components/flock/JourneyToday";
import { LoadMore, PostMenus, usePostMedia } from "@/components/flock/PostFeed";
import { PostCardCompact } from "@/components/flock/PostParts";
import { PausedBanner } from "@/components/flock/StandingParts";
import { TryTodayCard } from "@/components/flock/IdeaParts";
import { FeedJourneysRow } from "@/components/flock/FeedJourneys";
import { FeedAddBirdCard } from "@/components/flock/AddBirdCards";
import { BirdPhotoNotice } from "@/components/flock/BirdPhotoNotice";
import { FeedTrialPrompt } from "@/components/flock/BillingCardStep";
import { FeedPrompt, FeedSideColumn, GetAppCard } from "@/components/flock/FeedDesktop";
import { useDesktopLayout } from "@/lib/duo";
import { useIdeaPhotos, useTodaysIdea } from "@/lib/flockIdeas";
import { useCommentCounts, useFlockFeed, usePinnedPosts, type FlockPost } from "@/lib/flockPostData";
import { useMarkFlockSeen } from "@/lib/flockMenuCounts";
import { feedSpaceFor, withoutPinned } from "@/lib/flockPosts";
import { useCardBirdPhotos } from "@/components/flock/JourneyBrowse";
import { useMomentCards, useWeighReminders } from "@/lib/journeyData";
import { WeighTodayCard } from "@/components/flock/JourneyDiet";
import { Sun } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { FlockBody, FlockHeader } from "@/components/FlockShell";
import { FlockEmpty } from "@/components/flock/FlockChips";
import { spaceLabel, spaceLine } from "@/components/flock/SpacesSheet";
import { FLOCK_SPACES, pickOptional, type FlockSpace, type TodayFilter } from "@/lib/flockNav";

// The Feed (once "Today"): one feed for everything in the Flock. A space,
// picked from the side menu (CR2), narrows it and becomes the title (CR5);
// ?space= keeps the choice across a reload. Posting is the center plus.
// In a desktop window (CD4, mockup Main.dc.html) the header band holds the
// title, the feed is a 640px column overlapping it, the whole Feed has an
// "Ask a question…" prompt under the Journeys row, and at 1280px and wider a
// right-hand column (Today's idea, your chapter's next event, your journeys)
// takes Try today's place. Header search waits for a post search.
export const Route = createFileRoute("/_authenticated/flock/")({
  validateSearch: (s: Record<string, unknown>): { space?: FlockSpace } => ({ space: pickOptional(s.space, FLOCK_SPACES) }),
  component: FlockToday,
});

function emptyCopy(t: TFunction, f: TodayFilter): { title: string; line: string } {
  switch (f) {
    case "everything": return {
      title: t("flock.today.empty.everythingTitle", "Quiet for now"),
      line: t("flock.today.empty.everything", "This is where the Flock's days come together. Posts, journeys, and today's idea will show up here."),
    };
    case "learn": return {
      title: t("flock.today.empty.learnTitle", "Nothing here yet"),
      line: t("flock.today.empty.learn", "Questions, small wins, and everyday life with members' birds will gather here."),
    };
    case "good": return {
      title: t("flock.today.empty.goodTitle", "Nothing here yet"),
      line: t("flock.today.empty.good", "Rescue stories, conservation news, and ways to pitch in for parrots will gather here."),
    };
    case "start": return {
      title: t("flock.today.empty.startTitle", "Say hello soon"),
      line: t("flock.today.empty.start", "Introductions and first questions land here. It's the easiest place to begin once the Flock opens."),
    };
  }
}

/** Under a space's title: back to the whole Feed. */
function ClearSpace() {
  const { t } = useTranslation();
  return (
    <Link to="/flock" search={{}} data-testid="feed-clear" aria-label={t("flock.feed.clearAria", "Show the whole Feed")}
      className="inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3.5 text-[14px] font-[700] text-white"
      style={{ background: "rgba(255,255,255,.14)" }}>
      {t("flock.feed.title", "Feed")}
      <X className="size-4" strokeWidth={2.4} aria-hidden="true" />
    </Link>
  );
}

function FlockToday() {
  const { t } = useTranslation();
  const { space } = Route.useSearch();
  const filter: TodayFilter = space ?? "everything";
  const empty = emptyCopy(t, filter);
  // Opening a space clears its menu badge (CR3).
  useMarkFlockSeen(space);
  // Followed journeys, their big moments and finishes, Try today and the other
  // cards belong to the whole Feed; a space shows only its posts.
  const everything = filter === "everything";
  const { data: cards } = useMomentCards();
  const shownCards = everything ? cards ?? [] : [];
  const photos = useCardBirdPhotos(cards);
  const feed = useFlockFeed(feedSpaceFor(space));
  // A space's pinned posts lead it, and leave the list below. The whole Feed
  // shows them in their usual place. The list waits for them, so nothing jumps.
  const pins = usePinnedPosts(space);
  const pinned = space ? pins.data ?? [] : [];
  const posts = pins.isLoading ? [] : withoutPinned((feed.data?.pages ?? []).flat(), pinned);
  const media = usePostMedia([...pinned, ...posts]);
  const [menuFor, setMenuFor] = useState<FlockPost | null>(null);
  const { data: idea } = useTodaysIdea();
  // Diet conversion: "Weigh [Bird] today" after a couple of days without a weigh-in.
  const { data: weighReminders } = useWeighReminders();
  const { data: ideaPhotos } = useIdeaPhotos(idea?.idea_id, !!idea?.has_photo);
  // Votes (1.8): open ones on the Feed; Do good also shows recent results.
  const { data: votes } = useCurrentVotes();
  const { data: isAdmin } = useIsAdmin();
  const { data: challenges } = useCurrentChallenges();
  const shownVotes = everything ? votesFor(votes ?? [], "today") : filter === "good" ? votesFor(votes ?? [], "good") : [];
  const { data: cardComments } = useCommentCounts("journey_update", shownCards.flatMap((c) => (c.update_id ? [c.update_id] : [])));
  const nothing = posts.length === 0 && pinned.length === 0 && shownCards.length === 0;
  // Null on the server, during hydration and off desktop: nothing extra renders.
  const desktop = useDesktopLayout();
  return (
    <>
      <FlockHeader wide title={space ? spaceLabel(t, space) : t("flock.feed.title", "Feed")} line={space ? (
        <>
          <span className="block" data-testid="space-line">{spaceLine(t, space)}</span>
          <span className="mt-3 block"><ClearSpace /></span>
        </>
      ) : undefined} />
      <FlockBody wide aside={desktop === "sidebar" ? <FeedSideColumn idea={idea} /> : undefined}>
        {filter === "good" && isAdmin && (
          <Link to="/admin/votes" data-testid="manage-votes"
            className="inline-flex min-h-[44px] items-center gap-2 self-end rounded-full bg-white px-4 text-[14px] font-[700]" style={{ color: K.forest, border: `1.5px solid ${K.line}` }}>
            <Settings2 className="size-4" aria-hidden="true" />{t("flock.votes.manageAll", "Manage votes")}
          </Link>
        )}
        <PausedBanner />
        {pinned.length > 0 && (
          <div className="flex flex-col gap-3" data-testid="pinned-posts">
            {pinned.map((p) => (
              <PostCardCompact key={p.post_id} pinned post={p} avatar={media.avatar(p)} photos={media.photos(p)} birdPhoto={media.bird(p)} onMenu={() => setMenuFor(p)} />
            ))}
          </div>
        )}
        {/* Trial-first billing: the trial reminder or the paused notice (billing on only). */}
        {everything && <FeedTrialPrompt />}
        {everything && <BirdPhotoNotice canClose />}
        {/* For a member with no bird, until they close it for good. */}
        {everything && <FeedAddBirdCard />}
        {/* CR4: the Journeys row and Try today lead the Feed. */}
        {everything && <FeedJourneysRow />}
        {everything && desktop && <FeedPrompt />}
        {/* At 1280px and wider Today's idea is in the right-hand column instead. */}
        {everything && idea && (
          <TryTodayCard idea={idea} photo={ideaPhotos?.find((p) => p.kind === "idea")?.url ?? null} className="desk-wide:hidden" />
        )}
        {/* Badges (1.13a): what history earned, once, then each new one. */}
        {everything && <TodayBadges />}
        {/* Challenges (1.10): open ones, Flock-wide first, on the whole Feed. */}
        {everything && (challenges ?? []).map((c) => <ChallengeCard key={c.challenge_id} challenge={c} />)}
        {/* Do good keeps its votes and their results at the top. */}
        {shownVotes.map((v) => <VoteCard key={v.vote_id} vote={v} />)}
        {everything && (weighReminders ?? []).map((w) => <WeighTodayCard key={w.journey_id} birdId={w.bird_id} birdName={w.bird_name} />)}
        {shownCards.map((c) => (
          <JourneyMomentCard key={`${c.card_kind}:${c.update_id ?? c.journey_id}`} card={c} photo={photos[c.bird_id]}
            comments={c.update_id ? cardComments?.[c.update_id] ?? 0 : 0} />
        ))}
        {/* CR5: "From the spaces", compact cards; a chosen space is the title instead. */}
        {everything && posts.length > 0 && (
          <KyaHeading size={20} as="h2" className="px-1">{t("flock.feed.fromSpaces", "From the spaces")}</KyaHeading>
        )}
        {posts.length > 0 && (
          <div className="flex flex-col gap-3" data-testid="today-feed">
            {posts.map((p) => (
              <PostCardCompact key={p.post_id} post={p} avatar={media.avatar(p)} photos={media.photos(p)} birdPhoto={media.bird(p)} onMenu={() => setMenuFor(p)} />
            ))}
            <LoadMore hasMore={!!feed.hasNextPage} loading={feed.isFetchingNextPage} onMore={() => void feed.fetchNextPage()} />
          </div>
        )}
        {nothing && !feed.isLoading && !pins.isLoading && (
          <FlockEmpty icon={<Sun className="size-6" />} title={empty.title}>{empty.line}</FlockEmpty>
        )}
        {/* CD9: from 1024 to 1279px, with no right-hand column, "Get the app" closes the Feed. */}
        {desktop === "column" && <GetAppCard compact />}
        <PostMenus menuFor={menuFor} setMenuFor={setMenuFor} fromFeed />
      </FlockBody>
    </>
  );
}
