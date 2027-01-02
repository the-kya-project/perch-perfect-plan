/**
 * The Flock shell's device memory and avatar.
 *
 *   npm run test:flock-shell
 *
 * Pins the pure parts of the hidden Flock mode: the last-mode memory defaults
 * to care and never throws (private browsing, storage blocked), the avatar
 * initial prefers a name over an email, and the Community navigation (tabs,
 * redirects, chips, filter links) in lib/flockNav.ts. The gate itself is the server's
 * flock_enabled(); the screens are checked in the browser (see the PR).
 *
 * Plain asserts, since the repo carries no test runner. Exits non-zero on
 * failure so it can gate a merge.
 */
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { barredNow, pausedNow, removedPath, standingDay, standingTime } from "@/lib/flockStanding";
import { refusalKind } from "@/lib/flockRefusal";
import { rememberMode, rememberedMode } from "@/lib/flock";
import { avatarInitial } from "@/lib/accountInitial";
import {
  GET_APP_CARD_PATH, GET_APP_SNOOZE_DAYS, dismissGetAppCard, getAppCardDue, nextGetAppDismissal, parseGetAppDismissal, qrModulesPath, showsGetAppCard,
} from "@/lib/getAppCard";
import {
  CHAPTER_TABS, FLOCK_BAR, FLOCK_DESTS, FLOCK_REDIRECTS, FLOCK_SPACES, JOURNEYS_FILTERS, LIBRARY_SUBJECTS, LIBRARY_TYPES, TODAY_FILTERS,
  CHAPTER_NAMES, chapterLine, chapterName, destForPath, FLOCK_DESK_GUTTER, FLOCK_DESK_PAGE, isFlockFullScreenPath, isFlockOnboardingPath, isFlockReadingPath, pick, pickOptional, pickQuery,
  LIBRARY_RESOURCE_TYPES, resourceTypeFor, LIBRARY_FILTER_TYPES, LIBRARY_SORTS, pickList, listParam,
} from "@/lib/flockNav";
import { browserAddress, leavesPhoneApp, memberTextParts } from "@/lib/memberLinks";
import { parseBody, parseInline, plainText, safeHref } from "@/lib/libraryMarkdown";
import {
  episodeFromText, groupLibraryResults, LIBRARY_VIDEO_MAX_BYTES, LIBRARY_VIDEO_MAX_SECONDS, nextEpisode, normalizeUrl, publishProblems, seriesKey,
  speciesFromText, videoFileProblem,
  clockTime, firstPicture, groupLibraryList, LIBRARY_THUMB_DEFAULT_SECONDS, moveInOrder, nextInSeries, nextSortOrder, readingOrder, seriesSections,
  thumbnailAt, thumbSeconds, focusPosition, pic, firstPic, focusFromPoint, nudgeFocus, centredPosition,
} from "@/lib/flockLibraryRules";
import { birdsLine, filterRoster, speciesGroup, topGroups } from "@/lib/flockMembers";
import { hlsInVideoWorks } from "@/lib/hlsPlayback";
import { TALLEST, WIDEST, jpegSize, photoFrame } from "@/lib/flockPhotos";
import { CARD_MARK, CARD_SIZES, canMakeJourneyCard, cardFileName, layoutJourneyCard } from "@/lib/journeyCard";
import { dateBlock, eventIcs, goersLine, longWhen, shortWhen } from "@/lib/flockEvents";
import { AAV_FIND_A_VET_URL, MAX_PINS, POST_SPACES, findVetSigns, isPinLimit, isPinSpace, withoutPinned, mergeFeed, vetNudgeTier, rateLimitKind, replyPrefix, threadComments } from "@/lib/flockPosts";
import { defaultDisplayName, greetingName, isAutomaticDisplayName, isWebMembershipEnding, memberCountLine, memberNameProblem, membershipSummary } from "@/lib/flockProfile";
import { accessCells, accessDay } from "@/lib/flockAccess";
import { blockActions, blockName } from "@/lib/flockBlocks";
import { spotLabel } from "@/lib/flockFounders";
import {
  FINISHER_LEVELS, FLOCK_BADGES, badgeName, badgeTitle, celebrationFor, cleanMyBadges, cleanShownBadges, earnedCount, earnedLine, howToEarn, levelLabel, nextLevel,
} from "@/lib/flockBadges";
import { CARE_ART_LEVELS, FLOCK_ART_LEVELS, artLevel, careBadgeArt, flockBadgeArt, type CareBadgeId } from "@/lib/badgeArt";
import { POD_MAX, POD_MIN, PODS_AT_ONCE, cleanPod, podInitial, podOpen, podRefusal, podStage, podStillNeeded, showWeeklyCard } from "@/lib/flockPods";
import { foundingClosedCase } from "@/lib/foundingClosed";
import {
  CHALLENGE_LIMITS, challengeError, challengeProblems, challengeTemplateAllowed, cleanChallenge, flockTodayIso, nextPrompt, parsePrompts,
} from "@/lib/flockChallenges";
import { challengeDay, challengeEyebrow, challengeProgress, challengeSummary } from "@/components/flock/ChallengeParts";
import { formatFlockDay } from "@/lib/flockDates";
import { FLOCK_CONTACT_EMAIL, FLOCK_GUIDELINES_VERSION, contactLine } from "@/lib/flockGuidelines";
import { GUIDELINES_VERSION, fullGuidelines, promises, questionsLine, walkthroughScreen1, walkthroughScreen2, walkthroughScreen3 } from "@/flock/guidelines/content";
import { isWalkthroughPath } from "@/flock/guidelines/agreement";
import { afterJoin, cleanWalkthroughNext, foundingDoor, walkthroughNext, isJoinPath, isRescuePath, isChoosing, isWaitingForOpening, joinErrorKind, joinRedirect, membershipsClosed, type FlockAccess } from "@/lib/flockJoin";
import {
  RESCUE_LIMITS, RESCUE_MONTHS, adoptedLabel, adoptionProblem, cleanRescueCode, flockTodayIso as rescueToday, parseUseLimit, rescueCodeLooksValid,
  rescueErrorKind, rescueStep, type MyRescue,
} from "@/lib/flockRescue";
import { FLAG_REASONS, QUEUE_FILTERS, queueItemPlace, type QueueItem } from "@/lib/flockModeration";
import { MENU_AREAS, menuBadgeText, menuHasNews, toMenuCounts } from "@/lib/flockMenuCounts";
import { reasonLabel } from "@/components/flock/FlagSheets";
import { PLACE_KINDS, PLACE_LIMITS, groupPlaces, telHref, updatedDay, websiteHref, type Place } from "@/lib/flockPlaces";
import { VOTE_GUARANTEED_PCT, VOTE_LIMITS, choiceColor, cleanVote, emptyVoteDraft, isDonationVote, openProblems, rankedChoices, toLocalInput, topNames, voteDay, votesFor, type Vote } from "@/lib/flockVotes";
import {
  birdPronoun, canStartCustom, customProblem, daysSince, clipPhase, flockSheetTitle, isEclectus, isNectarEater, rollingAverage, showVetReminder, youngOrUnknownAge, defaultVisibility, groupSkills, journeyDay, journeyDays,
  SKILL_GROUPS, askFlock, canFinishLearned, isOpenJourney, sortYourJourneys, CUSTOM_DESCRIPTION_MAX, CUSTOM_NAME_MAX, isMemberSupplied, matchingSkill,
  nextMilestone, possessive, skillInSentence, vetCheckLine, visibilityChoices, wantsTip,
  type JourneyTemplate,
} from "@/lib/journeys";
import { MOMENT_POST_SPACES, MOMENT_TITLE_FROM_BODY, momentTitleFor, offersSaveToMoments } from "@/lib/flockPostMoments";
import { cleanPhoto } from "@/lib/photoClean";
import { MOMENT_SHARE_SPACE, momentShareBody, offersMomentShare } from "@/lib/flockMomentShare";

let passed = 0;
function check(name: string, fn: () => void) {
  try { fn(); passed++; console.log(`  ok   ${name}`); }
  catch (e) {
    console.log(`  FAIL ${name}\n       ${e instanceof Error ? e.message.split("\n")[0] : String(e)}`);
    process.exitCode = 1;
  }
}

const g = globalThis as { localStorage?: Storage };
function memoryStorage(): Storage {
  const m = new Map<string, string>();
  return {
    get length() { return m.size; },
    clear: () => m.clear(),
    getItem: (k) => (m.has(k) ? m.get(k)! : null),
    key: (i) => [...m.keys()][i] ?? null,
    removeItem: (k) => { m.delete(k); },
    setItem: (k, v) => { m.set(k, String(v)); },
  };
}

console.log("last mode");
check("defaults to care on a fresh device", () => {
  g.localStorage = memoryStorage();
  assert.equal(rememberedMode(), "care");
});
check("remembers flock, then care", () => {
  g.localStorage = memoryStorage();
  rememberMode("flock");
  assert.equal(rememberedMode(), "flock");
  rememberMode("care");
  assert.equal(rememberedMode(), "care");
});
check("anything unexpected in storage reads as care", () => {
  g.localStorage = memoryStorage();
  g.localStorage.setItem("kya_mode", "admin");
  assert.equal(rememberedMode(), "care");
});
check("storage that throws: care, and no crash", () => {
  g.localStorage = {
    ...memoryStorage(),
    getItem: () => { throw new Error("blocked"); },
    setItem: () => { throw new Error("blocked"); },
  };
  assert.doesNotThrow(() => rememberMode("flock"));
  assert.equal(rememberedMode(), "care");
});

console.log("avatar initial");
check("prefers the display name", () => {
  assert.equal(avatarInitial({ display_name: "brittany", full_name: "Zed" }, "x@example.com"), "B");
});
check("falls back to full name, then email", () => {
  assert.equal(avatarInitial({ full_name: "  kiwi " }, "x@example.com"), "K");
  assert.equal(avatarInitial({}, "staging-owner@example.com"), "S");
});
check("nothing known: empty, not a crash", () => {
  assert.equal(avatarInitial(undefined, undefined), "");
});

console.log("community navigation");
check("the bar: Feed, Journeys, Add something, Library, My birds last and back to care (CR1)", () => {
  assert.deepEqual(FLOCK_BAR, ["feed", "journeys", "add", "library", "care"]);
  assert.deepEqual(FLOCK_DESTS.map((d) => d.key), ["feed", "journeys", "library", "care"]);
  assert.deepEqual(FLOCK_DESTS.map((d) => d.to), ["/flock", "/flock/journeys", "/flock/library", "/dashboard"]);
});
check("menu badges: hidden at zero, 9+ past nine; the tile's dot for any of them (CR3)", () => {
  assert.equal(menuBadgeText(0), null);
  assert.equal(menuBadgeText(-1), null);
  assert.equal(menuBadgeText(Number.NaN), null);
  assert.equal(menuBadgeText(1), "1");
  assert.equal(menuBadgeText(9), "9");
  assert.equal(menuBadgeText(10), "9+");
  assert.deepEqual(MENU_AREAS, ["start", "learn", "good", "journeys", "chapter"]);
  assert.deepEqual(toMenuCounts(null), { start: 0, learn: 0, good: 0, journeys: 0, chapter: 0 });
  assert.deepEqual(toMenuCounts([{ start: 2, learn: "3", good: null, journeys: -4 }]), { start: 2, learn: 3, good: 0, journeys: 0, chapter: 0 });
  assert.equal(menuHasNews(undefined), false);
  assert.equal(menuHasNews(toMenuCounts([{}])), false);
  assert.equal(menuHasNews(toMenuCounts([{ chapter: 1 }])), true);
  const migration = readFileSync("supabase/migrations/20261129013000_flock_menu_counts.sql", "utf8");
  for (const a of MENU_AREAS) assert.ok(migration.includes(`'${a}'`), `the database knows the area ${a}`);
});
check("every path lights the right tab; Chapter is off the bar and lights none", () => {
  assert.equal(destForPath("/flock"), "feed");
  assert.equal(destForPath("/flock/"), "feed");
  assert.equal(destForPath("/flock/journeys"), "journeys");
  assert.equal(destForPath("/flock/chapter"), null);
  assert.equal(destForPath("/flock/library"), "library");
  assert.equal(destForPath("/flock/something-new"), "feed");
  assert.equal(destForPath("/flock/members"), null);
  assert.equal(destForPath("/flock/members/abc"), null);
  assert.equal(destForPath("/flock/you"), null);
  assert.equal(destForPath("/flock/you/edit"), null);
  assert.equal(destForPath("/flock/birds/abc"), null);
});
check("welcome and setup have no tab bar", () => {
  assert.ok(isFlockOnboardingPath("/flock/welcome"));
  assert.ok(isFlockOnboardingPath("/flock/setup"));
  assert.ok(!isFlockOnboardingPath("/flock"));
  assert.ok(isFlockOnboardingPath("/flock/journeys/start"));
  assert.ok(isFlockOnboardingPath("/flock/journeys/setup"));
  assert.ok(isFlockOnboardingPath("/flock/journeys/known"));
  assert.ok(!isFlockOnboardingPath("/flock/journeys"));
  assert.ok(!isFlockOnboardingPath("/flock/journeys/abc"));
  assert.ok(isFlockOnboardingPath("/flock/journeys/abc/post"));
  assert.ok(isFlockOnboardingPath("/flock/journeys/abc/milestone/3"));
  assert.ok(isFlockOnboardingPath("/flock/journeys/abc/finished"));
  assert.ok(!isFlockOnboardingPath("/flock/journeys/abc/postscript"));
  assert.ok(!isFlockOnboardingPath("/flock/you"));
});
check("the full screens you read keep the desktop column (CD8); writing a post doesn't", () => {
  assert.ok(isFlockReadingPath("/flock/post/abc"));
  assert.ok(isFlockReadingPath("/flock/comments/journey_update/abc"));
  assert.ok(isFlockReadingPath("/flock/reactions/post/abc"));
  assert.ok(!isFlockReadingPath("/flock/post/new"));
  assert.ok(!isFlockReadingPath("/flock/post/new/"));
  assert.ok(!isFlockReadingPath("/flock/post/abc/edit"));
  assert.ok(!isFlockReadingPath("/flock/post"));
  assert.ok(!isFlockReadingPath("/flock"));
  assert.ok(!isFlockReadingPath("/flock/journeys/abc/post"));
  // Every one of them is a full screen on a phone.
  for (const p of ["/flock/post/abc", "/flock/comments/post/abc", "/flock/reactions/post/abc"]) assert.ok(isFlockFullScreenPath(p), p);
  // Desktop windows only: the frame classes all use the desk: variant.
  for (const c of `${FLOCK_DESK_PAGE} ${FLOCK_DESK_GUTTER}`.split(" ")) assert.ok(c.startsWith("desk:"), c);
});
check("old placeholder URLs redirect to a real tab", () => {
  assert.equal(FLOCK_REDIRECTS["/flock/spaces"], "/flock");
  assert.equal(FLOCK_REDIRECTS["/flock/learn"], "/flock/library");
  for (const to of Object.values(FLOCK_REDIRECTS)) assert.ok(FLOCK_DESTS.some((d) => d.to === to), to);
});
check("the chips and spaces are the ones in the design", () => {
  assert.deepEqual(FLOCK_SPACES, ["start", "learn", "good"]);
  assert.deepEqual(TODAY_FILTERS, ["everything", "learn", "good", "start"]);
  assert.deepEqual(JOURNEYS_FILTERS, ["for-you", "following", "tricks", "basics"]);
  assert.deepEqual(CHAPTER_TABS, ["posts", "events", "resources", "members"]);
  assert.deepEqual(LIBRARY_TYPES, ["all", "guides", "checklists", "videos", "links"]);
  assert.deepEqual(LIBRARY_SUBJECTS, ["foraging", "diet", "training", "hormones", "conservation"]);
});
check("bad or old filter links fall back instead of breaking", () => {
  assert.equal(pick("good", TODAY_FILTERS, "everything"), "good");
  assert.equal(pick("nonsense", TODAY_FILTERS, "everything"), "everything");
  assert.equal(pick(42, TODAY_FILTERS, "everything"), "everything");
  assert.equal(pickOptional("learn", FLOCK_SPACES), "learn");
  assert.equal(pickOptional("everything", FLOCK_SPACES), undefined);
  assert.equal(pickOptional(undefined, CHAPTER_TABS), undefined);
});
check("library: each type chip is one resource type; the lists match the database's", () => {
  assert.deepEqual(LIBRARY_RESOURCE_TYPES, ["guide", "checklist", "video", "link"]);
  assert.equal(resourceTypeFor("all"), null);
  assert.deepEqual(LIBRARY_TYPES.filter((t) => t !== "all").map(resourceTypeFor), LIBRARY_RESOURCE_TYPES);
  // The migration's allowed topics are the subject chips, in order.
  const sql = readFileSync("supabase/migrations/20261118120000_flock_library.sql", "utf8");
  const topics = sql.match(/topics <@ array\[([^\]]+)\]/)![1].match(/'([a-z]+)'/g)!.map((x) => x.slice(1, -1));
  assert.deepEqual(topics, LIBRARY_SUBJECTS);
  const types = sql.match(/resource_type in \(([^)]+)\)/)![1].match(/'([a-z]+)'/g)!.map((x) => x.slice(1, -1));
  assert.deepEqual(types, LIBRARY_RESOURCE_TYPES);
});
check("library body: headings, lists, checklists, callouts, paragraphs", () => {
  const b = parseBody("# Why forage\nWild parrots spend **hours**\nfinding food.\n\n## Start\n- one\n* two\n1. first\n2) second\n- [ ] cup\n- [x] box\n> Stay close.\n> Watch.\n\nThe end.");
  assert.deepEqual(b.map((x) => x.kind), ["heading", "paragraph", "heading", "list", "list", "checklist", "quote", "paragraph"]);
  assert.deepEqual(b[0], { kind: "heading", level: 2, content: [{ kind: "text", text: "Why forage" }] });
  assert.deepEqual(b[1], { kind: "paragraph", content: [{ kind: "text", text: "Wild parrots spend " }, { kind: "strong", text: "hours" }, { kind: "text", text: " finding food." }] });
  assert.equal((b[2] as any).level, 3);
  assert.deepEqual((b[3] as any).items.length, 2);
  assert.equal((b[4] as any).ordered, true);
  assert.deepEqual((b[5] as any).items.map((i: any) => i.checked), [false, true]);
  assert.equal(plainText("# Hi\n- **a** b\n> c"), "Hi a b c");
  // A paragraph between two checklists ends the first.
  assert.equal(parseBody("- [ ] a\nnote\n- [ ] b").filter((x) => x.kind === "checklist").length, 2);
});
check("library body: only web and email links; nothing becomes HTML", () => {
  assert.deepEqual(parseInline("See [the AAV](https://www.aav.org) and *this*."), [
    { kind: "text", text: "See " }, { kind: "link", text: "the AAV", href: "https://www.aav.org" }, { kind: "text", text: " and " }, { kind: "em", text: "this" }, { kind: "text", text: "." },
  ]);
  assert.deepEqual(parseInline("[x](javascript:alert(1))")[0].kind, "text");
  assert.equal(safeHref("data:text/html,hi"), null);
  assert.equal(safeHref("mailto:hello@example.com"), "mailto:hello@example.com");
  assert.deepEqual(parseInline("Go to https://example.com/a."), [{ kind: "text", text: "Go to " }, { kind: "link", text: "https://example.com/a", href: "https://example.com/a" }, { kind: "text", text: "." }]);
  assert.deepEqual(parseInline("<script>alert(1)</script>"), [{ kind: "text", text: "<script>alert(1)</script>" }]);
  assert.deepEqual(parseInline("2 * 3 * 4"), [{ kind: "text", text: "2 * 3 * 4" }]);
});
check("member links: our two sites, with or without https:// and www.; the closing punctuation isn't part of it", () => {
  const link = (s: string) => memberTextParts(s).filter((p) => p.kind !== "text");
  for (const [typed, href] of [
    ["thekyaproject.com", "https://thekyaproject.com/"], ["www.thekyaproject.com", "https://thekyaproject.com/"],
    ["https://thekyaproject.com/blog", "https://thekyaproject.com/blog"], ["http://www.TheKyaProject.com/blog?a=1#b", "https://thekyaproject.com/blog?a=1#b"],
    ["app.thekyaproject.com/api/public/version", "https://app.thekyaproject.com/api/public/version"], ["app.thekyaproject.com/get-app", "https://app.thekyaproject.com/get-app"],
  ]) assert.deepEqual(link(typed), [{ kind: "site", text: typed, href }], typed);
  for (const [typed, href] of [
    ["app.thekyaproject.com", "/"], ["www.app.thekyaproject.com/flock", "/flock"], ["https://app.thekyaproject.com/flock/library?type=guide&q=a#top", "/flock/library?type=guide&q=a#top"],
  ]) assert.deepEqual(link(typed), [{ kind: "app", text: typed, href }], typed);
  for (const [typed, text] of [
    ["See thekyaproject.com.", "thekyaproject.com"], ["thekyaproject.com, then", "thekyaproject.com"], ["(thekyaproject.com/blog).", "thekyaproject.com/blog"],
    ["thekyaproject.com/blog, and", "thekyaproject.com/blog"], ["thekyaproject.com/a_(b)!", "thekyaproject.com/a_(b)"], ["\u201cthekyaproject.com/blog?\u201d", "thekyaproject.com/blog"],
    ["thekyaproject.com's blog", "thekyaproject.com"], ["thekyaproject.com\u{1F99C}", "thekyaproject.com"], ["thekyaproject.com...", "thekyaproject.com"], ["a\nthekyaproject.com\nb", "thekyaproject.com"],
  ]) assert.deepEqual(link(typed).map((p) => p.text), [text], typed);
  const two = "Read https://thekyaproject.com/blog, then  app.thekyaproject.com/flock.\nThanks!";
  assert.equal(link(two).length, 2);
  assert.equal(memberTextParts(two).map((p) => p.text).join(""), two);
});
check("member links: lookalikes, other sites and tricks stay plain text", () => {
  for (const typed of [
    "thekyaproject.com.example.com", "https://thekyaproject.com.example.com/blog", "notthekyaproject.com", "my-thekyaproject.com", "thekyaproject.community", "thekyaproject.com-sale.example",
    "blog.thekyaproject.com", "evilapp.thekyaproject.com", "links.thekyaproject.com/r/x", "app.thekyaproject.com.example.com/flock", "thekyaproject.co", "thekyaproject.com\u3002example.com", "thekyaproject.com\u00e9",
    "https://thekyaproject.com@example.com", "https://thekyaproject.com:x@example.com", "https://example.com@thekyaproject.com", "thekyaproject.com:8080", "thekyaproject.com\\@example.com",
    "https://example.com/?u=https://thekyaproject.com", "example.com/thekyaproject.com", "https://example.com/(thekyaproject.com)", "https://example.com", "www.example.com", "brittany@thekyaproject.com",
    "ftp://thekyaproject.com", "javascript:thekyaproject.com", "javascript:alert(1)//thekyaproject.com", "<script>alert(1)</script>", '<a href="https://thekyaproject.com">hi</a>',
    "https://app.thekyaproject.com//example.com", "app.thekyaproject.com/\\example.com", "app.thekyaproject.com/.//example.com", "th\u0435kyaproject.com", "",
  ]) {
    const parts = memberTextParts(typed);
    assert.equal(parts.every((p) => p.kind === "text"), true, typed);
    assert.equal(parts.map((p) => p.text).join(""), typed);
  }
});
check("member links: pages that can take a payment leave the phone apps; other screens stay", () => {
  for (const p of ["/gift", "/gift/", "/gift/thanks?x=1", "/gift#a", "/founding", "/checkout?plan=a", "/your-account", "/GIFT", "/%67ift", "/Your-Account/"]) assert.equal(leavesPhoneApp(p), true, p);
  for (const p of ["/", "/flock", "/flock/library?q=/gift", "/gifts", "/account", "/birds/gift", "/join", "/%"]) assert.equal(leavesPhoneApp(p), false, p);
  assert.equal(browserAddress("/gift?a=1", "ios", "app.thekyaproject.com"), "https://app.thekyaproject.com/gift?a=1");
  assert.equal(browserAddress("/gift?a=1", "android", "app.thekyaproject.com"), "http://app.thekyaproject.com/gift?a=1");
});
check("library editing: species tags, links and what publishing needs", () => {
  assert.deepEqual(speciesFromText(" Sun conure, caique,\nSun Conure, , African  grey"), ["Sun conure", "caique", "African grey"]);
  assert.equal(speciesFromText(Array.from({ length: 20 }, (_, i) => `s${i}`).join(",")).length, 12);
  assert.equal(normalizeUrl("  "), null);
  assert.equal(normalizeUrl("youtube.com/x"), "https://youtube.com/x");
  assert.equal(normalizeUrl("http://a.org"), "http://a.org");
  const ok = { title: "T", summary: "S", topics: ["diet"], resource_type: "guide" as const, external_url: null };
  assert.deepEqual(publishProblems(ok), []);
  assert.deepEqual(publishProblems({ ...ok, title: " ", summary: "", topics: [] }), ["title", "summary", "topics"]);
  // A video needs an upload or a web link; a link needs its web link.
  assert.deepEqual(publishProblems({ ...ok, resource_type: "video" }), ["video"]);
  assert.deepEqual(publishProblems({ ...ok, resource_type: "video", external_url: "https://vimeo.com/1" }), []);
  assert.deepEqual(publishProblems({ ...ok, resource_type: "video", video_ref: "cfstream:abc12345" }), []);
  assert.deepEqual(publishProblems({ ...ok, resource_type: "link" }), ["url"]);
  assert.deepEqual(publishProblems({ ...ok, resource_type: "link", external_url: "https://x.org" }), []);
  // An uploaded video publishes once it's ready; unknown status doesn't block.
  assert.deepEqual(publishProblems({ ...ok, resource_type: "video", video_ref: "cfstream:abc12345" }, { videoReady: false }), ["processing"]);
  assert.deepEqual(publishProblems({ ...ok, resource_type: "video", video_ref: "cfstream:abc12345" }, { videoReady: true }), []);
  // The database's publish rule says the same (20261129003000_flock_library_videos).
  const sql = readFileSync("supabase/migrations/20261129003000_flock_library_videos.sql", "utf8");
  assert.match(sql, /resource_type <> 'video' or external_url is not null or video_ref is not null/);
  assert.match(sql, /resource_type <> 'link' or external_url is not null/);
});
check("library videos: 15 minutes and 2 GB, their own limits; clip limits unchanged", () => {
  assert.equal(LIBRARY_VIDEO_MAX_SECONDS, 900);
  assert.equal(LIBRARY_VIDEO_MAX_BYTES, 2 * 1024 ** 3);
  const f = { type: "video/mp4", name: "ep2.mp4", size: 300 * 1024 ** 2, seconds: 240 };
  assert.equal(videoFileProblem(f), null);
  assert.equal(videoFileProblem({ ...f, type: "", name: "ep2.MOV" }), null);
  assert.equal(videoFileProblem({ ...f, seconds: null }), null);
  assert.equal(videoFileProblem({ ...f, type: "image/jpeg", name: "x.jpg" }), "type");
  assert.equal(videoFileProblem({ ...f, size: LIBRARY_VIDEO_MAX_BYTES + 1 }), "size");
  assert.equal(videoFileProblem({ ...f, seconds: 15 * 60 + 30 }), "length");
  assert.equal(videoFileProblem({ ...f, seconds: 15 * 60 }), null);
  // The upload tells Cloudflare the library's own cap; the care app's and
  // journeys' clip caps live elsewhere and stay as they were.
  const fn = readFileSync("src/lib/libraryVideo.functions.ts", "utf8");
  assert.match(fn, /maxDurationSeconds: LIBRARY_VIDEO_MAX_SECONDS/);
  assert.match(fn, /assertAdmin\(\(context as any\)\.supabase\);\n    if \(data\.uploadLength > LIBRARY_VIDEO_MAX_BYTES\)/);
  assert.match(readFileSync("src/lib/clips.functions.ts", "utf8"), /const MAX_CLIP_SECONDS = 60;/);
});
check("library series: one card per series, episodes in order, next episode", () => {
  assert.equal(seriesKey("  Kya's   Story "), "kya's story");
  assert.equal(seriesKey(" "), null);
  assert.equal(episodeFromText(" 2 "), 2);
  assert.equal(episodeFromText("0"), null);
  assert.equal(episodeFromText("1000"), null);
  assert.equal(episodeFromText("2a"), null);
  const r = (id: string, series: string | null, ep: number | null, at: string, count: number | null = null) =>
    ({ id, series_name: series, series_count: count, episode_number: ep, published_at: at });
  // Newest first, as flock_library_search returns them.
  const list = [
    r("e3", "kya's story", 3, "2026-11-28", 3), r("g", null, null, "2026-11-27"), r("e1", "Kya's story", 1, "2026-11-26", 3),
    r("x", "Other", null, "2026-11-25", 1), r("e2", "Kya's  story", 2, "2026-11-24", 3),
  ];
  const items = groupLibraryResults(list);
  assert.deepEqual(items.map((i) => (i.kind === "series" ? `series:${i.name}:${i.count}` : i.resource.id)), ["series:Kya's story:3", "g", "series:Other:1"]);
  const kya = items[0] as Extract<(typeof items)[number], { kind: "series" }>;
  assert.deepEqual(kya.episodes.map((e) => e.id), ["e1", "e2", "e3"]);
  assert.equal(nextEpisode(kya.episodes, "e1")?.id, "e2");
  assert.equal(nextEpisode(kya.episodes, "e3"), null);
  // Unnumbered episodes come after numbered ones, oldest first.
  const mixed = [r("b", "S", null, "2026-11-02"), r("a", "S", null, "2026-11-01"), r("n", "S", 5, "2026-11-03")];
  assert.equal(nextEpisode(mixed, "n")?.id, "a");
  assert.equal(nextEpisode(mixed, "a")?.id, "b");
});
check("library series records: chapters in order, next episode crosses chapters", () => {
  const ch = (id: string, sort_order: number) => ({ id, sort_order });
  const ep = (id: string, chapter_id: string | null, n: number | null, at = "2026-11-01") => ({ id, chapter_id, episode_number: n, published_at: at });
  // Chapters come back in any order; "c3" has nothing published (no section).
  const chapters = [ch("c2", 2), ch("c1", 1), ch("c3", 3)];
  const eps = [ep("b1", "c2", 1), ep("a2", "c1", 2), ep("a1", "c1", 1), ep("loose", null, 1)];
  const secs = seriesSections(chapters, eps);
  assert.deepEqual(secs.map((x) => [x.chapter?.id ?? null, x.episodes.map((e) => e.id)]), [["c1", ["a1", "a2"]], ["c2", ["b1"]], [null, ["loose"]]]);
  assert.deepEqual(readingOrder(chapters, eps).map((e) => e.id), ["a1", "a2", "b1", "loose"]);
  // The last episode of a chapter leads to the first of the next.
  assert.equal(nextInSeries(chapters, eps, "a2")?.id, "b1");
  assert.equal(nextInSeries(chapters, eps, "loose"), null);
  // A series without chapters is one section, in episode order.
  const flat = [ep("p2", null, 2), ep("p1", null, 1), ep("p3", null, 3)];
  assert.deepEqual(seriesSections([], flat).map((x) => [x.chapter, x.episodes.map((e) => e.id)]), [[null, ["p1", "p2", "p3"]]]);
  assert.equal(nextInSeries([], flat, "p1")?.id, "p2");
  assert.equal(nextInSeries([], flat, "p3"), null);
  // Reordering swaps neighbours and numbers everything 1, 2, 3…; nothing past the ends.
  assert.deepEqual(moveInOrder(chapters, "c2", -1), [{ id: "c2", sort_order: 1 }, { id: "c1", sort_order: 2 }]);
  assert.deepEqual(moveInOrder(chapters, "c1", -1), []);
  assert.deepEqual(moveInOrder(chapters, "c3", 1), []);
  assert.deepEqual(moveInOrder([ch("x", 0), ch("y", 0)], "x", 1), [{ id: "y", sort_order: 1 }, { id: "x", sort_order: 2 }]);
  assert.equal(nextSortOrder(chapters), 4);
  assert.equal(nextSortOrder([]), 1);
});
check("library list: series cards first in display order, then everything else newest first", () => {
  const r = (id: string, series_id: string | null, sort: number | null, at: string, count: number | null = null) =>
    ({ id, series_id, series_title: series_id ? `Series ${series_id}` : null, series_name: series_id ? `Series ${series_id}` : null,
       series_sort_order: sort, series_count: count, episode_number: 1, published_at: at, chapter_id: null });
  const list = [r("g1", null, null, "2026-11-28"), r("b", "B", 2, "2026-11-27", 1), r("g2", null, null, "2026-11-26"), r("a", "A", 1, "2026-11-25", 4)];
  const items = groupLibraryList(list);
  assert.deepEqual(items.map((i) => (i.kind === "series" ? `series:${i.name}:${i.count}` : i.resource.id)), ["series:Series A:4", "series:Series B:1", "g1", "g2"]);
  // A resource from before series records still folds by its typed name, after the records.
  const old = [{ ...r("o", null, null, "2026-11-20"), series_name: "Typed" }, r("a", "A", 1, "2026-11-25")];
  assert.deepEqual(groupLibraryList(old).map((i) => (i.kind === "series" ? i.key : i.resource.id)), ["id:A", "name:typed"]);
});
check("library pictures: first one there wins; video frame 3 s in unless chosen", () => {
  assert.equal(firstPicture(undefined, null, "", "chapter.jpg", "episode.jpg"), "chapter.jpg");
  assert.equal(firstPicture(undefined, null), undefined);
  assert.equal(LIBRARY_THUMB_DEFAULT_SECONDS, 3);
  assert.equal(thumbSeconds(null, 120), 3);
  assert.equal(thumbSeconds(42.5, 120), 42.5);
  assert.equal(thumbSeconds(null, 2), 1.9); // a short clip: never past its end
  assert.equal(thumbSeconds(500, 60), 59.9);
  assert.equal(thumbSeconds(-1, null), 3);
  const signed = "https://videodelivery.net/TOKEN/thumbnails/thumbnail.jpg?time=1s&height=720";
  assert.equal(thumbnailAt(signed, 3), "https://videodelivery.net/TOKEN/thumbnails/thumbnail.jpg?time=3s&height=720");
  assert.equal(thumbnailAt("https://x/t.jpg", 12.25), "https://x/t.jpg?time=12.3s");
  assert.equal(clockTime(65), "1:05");
  assert.equal(clockTime(3), "0:03");
  // The server signs the picture at the resource's chosen moment.
  const fn = readFileSync("src/lib/libraryVideo.functions.ts", "utf8");
  assert.match(fn, /thumbnailAt\(urls\.thumbnail\.replace\("height=480", "height=720"\), thumbSeconds\(thumbAt, seconds\)\)/);
  assert.match(fn, /select\("id, video_ref, video_thumb_seconds"\)/);
});
check("library series: a series with chapters needs one before an episode publishes", () => {
  const d = { title: "T", summary: "S", topics: ["training"], resource_type: "guide" as const, external_url: null };
  assert.deepEqual(publishProblems(d, { needsChapter: true }), ["chapter"]);
  assert.deepEqual(publishProblems({ ...d, chapter_id: "c1" }, { needsChapter: true }), []);
  assert.deepEqual(publishProblems(d), []);
  // The migration moves "Kya's story" to "Kya's journey" and files its episode under "Fearful bird".
  const sql = readFileSync("supabase/migrations/20261129120000_flock_library_series_chapters.sql", "utf8");
  assert.match(sql, /set title = 'Kya''s journey'\s+where lower\(title\) = lower\('Kya''s story'\)/);
  assert.match(sql, /select s\.id, 'Fearful bird', 1/);
  assert.match(sql, /lower\(r\.title\) = lower\('Kya''s fear of the dark'\)/);
  assert.doesNotMatch(sql, /status = 'draft'|set status/);
});
check("library cover focus: tap to a point, kept in view in every crop", () => {
  assert.equal(focusPosition(null, null), "50% 50%");
  assert.equal(focusPosition(30, undefined), "30% 50%");
  assert.equal(focusPosition(120, -5), "100% 0%");
  assert.deepEqual(pic("u.jpg", 25, 10), { url: "u.jpg", position: "25% 10%", x: 25, y: 10 });
  assert.deepEqual(pic("u.jpg"), { url: "u.jpg", position: "50% 50%", x: 50, y: 50 });
  assert.equal(pic(undefined, 25, 10), undefined);
  // The fallbacks carry their own focus point.
  assert.deepEqual(firstPic(undefined, pic(""), pic("chapter.jpg", 40, 20), pic("episode.jpg")), { url: "chapter.jpg", position: "40% 20%", x: 40, y: 20 });
  // Centred, not just lined up: a square photo in the Library's 165×96 tile is
  // 165 tall, 69 spare. A point 40% down (66) sits at the frame's middle (48)
  // when the photo moves up 18, i.e. 26.1% of the spare; plain "40%" would
  // leave it at 38 of 96.
  assert.equal(centredPosition(50, 40, 336, 336, 165, 96), "50% 26.1%");
  // Near an edge it stops at the photo's edge instead of showing past it.
  assert.equal(centredPosition(50, 10, 336, 336, 165, 96), "50% 0%");
  assert.equal(centredPosition(50, 95, 336, 336, 165, 96), "50% 100%");
  // No spare room on an axis (the width here): that axis stays put.
  assert.equal(centredPosition(10, 50, 336, 336, 165, 96).split(" ")[0], "50%");
  // The middle is the middle; unknown sizes fall back to the plain position.
  assert.equal(centredPosition(null, null, 400, 300, 100, 100), "50% 50%");
  assert.equal(centredPosition(30, 70, 0, 0, 100, 100), "30% 70%");
  // A tap at the photo's top-left quarter; outside the photo clamps to its edge.
  const rect = { left: 100, top: 50, width: 200, height: 400 };
  assert.deepEqual(focusFromPoint(rect, 150, 150), { x: 25, y: 25 });
  assert.deepEqual(focusFromPoint(rect, 400, 0), { x: 100, y: 0 });
  assert.deepEqual(focusFromPoint({ left: 0, top: 0, width: 0, height: 0 }, 5, 5), { x: 50, y: 50 });
  assert.equal(nudgeFocus(null, 5), 55);
  assert.equal(nudgeFocus(98, 5), 100);
  assert.equal(nudgeFocus(2, -5), 0);
  // The database keeps the same 0–100 range, and every member read returns the points.
  const sql = readFileSync("supabase/migrations/20261129160000_flock_library_cover_focus.sql", "utf8");
  assert.equal((sql.match(/check \(cover_focus_[xy] between 0 and 100\)/g) ?? []).length, 6);
  for (const fn of ["flock_library_search(", "flock_library_search_many(", "flock_library_resource(", "flock_library_series_detail("]) {
    const body = sql.slice(sql.indexOf(`create or replace function public.${fn}`));
    assert.match(body.slice(0, body.indexOf("$$;", body.indexOf("$$") + 2)), /cover_focus_x/, fn);
  }
});
check("library search text: trimmed to 100 characters, blank is none", () => {
  assert.equal(pickQuery("pellets"), "pellets");
  assert.equal(pickQuery("   "), undefined);
  assert.equal(pickQuery(["x"]), undefined);
  assert.equal(pickQuery("a".repeat(150))?.length, 100);
});
check("library filters (CR9): lists in the URL, old single values, sorts the database knows", () => {
  assert.deepEqual(LIBRARY_FILTER_TYPES, LIBRARY_TYPES.filter((t) => t !== "all"));
  assert.deepEqual(LIBRARY_SORTS, ["newest", "oldest", "az"]);
  // Several values, in the list's own order, no repeats or unknowns.
  assert.deepEqual(pickList("videos,guides,videos,nonsense", LIBRARY_FILTER_TYPES), ["guides", "videos"]);
  // An old single value still reads; "all" is no filter.
  assert.deepEqual(pickList("videos", LIBRARY_FILTER_TYPES), ["videos"]);
  assert.equal(pickList("all", LIBRARY_FILTER_TYPES), undefined);
  assert.equal(pickList("", LIBRARY_SUBJECTS), undefined);
  assert.equal(pickList(42, LIBRARY_SUBJECTS), undefined);
  assert.deepEqual(pickList(["diet", " training "], LIBRARY_SUBJECTS), ["diet", "training"]);
  assert.equal(listParam(["guides", "videos"]), "guides,videos");
  assert.equal(listParam([]), undefined);
  // The new search function takes lists and these sorts; the old one is kept.
  const sql = readFileSync("supabase/migrations/20261129073000_flock_library_search_many.sql", "utf8");
  assert.match(sql, /flock_library_search_many\(\s*p_q text default null, p_types text\[\] default null, p_topics text\[\] default null, p_sort text/);
  assert.match(sql, /security invoker/);
  assert.doesNotMatch(sql, /drop function/i);
  for (const s of LIBRARY_SORTS.filter((s) => s !== "newest")) assert.match(sql, new RegExp(`p_sort = '${s}'`));
  assert.match(readFileSync("src/lib/flockLibrary.ts", "utf8"), /rpc\("flock_library_search_many"/);
});
check("chapter line: name, then states", () => {
  assert.equal(chapterLine("Great Lakes", ["IL", "IN", "MI", "OH"]), "Great Lakes · IL · IN · MI · OH");
  assert.equal(chapterLine("Other region", []), "Other region");
  assert.equal(chapterLine("Texas", null), "Texas");
});

console.log("admin access cells");
const NOW = new Date("2027-03-01T12:00:00Z");
const ent = (o: Partial<{ starts_at: string | null; ends_at: string | null; status: string }>) =>
  ({ entitlement_id: "e1", status: "active", starts_at: null, ends_at: null, ...o });
check("no entitlement", () => {
  assert.deepEqual(accessCells(undefined, NOW), { starts: "—", ends: "—", state: "No entitlement" });
  assert.equal(accessCells({ entitlement_id: null, status: null, starts_at: null, ends_at: null }, NOW).state, "No entitlement");
});
check("before the Flock has an opening day", () => {
  assert.deepEqual(accessCells(ent({ status: "trialing" }), NOW), { starts: "After their free trial or membership", ends: "—", state: "Waiting to start" });
});
check("founding free season, scheduled then active", () => {
  const f = ent({ status: "trialing", starts_at: "2027-01-04T05:00:00Z", ends_at: "2027-07-06T04:00:00Z" });
  assert.equal(accessCells(f, new Date("2026-12-01T00:00:00Z")).state, "Scheduled");
  assert.deepEqual(accessCells(f, NOW), { starts: "Jan 4, 2027", ends: "Jul 6, 2027", state: "Active (free season)" });
});
check("gift year: active, expired, refunded", () => {
  const g = ent({ starts_at: "2027-01-05T00:00:00Z", ends_at: "2028-01-05T00:00:00Z" });
  assert.equal(accessCells(g, NOW).state, "Active");
  assert.equal(accessCells(g, new Date("2028-02-01T00:00:00Z")).state, "Expired");
  assert.equal(accessCells({ ...g, status: "canceled", ends_at: "2027-02-01T00:00:00Z" }, NOW).state, "Ended");
});
check("no end date (comp)", () => {
  assert.equal(accessCells(ent({ starts_at: "2026-11-01T00:00:00Z" }), NOW).ends, "No end date");
});
check("days are UTC, so every admin sees the same date", () => {
  assert.equal(accessDay("2027-01-05T00:00:00Z"), "Jan 5, 2027");
  assert.equal(accessDay("2027-01-04T23:59:00Z"), "Jan 4, 2027");
});

console.log("profiles");
check("display name: first name and last initial, never an email", () => {
  assert.equal(defaultDisplayName("Brittany", "Brittany King"), "Brittany K.");
  assert.equal(defaultDisplayName(null, "brittany king"), "brittany K.");
  assert.equal(defaultDisplayName("Kiwi", null), "Kiwi");
  assert.equal(defaultDisplayName("Ana", "Ana"), "Ana");
  assert.equal(defaultDisplayName("Mary", "Mary Jo Smith"), "Mary S.");
  // No name: nothing, so the person is asked. Never a stand-in like "Member".
  assert.equal(defaultDisplayName(null, null), "");
  assert.equal(defaultDisplayName("", "  "), "");
});
check("a name members see: never blank, a placeholder or an email address", () => {
  for (const n of [null, "", "   ", "Member", " founding member "]) assert.equal(memberNameProblem(n), "blank", String(n));
  assert.equal(memberNameProblem("robin@example.com"), "email");
  for (const n of ["Robin", "Robin T.", "@birdlady", "Memberly", "Ana"]) assert.equal(memberNameProblem(n), null, n);
});
check("no screen or server code names a person from their email", () => {
  const files = readdirSync("src", { recursive: true, encoding: "utf8" }).filter((f) => /\.tsx?$/.test(f) && !f.endsWith("personName.ts"));
  const bad = files.filter((f) => /split\("@"\)\[0\]/.test(readFileSync(`src/${f}`, "utf8")));
  assert.deepEqual(bad, []);
});
check("greeting: first name, else the display name's first word", () => {
  assert.equal(greetingName("Brittany", "Brittany K."), "Brittany");
  assert.equal(greetingName(null, "Ben M."), "Ben");
  assert.equal(greetingName(null, null), "");
  assert.equal(greetingName(null, "Founding member"), "");
  assert.equal(greetingName(null, "Member"), "");
});
check("setup replaces only an automatic display name", () => {
  assert.ok(isAutomaticDisplayName("Brittany King", "Brittany King"));
  assert.ok(isAutomaticDisplayName("Founding member", "Brittany King"));
  assert.ok(isAutomaticDisplayName(null, "x"));
  assert.ok(!isAutomaticDisplayName("Birdlady B.", "Brittany King"));
});
check("member count line", () => {
  assert.equal(memberCountLine(1), "1 member · meetups unlock at 15");
  assert.equal(memberCountLine(8), "8 members · meetups unlock at 15");
  assert.equal(memberCountLine(15), "15 members");
});
check("membership: founding before and after opening", () => {
  const f = { plan: "founding", status: "trialing", source: "founding", starts_at: null, current_period_end: null, free_until: null };
  // No dates yet: there's no fixed free-season end to name.
  assert.equal(membershipSummary([f], false).line, "Founding · starts with a free trial, then $15 a month for as long as you stay a member");
  // Sample dates only (there's no real opening date yet): once the settings
  // are filled in, the line reads the stored date.
  const open = { ...f, starts_at: "2027-03-01T05:00:00Z", free_until: "2027-09-01T04:00:00Z", current_period_end: "2027-09-01T04:00:00Z" };
  assert.equal(membershipSummary([open], false, new Date("2027-04-01T00:00:00Z")).line, "Founding · free until Sep 1, 2027, then $15 a month for as long as you stay a member");
});
check("founding: the regular price leads with $25 a month billed annually, then $30 month to month", () => {
  const want = "Regular price $25 a month billed annually, or $30 month to month.";
  const en = readFileSync("src/locales/en.jsonc", "utf8");
  assert.ok(en.includes(`"founding.regular": "${want}"`), "en.jsonc founding.regular");
  const page = readFileSync("src/routes/founding.tsx", "utf8");
  assert.ok(page.includes(`t("founding.regular", "${want}")`), "founding.tsx fallback matches en.jsonc");
  assert.ok(!/\$30 a month or \$300 a year/.test(en + page), "old regular-price wording is gone");
});

check("journeys: no 'app premium' wording, and no skill is locked any more (1.20)", () => {
  const setup = readFileSync("src/routes/_authenticated/flock.journeys.setup.tsx", "utf8");
  assert.ok(!/this journey comes with/.test(setup), "setup no longer expects a locked-skill refusal");
  const start = readFileSync("src/routes/_authenticated/flock.journeys.start.tsx", "utf8");
  assert.ok(!/isLocked|FlockOnlySheet|Flock journeys/.test(start), "Pick a skill has no Flock-only group or lock");
  assert.ok(!/app premium/i.test(readFileSync("e2e/journey-fixture.json", "utf8")), "e2e journey fixture");
  assert.ok(!/app premium/i.test(readFileSync("src/locales/en.jsonc", "utf8")), "en.jsonc");
});

check("founding: which full box shows (no opening day yet, then before and after a sample one)", () => {
  assert.equal(foundingClosedCase(null, new Date("2030-01-01T00:00:00Z")), "full");
  const sample = "2027-03-01T05:00:00Z"; // a sample, not a real opening date
  assert.equal(foundingClosedCase(sample, new Date("2027-02-28T12:00:00Z")), "full");
  assert.equal(foundingClosedCase(sample, new Date("2027-03-01T05:00:00Z")), "fullOpen");
});

check("no fixed opening or free-season date in member-facing copy or the founding page logic", () => {
  const files = ["src/locales/en.jsonc", "src/locales/emails.en.jsonc", "src/routes/founding.tsx", "src/lib/giftCopy.ts",
    "src/lib/flockDates.ts", "src/lib/flockDates.functions.ts", "src/lib/useFlockPublicDates.ts", "src/routes/gift.index.tsx",
    "src/routes/gift.thanks.tsx", "src/routes/redeem.tsx",
    "src/components/flock/JourneyParts.tsx", "src/lib/flockProfile.ts", "src/lib/foundingClosed.ts", "src/routes/_authenticated/admin.gifts.tsx",
    "src/routes/_authenticated/admin.founding.tsx"];
  const fixed = /January 4|Jan 4|January 5|Jan 5|July 6|Jul 6|June 7|Jun 7|until July|in January|2027-01-0[45]|2027-07-06/;
  for (const f of files) {
    const txt = readFileSync(f, "utf8");
    const hit = txt.split("\n").find((l) => fixed.test(l));
    assert.ok(!hit, `${f}: ${hit}`);
  }
});
check("membership: the free season says Free until Jul 6, 2027, and never outranks a gift or a comp", () => {
  const fs = { plan: "comp", status: "active", source: "free_season", starts_at: "2027-01-04T05:00:00Z", current_period_end: "2027-07-06T04:00:00Z", free_until: null };
  const during = new Date("2027-02-01T00:00:00Z");
  assert.deepEqual(membershipSummary([fs], false, during), { title: "Free season", line: "Free until Jul 6, 2027" });
  assert.equal(membershipSummary([{ ...fs, starts_at: null }], false).line, "Free until Jul 6, 2027 · starts when the Flock opens");
  // A gift year that starts when the free season ends: the free season shows while it runs.
  const gift = { plan: "annual", status: "active", source: "gift", starts_at: "2027-07-06T04:00:00Z", current_period_end: "2028-07-06T04:00:00Z", free_until: null };
  assert.equal(membershipSummary([gift, fs], false, during).line, "Free until Jul 6, 2027");
  // Once it ends, the gift year is what's left.
  assert.equal(membershipSummary([gift, fs], false, new Date("2027-08-01T00:00:00Z")).line, "Gift membership · until Jul 6, 2028");
  // A running gift or comp wins over the free season.
  const running = { ...gift, starts_at: "2027-01-04T05:00:00Z", current_period_end: "2028-01-04T05:00:00Z" };
  assert.equal(membershipSummary([fs, running], false, during).line, "Gift membership · until Jan 4, 2028");
  // Founding always wins.
  const f = { plan: "founding", status: "trialing", source: "founding", starts_at: "2027-01-04T05:00:00Z", current_period_end: "2027-07-06T04:00:00Z", free_until: "2027-07-06T04:00:00Z" };
  assert.equal(membershipSummary([fs, f], false, during).title, "Founding member");
  // After the free season, a free-season row alone is no membership.
  assert.equal(membershipSummary([fs], false, new Date("2027-07-06T04:00:00Z")).line, "No membership yet");
});
check("membership: gifts, comp, admin, none", () => {
  const g = { plan: "annual", status: "active", source: "gift", starts_at: "2027-01-05T06:00:00Z", current_period_end: "2028-01-05T06:00:00Z", free_until: null };
  assert.equal(membershipSummary([g], false, new Date("2027-03-01T00:00:00Z")).line, "Gift membership · until Jan 5, 2028");
  assert.equal(membershipSummary([g], false, new Date("2026-12-01T00:00:00Z")).line, "Gift membership · starts Jan 5, 2027");
  const waiting = { ...g, starts_at: null, current_period_end: null };
  assert.equal(membershipSummary([waiting], false).line, "Gift membership · starts after your free trial");
  const hadTrial = { plan: "monthly", status: "canceled", source: "stripe", starts_at: "2026-01-01T00:00:00Z", current_period_end: "2026-07-01T00:00:00Z", free_until: null };
  assert.equal(membershipSummary([waiting, hadTrial], false).line, "Gift membership · starts when the Flock opens", "they've had their trial");
  assert.equal(membershipSummary([{ ...g, source: "manual", plan: "comp", starts_at: "2026-10-01T00:00:00Z", current_period_end: null }], false).line, "Complimentary membership");
  // A canceled membership says the day it ends, on the website and in the apps.
  const canceled = { plan: "crew_annual", status: "trialing", source: "stripe", starts_at: "2027-03-01T00:00:00Z", current_period_end: "2027-03-15T02:00:00Z", free_until: null, will_renew: false };
  const midTrial = new Date("2027-03-02T00:00:00Z");
  for (const source of ["stripe", "apple", "google"]) assert.deepEqual(membershipSummary([{ ...canceled, source }], false, midTrial), { title: "Kya's Crew", line: "Ends on Mar 14, 2027" }, source);
  assert.equal(membershipSummary([{ ...canceled, status: "active" }], false, midTrial).line, "Ends on Mar 14, 2027");
  assert.equal(membershipSummary([{ ...canceled, will_renew: true }], false, midTrial).line, "Free trial until Mar 15, 2027");
  assert.equal(isWebMembershipEnding([canceled]), true);
  assert.equal(isWebMembershipEnding([{ ...canceled, source: "apple" }]), false);
  // A gift besides a paid membership.
  const paying = { ...canceled, plan: "monthly", status: "trialing", will_renew: true };
  const besides = { plan: "annual", status: "active", source: "gift", starts_at: "2027-03-01T05:00:00Z", current_period_end: "2027-09-01T04:00:00Z", free_until: null };
  assert.equal(membershipSummary([paying, besides], false, new Date("2027-02-01T12:00:00Z")).line, "Free until Sep 1, 2027");
  assert.equal(membershipSummary([paying, besides], false, new Date("2027-03-10T12:00:00Z")).line, "Covered by your gift until Sep 1, 2027");
  assert.deepEqual(membershipSummary([{ ...paying, status: "paused" }, besides], false, new Date("2027-03-10T12:00:00Z")), { title: "Gift membership", line: "Covered by your gift until Sep 1, 2027" });
  assert.equal(membershipSummary([], true).title, "Admin access");
  assert.equal(membershipSummary([], false).line, "No membership yet");
  const refunded = { ...g, status: "canceled", current_period_end: "2027-02-01T00:00:00Z" };
  assert.equal(membershipSummary([refunded], false, new Date("2027-03-01T00:00:00Z")).line, "No membership yet");
});

// ---- Journeys (step 3) -------------------------------------------------------
const tpl = (slug: string, category: JourneyTemplate["category"], sort: number, tier: "free" | "premium" = "free"): JourneyTemplate => ({
  id: slug, slug, name: slug, category, tier, purpose: "", safety_notes: [], safeguards: [], tips: [], sort_order: sort, video_ref: null,
});
check("journeys: Pick a skill is one list in four groups, in catalog order, with no free/Flock split", () => {
  const g = groupSkills([tpl("wave", "tricks", 100, "premium"), tpl("recall", "foundations", 40), tpl("scale", "husbandry", 10),
    tpl("diet-conversion", "food", 60), tpl("nail-trims", "husbandry", 20, "premium"), tpl("spin", "tricks", 120, "premium")]);
  assert.deepEqual(g.map((x) => x.group), ["husbandry", "foundations", "food", "tricks"]);
  assert.deepEqual(g.map((x) => x.skills.map((s) => s.slug)), [["scale", "nail-trims"], ["recall"], ["diet-conversion"], ["wave", "spin"]]);
  assert.deepEqual(groupSkills([tpl("wave", "tricks", 1)]).map((x) => x.group), ["tricks"], "empty groups are left out");
  assert.deepEqual(SKILL_GROUPS, ["husbandry", "foundations", "food", "tricks"]);
});
check("journeys: the Part of the Flock sheet is about the community, with no price anywhere", () => {
  const t = ((_k: string, d: string, o?: Record<string, string>) => d.replace(/\{\{(\w+)\}\}/g, (_m, n) => o?.[n] ?? "")) as unknown as Parameters<typeof flockSheetTitle>[0];
  assert.equal(flockSheetTitle(t, "how_others"), "See how others did it");
  assert.equal(flockSheetTitle(t, "ask"), "Ask the Flock");
  const parts = readFileSync("src/components/flock/JourneyParts.tsx", "utf8");
  const sheet = parts.slice(parts.indexOf("export function FlockOnlySheet"), parts.indexOf("export function CustomLimitSheet"));
  assert.ok(!/\$\d|price|per month|a year/i.test(sheet), "no price in the sheet");
});
check("journeys: Ask the Flock on a question: community journeys show it, private ones offer sharing or the sheet", () => {
  assert.equal(askFlock("Any tips for a nervous bird?", "community", true), "community");
  assert.equal(askFlock("Any tips?", "private", true), "offer_share");
  assert.equal(askFlock("Any tips?", "private", false), "flock_sheet");
  assert.equal(askFlock("Great session today", "private", false), "none");
});
check("journeys: Your journeys lists open ones first, then finished; learned it needs no weight pause", () => {
  const rows = [
    { id: "f", status: "finished" as const, started_at: "2026-10-01T00:00:00Z", finished_at: "2026-11-01T00:00:00Z" },
    { id: "a1", status: "active" as const, started_at: "2026-11-01T00:00:00Z" },
    { id: "h", status: "happy_where_we_are" as const, started_at: "2026-09-01T00:00:00Z", finished_at: "2026-11-10T00:00:00Z" },
    { id: "p", status: "paused" as const, started_at: "2026-11-05T00:00:00Z" },
  ];
  assert.deepEqual(sortYourJourneys(rows).map((r) => r.id), ["p", "a1", "h", "f"]);
  assert.ok(isOpenJourney("active") && isOpenJourney("paused") && !isOpenJourney("finished") && !isOpenJourney("happy_where_we_are"));
  assert.equal(canFinishLearned({ status: "active", paused_reason: null }), true);
  assert.equal(canFinishLearned({ status: "paused", paused_reason: "member" }), true);
  assert.equal(canFinishLearned({ status: "paused", paused_reason: "weight_drop" }), false);
  assert.equal(canFinishLearned({ status: "finished", paused_reason: null }), false);
});
check("journeys: one custom journey at a time when there's a limit", () => {
  assert.equal(canStartCustom({ max_open_custom: 1, open_custom: 0 }), true);
  assert.equal(canStartCustom({ max_open_custom: 1, open_custom: 1 }), false);
  assert.equal(canStartCustom({ max_open_custom: null, open_custom: 7 }), true);
  assert.equal(canStartCustom(undefined), false);
});
check("journeys: only Flock members can choose the community", () => {
  assert.deepEqual(visibilityChoices({ can_share: false }), ["private"]);
  assert.deepEqual(visibilityChoices({ can_share: true }), ["community", "private"]);
  assert.equal(defaultVisibility({ can_share: true }), "community");
  assert.equal(defaultVisibility({ can_share: false }), "private");
});
check("journeys: your own skill needs only a name (up to 60) and takes a description up to 500, no steps", () => {
  assert.equal(customProblem("Bath time", ""), null);
  assert.equal(customProblem("Bath time", "Splashing in a shallow dish."), null);
  assert.equal(customProblem("  ", "Splashing"), "name");
  assert.equal(customProblem("x".repeat(60), ""), null);
  assert.equal(customProblem("x".repeat(61), ""), "name");
  assert.equal(customProblem("Bath", "y".repeat(500)), null);
  assert.equal(customProblem("Bath", "y".repeat(501)), "long");
  assert.equal(CUSTOM_NAME_MAX, 60);
  assert.equal(CUSTOM_DESCRIPTION_MAX, 500);
  const src = readFileSync("src/lib/journeys.ts", "utf8");
  assert.ok(!/CUSTOM_MIN|CUSTOM_MAX\b|MILESTONE_MAX|tooFew|tooMany/.test(src), "the step rules are gone");
});
check("journeys: your own skill named like one of the 14 suggests that skill", () => {
  const tps = [{ name: "Step up", slug: "step-up" }, { name: "High five", slug: "high-five" }, { name: "Scale training", slug: "scale-training" }];
  assert.equal(matchingSkill("Step up", tps)?.slug, "step-up");
  assert.equal(matchingSkill("  step-UP! ", tps)?.slug, "step-up");
  assert.equal(matchingSkill("high five", tps)?.slug, "high-five");
  assert.equal(matchingSkill("scale-training", tps)?.slug, "scale-training");
  assert.equal(matchingSkill("Step up onto the perch", tps), null);
  assert.equal(matchingSkill("Bath time", tps), null);
  assert.equal(matchingSkill("", tps), null);
});
check("journeys: another member's own skill is labeled Member-supplied journey, never a template or your own", () => {
  assert.equal(isMemberSupplied({ template_slug: null, is_mine: false }), true);
  assert.equal(isMemberSupplied({ template_slug: null }), true);
  assert.equal(isMemberSupplied({ template_slug: null, is_mine: true }), false);
  assert.equal(isMemberSupplied({ template_slug: "recall", is_mine: false }), false);
});
check("journeys: pronouns, possessives and the vet check line", () => {
  assert.equal(birdPronoun("Female"), "she");
  assert.equal(birdPronoun("Male"), "he");
  assert.equal(birdPronoun(null), "they");
  assert.equal(birdPronoun("Unknown"), "they");
  assert.equal(possessive("Juno"), "Juno's");
  assert.equal(possessive("Iris"), "Iris'");
  // Dutch: 's after a vowel sound, ' after a sibilant, otherwise a plain s.
  for (const [n, want] of [["Kiwi", "Kiwi's"], ["Mango", "Mango's"], ["Lola", "Lola's"], ["Sunny", "Sunny's"], ["José", "José's"],
    ["Max", "Max'"], ["Iris", "Iris'"], ["Fritz", "Fritz'"], ["Bruce", "Bruce'"], ["Pieter", "Pieters"], ["Charlie", "Charlies"], ["Anne", "Annes"], ["Echo", "Echo's"]] as const) {
    assert.equal(possessive(n, "nl"), want, n);
  }
  assert.equal(possessive("Max", "nl-NL"), "Max'");
  assert.equal(possessive("Max", "en"), "Max's", "English unchanged");
  assert.equal(vetCheckLine({ safeguards: ["Daily weigh-ins.", "The template suggests a vet check before starting."] }), "The template suggests a vet check before starting.");
  assert.equal(vetCheckLine({ safeguards: [] }), null);
});

check("journeys: after posting, a tip on hard days only", () => {
  assert.equal(wantsTip("all_in"), false);
  assert.equal(wantsTip("distracted"), true);
  assert.equal(wantsTip("not_today"), true);
});
check("journeys: no milestone question or step counts on the new screens", () => {
  const post = readFileSync("src/routes/_authenticated/flock.journeys.$journeyId.post.tsx", "utf8");
  assert.ok(!/reachMilestone|milestoneQuestion|nextMilestone|working-on/.test(post), "Post an update asks no milestone question");
  assert.ok(/vetNudgeTier\(caption/.test(post), "the vet nudge runs on every caption and question");
  const page = readFileSync("src/routes/_authenticated/flock.journeys.$journeyId.index.tsx", "utf8");
  assert.ok(!/progress-bar|next_title|card\.total/.test(page), "the journey page shows no steps");
  const browse = readFileSync("src/components/flock/JourneyBrowse.tsx", "utf8");
  assert.ok(!/card\.done|c\.done|c\.total/.test(browse), "cards and rings show no step counts");
});
check("journeys: the e2e fixture has the 1.20a skill text, and the app never marks or shares a milestone (1.20e)", () => {
  const fixture = JSON.parse(readFileSync("e2e/journey-fixture.json", "utf8")) as Record<string, any>[];
  const migration = readFileSync("supabase/migrations/20261124190000_journeys_skills_data.sql", "utf8");
  const sqlText = (t: string) => t.replace(/'/g, "''");
  for (const t of fixture) {
    for (const gone of ["done_when", "suggested_first", "typical_length", "milestones"]) assert.ok(!(gone in t), `${t.slug}: no ${gone}`);
    assert.deepEqual(t.tips, [], `${t.slug}: tips cleared`);
    assert.equal(t.review_status, "draft", `${t.slug}: draft`);
    assert.ok(migration.includes(`('${t.slug}',\n       '${sqlText(t.purpose)}'`), `${t.slug}: description matches the migration`);
    for (const line of t.safety_notes) assert.ok(migration.includes(`'${sqlText(line)}'`), `${t.slug}: safety note "${line}" is the migration's`);
    assert.ok(Array.isArray(t.history_milestones) && t.history_milestones.length > 0, `${t.slug}: old milestones kept only as history`);
  }
  const data = readFileSync("src/lib/journeyData.ts", "utf8");
  assert.ok(!/journey_reach_milestone|journey_share_milestone|journey_milestone_cards/.test(data), "no milestone writes or milestone cards");
  assert.ok(/p_custom_milestones: null/.test(data) && /p_already: null/.test(data), "journey_start is sent no milestones");
});
check("journeys: next milestone (history), days", () => {
  const ms = [{ position: 2, state: "todo" }, { position: 1, state: "already" }, { position: 3, state: "todo" }];
  assert.equal(nextMilestone(ms)?.position, 2);
  assert.equal(nextMilestone([{ position: 1, state: "reached" }]), null);
  const now = new Date("2026-11-20T12:00:00Z");
  assert.equal(journeyDay("2026-11-20T08:00:00Z", now), 1);
  assert.equal(journeyDay("2026-11-04T12:00:00Z", now), 17);
  assert.equal(journeyDays("2026-10-04T12:00:00Z", "2026-11-04T12:00:00Z"), 31);
  assert.equal(daysSince(null, now), null);
  assert.equal(daysSince("2026-11-18T12:00:00Z", now), 2);
  assert.equal(skillInSentence("Recall"), "recall");
  assert.equal(skillInSentence("Step up"), "step up");
});

// ---- Share cards (backlog 1.7) ---------------------------------------------------
check("share cards: only the household makes one; day one vs. now needs both clips", () => {
  assert.equal(canMakeJourneyCard({ kind: "moment", isMine: true }), true);
  assert.equal(canMakeJourneyCard({ kind: "finished", isMine: true }), true);
  // Someone else's journey, community or not: never (so a "Just me" one can't leak).
  for (const kind of ["moment", "finished", "compare"] as const) assert.equal(canMakeJourneyCard({ kind, isMine: false, comparePhotos: 2 }), false, kind);
  assert.equal(canMakeJourneyCard({ kind: "compare", isMine: true, comparePhotos: 1 }), false);
  assert.equal(canMakeJourneyCard({ kind: "compare", isMine: true, comparePhotos: 2 }), true);
  // The card screen has no tab bar, like the milestone and finish screens.
  assert.equal(isFlockOnboardingPath("/flock/journeys/abc/card"), true);
  assert.equal(isFlockOnboardingPath("/flock/journeys/abc/cards-and-more"), false);
});
check("share cards: post and story sizes, the mark, a plain file name", () => {
  assert.deepEqual(CARD_SIZES.post, { w: 1080, h: 1350 });
  assert.deepEqual(CARD_SIZES.story, { w: 1080, h: 1920 });
  assert.equal(CARD_MARK, "Kya & Co. · thekyaproject.com");
  assert.equal(cardFileName(["Echo", "Step up"], "post"), "echo-step-up-post.png");
  assert.equal(cardFileName([null, "Scale training"], "story"), "scale-training-story.png");
  assert.equal(cardFileName(["Zoë", "Révérence!"], "post"), "zoe-reverence-post.png");
  assert.equal(cardFileName([null, "鳥"], "post"), "journey-post.png");
});
check("share cards: everything fits on the card, in order, never overlapping", () => {
  for (const size of ["post", "story"] as const) {
    const { w: W, h: H } = CARD_SIZES[size];
    for (const titleLines of [1, 2, 3]) for (const hasDate of [true, false]) for (const hasMember of [true, false]) {
      const label = `${size} ${titleLines} lines date=${hasDate} member=${hasMember}`;
      const one = layoutJourneyCard({ kind: "moment", size, titleLines, hasDate, hasMember });
      assert.equal(one.photos.length, 1, label);
      const p = one.photos[0];
      assert.ok(p.x >= 0 && p.y >= 0 && p.x + p.w <= W && p.h > 400, label);
      assert.ok(p.y + p.h < one.eyebrowY - 40, label);
      assert.ok(one.eyebrowY < one.titleY, label);
      const lastTitle = one.titleY + (titleLines - 1) * 96;
      if (hasDate) assert.ok(one.dateY! > lastTitle, label); else assert.equal(one.dateY, null, label);
      const lastText = hasDate ? one.dateY! : lastTitle;
      if (hasMember) assert.ok(one.memberY! - 38 > lastText && one.memberY! < one.markY, label); else assert.equal(one.memberY, null, label);
      assert.ok(one.markY - 38 > lastText && one.markY <= H - 40, label);
      if (titleLines > 2) continue;
      const two = layoutJourneyCard({ kind: "compare", size, titleLines, hasDate: false, hasMember });
      assert.equal(two.photos.length, 2, label);
      const [l, r] = two.photos;
      assert.equal(l.h, r.h, label);
      assert.ok(l.x + l.w < r.x && r.x + r.w <= W, label);
      assert.ok(l.h <= Math.round(l.w * 16 / 9), label);
      assert.ok(l.y > two.titleY + (titleLines - 1) * 96, label);
      assert.ok(two.photoDatesY! > l.y + l.h && two.photoDatesY! < (two.memberY ?? two.markY) - 38, label);
    }
  }
});

// ---- Posts, comments and the vet nudge (step 4) -------------------------------------
check("post screens are full screen (no tab bar) but still behind setup", () => {
  for (const p of ["/flock/post/new", "/flock/post/abc", "/flock/post/abc/edit", "/flock/comments/journey_update/abc", "/flock/reactions/post/abc"]) {
    assert.equal(isFlockFullScreenPath(p), true, p);
    assert.equal(isFlockOnboardingPath(p), false, p);
  }
  assert.equal(isFlockFullScreenPath("/flock"), false);
  assert.equal(isFlockFullScreenPath("/flock/postcards"), false);
  assert.equal(destForPath("/flock/post/abc"), "feed");
});

check("Post to chips: Flock talk, Do good, my chapter, Start here", () => {
  assert.deepEqual(POST_SPACES, ["learn", "good", "chapter", "start"]);
});

check("vet nudge: whole phrases, any case, curly quotes, never a partial word", () => {
  const signs = ["fluffed up", "sleeping a lot", "isn't eating", "bleeding", "blood", "tail bobbing", "sitting on the cage floor"];
  assert.deepEqual(findVetSigns("Echo has been Fluffed  up and sleeping a lot since yesterday and isn\u2019t eating much.", signs),
    ["fluffed up", "sleeping a lot", "isn't eating"]);
  assert.deepEqual(findVetSigns("Kiwi is sitting on the cage floor, tail bobbing.", signs), ["tail bobbing", "sitting on the cage floor"]);
  assert.deepEqual(findVetSigns("Our bloodhound loves Kiwi.", signs), []);
  assert.deepEqual(findVetSigns("A broken feather was bleeding", signs), ["bleeding"]);
  assert.deepEqual(findVetSigns("", signs), []);
  assert.deepEqual(findVetSigns("Walnut is Echo's favorite too!", signs), []);
});

check("the Find a vet link is the AAV's public search", () => {
  assert.equal(AAV_FIND_A_VET_URL, "https://www.aav.org/page/FindAVet2");
});

check("rate limit errors name the limit; anything else is not one", () => {
  assert.equal(rateLimitKind({ message: "rate_limited", details: "comments" }), "comments");
  assert.equal(rateLimitKind({ message: "rate_limited", details: "photos" }), "photos");
  assert.equal(rateLimitKind({ message: "rate_limited" }), "posts");
  assert.equal(rateLimitKind({ message: "not found" }), null);
  assert.equal(rateLimitKind(null), null);
});

check("comments thread one level deep, oldest first, orphans dropped", () => {
  const rows = [
    { comment_id: "c3", parent_id: "c1", created_at: "2026-11-07T10:03:00Z" },
    { comment_id: "c1", parent_id: null, created_at: "2026-11-07T10:01:00Z" },
    { comment_id: "c2", parent_id: "c1", created_at: "2026-11-07T10:02:00Z" },
    { comment_id: "c4", parent_id: null, created_at: "2026-11-07T10:04:00Z" },
    { comment_id: "c5", parent_id: "gone", created_at: "2026-11-07T10:05:00Z" },
  ];
  const t = threadComments(rows);
  assert.deepEqual(t.map((x) => [x.comment.comment_id, x.replies.map((r) => r.comment_id)]), [["c1", ["c2", "c3"]], ["c4", []]]);
});

check("replying adds the first name", () => {
  assert.equal(replyPrefix("Alex R."), "@Alex ");
  assert.equal(replyPrefix(""), "");
  assert.equal(replyPrefix(null), "");
});

check("Today mixes posts and journey cards newest first; older cards wait for older posts", () => {
  const posts = [{ id: "p1", created_at: "2026-11-07T12:00:00Z" }, { id: "p2", created_at: "2026-11-07T09:00:00Z" }];
  const cards = [{ id: "m1", happened_at: "2026-11-07T10:00:00Z" }, { id: "m2", happened_at: "2026-11-06T10:00:00Z" }];
  const ids = (xs: ReturnType<typeof mergeFeed<(typeof posts)[number], (typeof cards)[number]>>) => xs.map((x) => x.item.id);
  assert.deepEqual(ids(mergeFeed(posts, cards, true)), ["p1", "m1", "p2"]);
  assert.deepEqual(ids(mergeFeed(posts, cards, false)), ["p1", "m1", "p2", "m2"]);
  assert.deepEqual(ids(mergeFeed([], cards, false)), ["m1", "m2"]);
});

// ---- Chapter events (step 5) -------------------------------------------------------------
check("event times read like the mockup, in the viewer's time zone", () => {
  const tz = "America/Chicago";
  assert.equal(shortWhen("2026-11-08T19:00:00Z", "2026-11-08T21:00:00Z", "en-US", tz), "Sun 1–3pm");
  assert.equal(shortWhen("2026-11-20T01:00:00Z", null, "en-US", tz), "Thu 7pm");
  assert.equal(shortWhen("2026-12-06T16:00:00Z", "2026-12-06T18:30:00Z", "en-US", tz), "Sun 10am–12:30pm");
  assert.equal(longWhen("2026-11-08T19:00:00Z", "2026-11-08T21:00:00Z", "en-US", tz), "Sunday, Nov 8 · 1–3pm");
  assert.deepEqual(dateBlock("2026-11-08T19:00:00Z", "en-US", tz), { month: "Nov", day: "8" });
});

check("who's going: two first names and the rest", () => {
  assert.deepEqual(goersLine(["Priya S.", "Alex R.", "Sam T."], 14), { first: ["Priya", "Alex"], others: 12 });
  assert.deepEqual(goersLine(["Priya S."], 1), { first: ["Priya"], others: 0 });
});

check("the calendar file: one event, UTC times, escaped text, 2-hour default", () => {
  const ics = eventIcs({ id: "e1", title: "Fall flock meetup; bring toys", starts_at: "2026-11-08T19:00:00Z", ends_at: null,
    description: "Humans only, this time.", location: "Ann Arbor District Library, Room B", url: null }, new Date("2026-11-01T00:00:00Z"));
  assert.match(ics, /^BEGIN:VCALENDAR\r\n/);
  assert.match(ics, /\r\nDTSTART:20261108T190000Z\r\n/);
  assert.match(ics, /\r\nDTEND:20261108T210000Z\r\n/);
  assert.match(ics, /\r\nSUMMARY:Fall flock meetup\\; bring toys\r\n/);
  assert.match(ics, /\r\nLOCATION:Ann Arbor District Library\\, Room B\r\n/);
  assert.match(ics, /UID:e1@thekyaproject.com/);
  assert.ok(ics.split("\r\n").every((l) => new TextEncoder().encode(l).length <= 75));
});

// ---- Members and chapter leads (step 5B) ----------------------------------------------------
check("species group into the chips (Macaws, Amazons, Cockatoos, Greys…)", () => {
  assert.equal(speciesGroup("Blue and gold macaw"), "macaws");
  assert.equal(speciesGroup("Yellow-naped Amazon"), "amazons");
  assert.equal(speciesGroup("Umbrella cockatoo"), "cockatoos");
  assert.equal(speciesGroup("Congo African grey"), "greys");
  assert.equal(speciesGroup("Timneh"), "greys");
  assert.equal(speciesGroup("Green-cheeked conure"), "conures");
  assert.equal(speciesGroup("Quaker parrot"), "quakers");
  assert.equal(speciesGroup("Monk parakeet"), "quakers");
  assert.equal(speciesGroup("Indian ringneck"), "parakeets");
  assert.equal(speciesGroup("Kakariki"), "kakariki");
  assert.equal(speciesGroup(""), null);
});

check("the Members tab: top species, search by name or species, birds line", () => {
  const m = (id: string, name: string, birds: [string, string | null][]) => ({ user_id: id, display_name: name, photo_path: null, is_founder: false, is_lead: false,
    birds: birds.map(([n, s]) => ({ name: n, species: s })) });
  const roster = [
    m("1", "Priya S.", [["Mango", "Blue and gold macaw"]]),
    m("2", "Alex R.", [["Kiwi", "Green-cheeked conure"]]),
    m("3", "Brittany K.", [["Echo", "Sun conure"], ["Kya", "Hyacinth macaw"]]),
    m("4", "Jordan L.", [["Rio", "Congo grey"]]),
  ];
  assert.deepEqual(topGroups(roster), ["conures", "macaws", "greys"]);
  assert.deepEqual(filterRoster(roster, "", "macaws").map((x) => x.user_id), ["1", "3"]);
  assert.deepEqual(filterRoster(roster, "kiwi", null).map((x) => x.user_id), ["2"]);
  assert.deepEqual(filterRoster(roster, "grey", null).map((x) => x.user_id), ["4"]);
  assert.deepEqual(filterRoster(roster, "jor", null).map((x) => x.user_id), ["4"]);
  assert.equal(birdsLine(roster[0].birds), "Mango, Blue and gold macaw");
  assert.equal(birdsLine(roster[2].birds), "Echo and Kya");
  assert.equal(birdsLine([...roster[2].birds, { name: "Pip", species: null }]), "Echo, Kya, and Pip");
});

check("Chapter tabs: Posts, Events, Resources, Members; chapter, members and event pages light no bar tab", () => {
  assert.deepEqual(CHAPTER_TABS, ["posts", "events", "resources", "members"]);
  assert.equal(destForPath("/flock/members"), null);
  assert.equal(destForPath("/flock/events/abc"), null);
});

check("Diet conversion: lories and lorikeets, eclectus, young birds, the vet reminder once the starting weight is set", () => {
  assert.ok(isNectarEater("Rainbow lorikeet") && isNectarEater("Chattering Lory") && isNectarEater("lories"));
  assert.ok(!isNectarEater("Cockatiel") && !isNectarEater(null) && !isNectarEater("Galah"));
  const now = new Date("2026-11-08T12:00:00");
  assert.ok(youngOrUnknownAge(null, now), "unknown age counts as young");
  assert.ok(youngOrUnknownAge("2026-03-01", now));
  assert.ok(!youngOrUnknownAge("2025-11-07", now));
  assert.ok(youngOrUnknownAge("2025-11-09", now), "a day short of a year");
  assert.ok(isEclectus("Eclectus") && isEclectus("Red-sided eclectus"));
  assert.ok(!isEclectus(null) && !isEclectus("Cockatiel"), "unknown species: no species alert");
  const j = { vet_check: "will_call" as const, vet_remind_after: null, status: "active" };
  assert.ok(showVetReminder(j, true, now), "I'll call, once the starting weight is set");
  assert.ok(!showVetReminder(j, false, now), "not during the starting week");
  assert.ok(!showVetReminder({ ...j, vet_check: "talked" }, true, now), "not after they've talked");
  assert.ok(!showVetReminder({ ...j, vet_check: null }, true, now), "not without an answer");
  assert.ok(!showVetReminder({ ...j, vet_remind_after: "2026-11-10T00:00:00Z" }, true, now), "remind me later");
  assert.ok(showVetReminder({ ...j, vet_remind_after: "2026-11-01T00:00:00Z" }, true, now), "back after the snooze");
  assert.ok(!showVetReminder({ ...j, status: "paused" }, true, now));
});

check("Diet conversion's weight line: the average of the last 3 counted weigh-ins", () => {
  const c = (grams: number, counted = true) => ({ grams, counted });
  assert.deepEqual(rollingAverage([c(400), c(398), c(396), c(390)]), [400, 399, 398, 394.7]);
  assert.deepEqual(rollingAverage([c(400), c(360, false), c(398), c(399)]), [400, null, 399, 399]);
  assert.deepEqual(rollingAverage([]), []);
});

check("the vet nudge's tiers: urgent wins when both match; none for ordinary posts", () => {
  // A slice of the real lists (20261108180000_flock_vet_nudge_tighten.sql),
  // including the phrases next to each everyday trap.
  const today = ["fluffed up and sleeping", "fluffed up all day", "sleeping on the bottom", "sleeping a lot", "bleeding", "tail bobbing"];
  const urgent = ["won't stop bleeding", "ate avocado", "got into avocado", "ate chocolate", "drank alcohol", "had caffeine", "teflon fumes",
    "ptfe fumes", "pan fumes", "fumes", "smoke inhalation", "breathed smoke", "house fire", "heavy metal poisoning", "zinc poisoning",
    "chewed zinc", "got burned", "has a burn", "hard fall"];
  const signs = [...today.map((phrase) => ({ phrase, tier: "today" as const })), ...urgent.map((phrase) => ({ phrase, tier: "urgent" as const }))];
  assert.equal(vetNudgeTier("Echo has been fluffed up all day.", signs), "today");
  assert.equal(vetNudgeTier("His nail won\u2019t stop bleeding", signs), "urgent", "urgent, with today's 'bleeding' also matching");
  assert.equal(vetNudgeTier("We tried a new foraging toy!", signs), null);
  // Everyday posts: no card.
  for (const t of ["We got rid of our nonstick pans", "Is avocado safe for parrots?", "Smoky loves his bath, all fluffed up",
    "Our smoke detector went off and scared her", "Music time: Kiwi loves heavy metal", "Use alcohol-free wipes", "That's a burning question"]) {
    assert.equal(vetNudgeTier(t, signs), null, t);
  }
  // Emergencies: urgent, whatever the case.
  for (const t of ["Echo ate avocado off my plate", "the pan overheated and there were teflon fumes", "Kiwi got burned on the stove", "KIWI GOT BURNED"]) {
    assert.equal(vetNudgeTier(t, signs), "urgent", t);
  }
  // Whole words and phrases only; a hyphenated word is one word.
  assert.deepEqual(findVetSigns("That's a burning question", ["a burn", "burn"]), []);
  assert.deepEqual(findVetSigns("Kiwi has a burn on her foot", ["a burn"]), ["a burn"]);
  assert.deepEqual(findVetSigns("Use alcohol-free wipes", ["alcohol"]), []);
  assert.deepEqual(findVetSigns("He drank alcohol. Help!", ["drank alcohol"]), ["drank alcohol"]);
  assert.deepEqual(findVetSigns("chocolatey brown feathers", ["chocolate"]), []);
  assert.equal(vetNudgeTier("anything", []), null);
});

check("journey clips: processing, then still processing after two minutes, failed, ready; never the player's own error", () => {
  const base = { loading: false, playerFailed: false, processingSince: 1_000, now: 1_000, budgetMs: 120_000 };
  assert.equal(clipPhase({ ...base, status: undefined, loading: true }), "loading");
  assert.equal(clipPhase({ ...base, status: undefined }), "failed", "a clip the server didn't return can't be played");
  assert.equal(clipPhase({ ...base, status: "processing" }), "processing");
  assert.equal(clipPhase({ ...base, status: "processing", now: 1_000 + 119_000 }), "processing");
  assert.equal(clipPhase({ ...base, status: "processing", now: 1_000 + 120_000 }), "stalled");
  assert.equal(clipPhase({ ...base, status: "processing", processingSince: undefined, now: 999_999 }), "processing");
  assert.equal(clipPhase({ ...base, status: "failed" }), "failed");
  assert.equal(clipPhase({ ...base, status: "ready" }), "ready");
  assert.equal(clipPhase({ ...base, status: "ready", playerFailed: true }), "failed");
});

check("photos at their own shape: 4:5 to 1.91:1, never cropped inside, tall ones keep their top", () => {
  const near = (a: number, b: number) => Math.abs(a - b) < 1e-9;
  let f = photoFrame({ width: 1200, height: 900 });
  assert.ok(near(f.ratio, 4 / 3) && !f.cropped);
  f = photoFrame({ width: 800, height: 1000 });
  assert.ok(near(f.ratio, 0.8) && !f.cropped, "exactly 4:5 isn't cropped");
  f = photoFrame({ width: 900, height: 1600 });
  assert.ok(near(f.ratio, TALLEST) && f.cropped && f.position === "50% 20%", "a tall phone photo: 4:5, top kept");
  f = photoFrame({ width: 3000, height: 1000 });
  assert.ok(near(f.ratio, WIDEST) && f.cropped && f.position === "50% 50%", "a panorama: 1.91:1, centred");
  f = photoFrame({ width: 1910, height: 1000 });
  assert.ok(near(f.ratio, 1.91) && !f.cropped);
  f = photoFrame(null);
  assert.ok(near(f.ratio, 4 / 3) && !f.cropped, "unknown size: 4:3 until it loads");
  // A JPEG's size from its first bytes (SOF0 after an APP0 segment).
  const app0 = [0xff, 0xe0, 0x00, 0x10, ...Array(14).fill(0)];
  const sof0 = [0xff, 0xc0, 0x00, 0x11, 0x08, 0x06, 0x40, 0x03, 0x84, 0x03, 0x01, 0x22, 0x00, 0x02, 0x11, 0x01, 0x03, 0x11, 0x01];
  assert.deepEqual(jpegSize(new Uint8Array([0xff, 0xd8, ...app0, ...sof0])), { width: 900, height: 1600 });
  assert.equal(jpegSize(new Uint8Array([0x89, 0x50, 0x4e, 0x47])), null, "not a JPEG");
});

check("blocking menus: Block on someone else's things only", () => {
  const tt = ((k: string, d: string, o?: Record<string, string>) => d.replace("{{name}}", o?.name ?? "")) as unknown as Parameters<typeof blockActions>[0];
  const noop = () => undefined;
  const a = blockActions(tt, { authorId: "u2", myId: "u1", name: "Alex R.", onBlock: noop });
  assert.deepEqual(a.map((x) => [x.key, x.label]), [["block", "Block Alex R."]]);
  assert.deepEqual(blockActions(tt, { authorId: "u1", myId: "u1", name: "Me", onBlock: noop }), [], "never on your own things");
  assert.deepEqual(blockActions(tt, { authorId: null, myId: "u1", name: "x", onBlock: noop }), [], "never without an author");
  assert.equal(blockName(tt, "  "), "this member");
  assert.equal(blockName(tt, null), "this member");
  assert.equal(blockName(tt, "Priya S."), "Priya S.");
});

check("flagging: the flag sheet's reasons match the database's, and old reasons still have names", () => {
  assert.deepEqual(FLAG_REASONS, ["harmful", "care_standards", "spam", "other"]);
  const sql = readFileSync("supabase/migrations/20261128220000_flock_flag_reasons.sql", "utf8");
  for (const r of FLAG_REASONS) assert.ok(sql.includes(`'${r}'`), `migration accepts ${r}`);
  assert.ok(/check \(reason in \('unkind', 'unsafe', 'spam', 'other', 'harmful', 'care_standards'\)\)/.test(sql), "old reasons stay valid");
  const tt = ((k: string, d: string, o?: Record<string, string>) => d.replace("{{name}}", o?.name ?? "")) as unknown as Parameters<typeof reasonLabel>[0];
  assert.deepEqual(FLAG_REASONS.map((r) => reasonLabel(tt, r)), ["Harmful or unkind", "Goes against Kya care standards", "Spam or selling", "Something else"]);
  assert.equal(reasonLabel(tt, "unsafe"), "Unsafe advice for birds");
  // One sheet: nothing uses the old report menu.
  assert.ok(!existsSync("src/components/flock/ReportSheet.tsx"));
  for (const f of ["src/components/flock/PostFeed.tsx", "src/components/flock/CommentThread.tsx", "src/routes/_authenticated/flock.journeys.$journeyId.index.tsx"]) {
    const src = readFileSync(f, "utf8");
    assert.ok(src.includes("ContentOptionsSheet") && !src.includes("Block and report"), `${f} uses the options sheet`);
  }
});

check("founding members page: a spot shows as #n", () => {
  assert.equal(spotLabel(1), "#1");
  assert.equal(spotLabel(50), "#50");
  assert.equal(spotLabel(7.0), "#7");
});


check("the Flock's days: Month Day, Year in Eastern time", () => {
  // Midnight Eastern is still the same day (04:00 UTC in summer, 05:00 in winter).
  assert.equal(formatFlockDay("2027-09-01T04:00:00Z"), "September 1, 2027");
  assert.equal(formatFlockDay("2028-01-10T05:00:00Z"), "January 10, 2028");
});

check("founding page: a free trial, never a free season, and a paused membership keeps the price", () => {
  const en = readFileSync("src/locales/en.jsonc", "utf8");
  const page = readFileSync("src/routes/founding.tsx", "utf8");
  const line = (k: string) => {
    const m = en.match(new RegExp(`"founding\\.${k}": "([^"]*)"`));
    assert.ok(m, `${k} in en.jsonc`);
    assert.ok(page.includes(`t("founding.${k}", "${m![1]}"`), `${k}: founding.tsx fallback matches en.jsonc`);
    return m![1];
  };
  for (const k of ["locked", "next", "fullBody", "fullOpenBody", "metaDescription"]) assert.match(line(k), /starts with a free trial/, k);
  for (const k of ["locked", "nextPrice"]) assert.ok(line(k).includes("If your membership pauses, your price waits for you. It ends only if your membership is canceled and runs out."), k);
  assert.doesNotMatch(page, /free for everyone|getting started|price ends with it/);
  // P3: the full box follows the real opening day, not a constant.
  assert.ok(page.includes("foundingClosedCase(dates.opensAt)"), "founding page passes the stored opening day");
});

check("public dates: read on the server with the service role, never from the browser", () => {
  const fn = readFileSync("src/lib/flockDates.functions.ts", "utf8");
  assert.ok(fn.includes("createServerFn") && fn.includes('supabaseAdmin.rpc("flock_public_dates")'), "server function, service role");
  const hook = readFileSync("src/lib/useFlockPublicDates.ts", "utf8");
  assert.ok(!/supabase\.rpc|from "@\/integrations\/supabase\/client"/.test(hook), "the hook never calls the database directly");
  // Only the public pages use it; the care app never does.
  for (const f of ["src/routes/_authenticated/dashboard.tsx", "src/routes/_authenticated/route.tsx", "src/routes/__root.tsx"]) {
    assert.ok(!readFileSync(f, "utf8").includes("useFlockPublicDates"), `${f} doesn't read the Flock dates`);
  }
});

check("join: the guidelines version matches the database's", () => {
  const sql = readFileSync("supabase/migrations/20261122100000_flock_open_to_members.sql", "utf8");
  const m = sql.match(/create or replace function private\.flock_guidelines_version\(\)[\s\S]*?select '([^']+)'::text/);
  assert.ok(m, "version function in the migration");
  assert.equal(m![1], FLOCK_GUIDELINES_VERSION);
});

check("guidelines: the walk-through version matches current_guidelines_version()", () => {
  // The newest migration that sets it (2: the words on pausing and removing, backlog 2.14).
  const sql = readFileSync("supabase/migrations/20261224210000_flock_pause_remove.sql", "utf8");
  const m = sql.match(/create or replace function public\.current_guidelines_version\(\)[\s\S]*?as \$\$ select (\d+); \$\$/);
  assert.ok(m, "version function in the migration");
  assert.equal(Number(m![1]), GUIDELINES_VERSION);
  assert.equal(GUIDELINES_VERSION, 2);
});

check("guidelines: the walk-through's copy, the six promises and the full text's sections, in order", () => {
  const tt = ((k: string, d: string, o?: Record<string, string | number>) => d.replace(/\{\{(\w+)\}\}/g, (_, n) => String(o?.[n] ?? ""))) as unknown as Parameters<typeof promises>[0];
  const one = walkthroughScreen1(tt);
  assert.equal(one.title, "Welcome to the Flock");
  assert.deepEqual(one.communities.map((c) => c.label), ["Researchers", "Conservationists", "Parrot owners"]);
  assert.deepEqual(one.advocate.map((a) => a.title), ["A varied, fresh diet", "Fully flighted birds", "Good husbandry", "Positive reinforcement training"]);
  assert.equal(one.tableTitle, "Most importantly, we're building a bigger table");
  assert.deepEqual(walkthroughScreen2(tt).rows.map((r) => r.title), [
    "We give feedback only when it's asked for", "We flag it instead of calling it out", "Health questions go to your vet", "What you share stays here",
  ]);
  assert.equal(walkthroughScreen3(tt).agree, "I agree, take me to the Flock");
  assert.deepEqual(promises(tt), [
    "I'll be kind, and I'll give feedback only when someone asks for it.",
    "I'll flag anything that worries me instead of calling someone out.",
    "I'll follow science-based care and positive reinforcement training when I share.",
    "I'll take health questions to an avian vet.",
    "I won't sell, trade, or breed birds here.",
    "I understand that harassment and harmful content mean removal from the Flock.",
  ]);
  assert.deepEqual(fullGuidelines(tt).map((s) => s.title), ["What we believe", "How the Flock works", "How we treat each other", "The rules"]);
  const rules = fullGuidelines(tt).find((s) => s.key === "rules")!;
  const list = rules.blocks.find((b) => b.kind === "list") as { items: string[] };
  assert.equal(list.items.length, 9);
  assert.equal(list.items[8], "Members must be 18 or older.");
  const q = questionsLine(tt);
  assert.equal(`${q.before}${FLOCK_CONTACT_EMAIL}${q.after}`, "Questions? Write to brittany@thekyaproject.com");
  assert.equal(contactLine(tt).body, `Email the Kya team at ${FLOCK_CONTACT_EMAIL}.`);
  assert.equal(FLOCK_CONTACT_EMAIL, "brittany@thekyaproject.com");
});

check("guidelines: the walk-through gate comes first, and only it and the full guidelines are open before agreeing", () => {
  assert.ok(isWalkthroughPath("/flock/agree") && isWalkthroughPath("/flock/guidelines"));
  assert.ok(!isWalkthroughPath("/flock") && !isWalkthroughPath("/flock/join") && !isWalkthroughPath("/flock/agreement") && !isWalkthroughPath("/flock/library"));
  const layout = readFileSync("src/routes/_authenticated/flock.tsx", "utf8");
  const enabled = layout.indexOf("fetchQuery(FLOCK_ENABLED_QUERY)");
  const agreed = layout.indexOf("fetchQuery(GUIDELINES_AGREED_QUERY)");
  const access = layout.indexOf("fetchQuery(FLOCK_ACCESS_QUERY)");
  assert.ok(enabled > 0 && agreed > enabled && access > agreed, "flock_enabled(), then the guidelines, then the join step");
  // The gate loads with the app: it carries the version number, never the text.
  assert.ok(!/from "\.\/content"/.test(readFileSync("src/flock/guidelines/agreement.ts", "utf8")), "the gate doesn't import the guidelines' text");
  assert.ok(!readFileSync("src/routes/_authenticated/flock.agree.tsx", "utf8").includes("guidelines/content"), "the walk-through route's options don't either");
  // Shared code never imports the walk-through.
  for (const f of ["src/routes/_authenticated/route.tsx", "src/routes/__root.tsx", "src/components/OwnerTabBar.tsx", "src/lib/flock.ts"]) {
    if (existsSync(f)) assert.ok(!readFileSync(f, "utf8").includes("flock/guidelines/"), `${f} doesn't import the walk-through`);
  }
});

check("guidelines: one agreement, the walk-through's; the join step has no checkbox of its own", () => {
  const join = readFileSync("src/routes/_authenticated/flock.join.tsx", "utf8");
  assert.ok(!join.includes("join-agree") && !join.includes("FlockGuidelinesText"), "no guidelines checkbox or text on the join step");
  assert.ok(join.includes("join-adult") && join.includes('to="/flock/guidelines"'), "18+ stays, with a link to the guidelines");
  const sql = readFileSync("supabase/migrations/20261128210000_flock_join_uses_walkthrough.sql", "utf8");
  const fn = sql.slice(sql.indexOf("create or replace function private.flock_agreed"));
  assert.ok(/public\.flock_agreements/.test(fn) && /public\.flock_guideline_agreements/.test(fn) && /current_guidelines_version\(\)/.test(fn), "joining needs the join record and the walk-through");
  assert.equal(FLOCK_GUIDELINES_VERSION, "2026-12", "the join record's version is frozen");
});

check("the walk-through remembers the rescue form and a join link, and nothing else", () => {
  assert.equal(walkthroughNext("/flock/rescue", ""), "/flock/rescue");
  assert.equal(walkthroughNext("/flock/rescue", "?code=BIRDS"), "/flock/rescue?code=BIRDS");
  assert.equal(walkthroughNext("/flock/join", "?source=founding&plan=monthly"), "/flock/join?source=founding&plan=monthly");
  for (const p of ["/flock/join", "/flock", "/flock/library", "/flock/agree"]) assert.equal(walkthroughNext(p, ""), undefined, p);
  // It's in the address, so anyone can write one: only these two pages, never another site.
  for (const bad of ["https://example.com", "//example.com/flock/rescue", "/flock/rescue/../../admin", "/flock/rescued", "/flock/rescue\n//x", "/flock/rescue?a=" + "x".repeat(300), 3, null, undefined]) {
    assert.equal(cleanWalkthroughNext(bad), undefined, String(bad));
  }
});

check("a founder's confirmation: a button exactly when the join page would let them join", () => {
  const a: FlockAccess = { member_now: false, has_membership: false, agreed: false, is_admin: false, guidelines_version: FLOCK_GUIDELINES_VERSION, opens_at: "2099-01-05T06:00:00Z", season_ends_at: null };
  const before = new Date("2099-01-01T00:00:00Z"), after = new Date("2099-02-01T00:00:00Z");
  const on = { enabled: true }, off = { enabled: false };
  assert.equal(foundingDoor(null, on, after), "closed", "not open to them, or couldn't tell");
  assert.equal(foundingDoor(a, on, before), "open", "opening day ahead, but the join page lets them in now (staging, Dec 2026)");
  assert.equal(foundingDoor(a, on, after), "open");
  assert.equal(foundingDoor({ ...a, agreed: true }, on, before), "open", "chapter chosen, membership not started");
  assert.equal(foundingDoor(a, off, after), "closed", "no membership to start: the join page says it isn't open yet");
  assert.equal(foundingDoor(a, null, before), "open", "billing couldn't be read: the join page explains");
  assert.equal(foundingDoor({ ...a, is_admin: true, opens_at: null }, on, before), "open", "admins use it before opening");
  assert.equal(foundingDoor({ ...a, member_now: true, has_membership: true, agreed: true }, off, after), "member");
  assert.equal(foundingDoor({ ...a, member_now: true, has_membership: true }, off, after), "open", "a member who hasn't chosen a chapter goes in without paying");
  assert.equal(foundingDoor({ ...a, agreed: true, has_membership: true }, on, before), "closed", "joined, and waiting for opening day");
  // The two pages can't disagree about anyone.
  for (const agreed of [true, false]) for (const has_membership of [true, false]) for (const member_now of [true, false]) for (const billing of [on, off]) for (const now of [before, after]) {
    const x = { ...a, agreed, has_membership, member_now };
    const joinPageStops = isWaitingForOpening(x, now) || (isChoosing(x) && membershipsClosed(billing));
    if (joinPageStops) assert.equal(foundingDoor(x, billing, now), "closed", JSON.stringify({ x, billing, now }));
  }
});

check("join: who the /flock layout lets in", () => {
  const base: FlockAccess = { member_now: false, has_membership: false, agreed: false, is_admin: false, guidelines_version: FLOCK_GUIDELINES_VERSION, opens_at: null, season_ends_at: null };
  assert.equal(joinRedirect(null, "/flock"), "/dashboard", "status unreadable: fails closed");
  assert.equal(joinRedirect(base, "/flock"), "/flock/join", "not joined: the join step");
  assert.equal(joinRedirect(base, "/flock/join"), null);
  assert.equal(joinRedirect(base, "/flock/guidelines"), null, "the guidelines can be read before joining");
  assert.equal(joinRedirect(base, "/flock/library"), "/flock/join");
  assert.equal(joinRedirect({ ...base, has_membership: true, member_now: true }, "/flock"), "/flock/join", "a founder or member who hasn't agreed yet");
  assert.equal(joinRedirect({ ...base, agreed: true, has_membership: true }, "/flock"), "/flock/join", "joined before opening day: waits");
  assert.equal(joinRedirect({ ...base, agreed: true, has_membership: true, member_now: true }, "/flock"), null);
  assert.equal(joinRedirect({ ...base, is_admin: true, member_now: true }, "/flock"), null, "admins are never held at the door");
  // After joining: in, the waiting screen, or Membership and billing.
  assert.equal(afterJoin({ ...base, agreed: true, has_membership: true, member_now: true }), "/flock");
  const early = { ...base, agreed: true, has_membership: true, opens_at: "2027-03-02T05:00:00Z" };
  const before = new Date("2027-03-01T12:00:00Z"), after = new Date("2027-03-03T12:00:00Z");
  assert.ok(isWaitingForOpening(early, before));
  assert.equal(afterJoin(early, before), null, "starts on opening day: stays on the waiting screen");
  assert.ok(!isWaitingForOpening(early, after), "the Flock is open and their gift starts later: not told it opens on a past day");
  assert.equal(afterJoin(early, after), "/flock/you/membership");
  const paused = { ...base, agreed: true };
  assert.ok(!isWaitingForOpening(paused));
  assert.equal(afterJoin(paused), "/flock/you/membership", "paused: no membership that counts, adds a card");
  assert.equal(afterJoin(null), "/flock/you/membership", "status unreadable: never says you're in");
  assert.ok(isJoinPath("/flock/join") && !isJoinPath("/flock/joiner") && !isJoinPath("/flock"));
});

check("join: database refusals map to what the screen says", () => {
  assert.equal(joinErrorKind({ code: "22023", message: "adult_required" }), "adult_required");
  assert.equal(joinErrorKind({ code: "42501", message: "the Flock isn't open to you yet" }), "closed");
  assert.equal(joinErrorKind(new Error("offline")), "other");
});

check("review queue: each item names where it lives", () => {
  const base: QueueItem = {
    item_type: "report", subject_type: "post", subject_id: "s1", author_id: "a1", author_name: "Alex R.", author_region: "Great Lakes",
    title: null, body: "Hi", photo_count: 0, created_at: "2026-11-22T12:00:00Z", report_count: 1, reasons: ["spam"], notes: [],
    hidden: false, removed: false, messaged_at: null, post_id: "p1", journey_id: null,
    event_starts_at: null, event_mode: null, event_kind: null, event_place: null,
  };
  const spaces = new Map([
    ["p1", { post_id: "p1", space: "learn" as const, chapter_name: null }],
    ["p2", { post_id: "p2", space: "chapter" as const, chapter_name: "Texas" }],
  ]);
  assert.deepEqual(queueItemPlace({ ...base, item_type: "good", post_id: "p9" }, undefined), { kind: "space", space: "good", chapter: null }, "Do good needs no lookup");
  assert.deepEqual(queueItemPlace(base, spaces), { kind: "space", space: "learn", chapter: null });
  assert.deepEqual(queueItemPlace({ ...base, subject_type: "comment", post_id: "p2" }, spaces), { kind: "space", space: "chapter", chapter: "Texas" }, "a comment: its post's space");
  assert.equal(queueItemPlace({ ...base, post_id: "p3" }, spaces), null, "not loaded yet: nothing rather than a guess");
  assert.equal(queueItemPlace(base, undefined), null);
  assert.deepEqual(queueItemPlace({ ...base, subject_type: "journey_update", post_id: null, journey_id: "j1" }, spaces), { kind: "journeys" });
  assert.deepEqual(queueItemPlace({ ...base, item_type: "event", subject_type: "event", post_id: null }, spaces), { kind: "chapter", chapter: "Great Lakes" }, "events: their chapter");
  assert.equal(queueItemPlace({ ...base, item_type: "event", subject_type: "event", post_id: null, author_region: null }, spaces), null);
});

check("chapter resources: three groups in order, each in the managers' order", () => {
  assert.deepEqual(PLACE_KINDS, ["vet", "rescue", "shop"], "Avian vets, Rescues, Shops and services");
  const p = (id: string, kind: Place["kind"], position: number): Place => ({
    place_id: id, region_slug: "great-lakes", kind, name: id, area: null, phone: null, website: null, note: null, position, updated_at: "2026-11-22T12:00:00Z",
  });
  const groups = groupPlaces([p("shop1", "shop", 1), p("vet2", "vet", 2), p("vet1", "vet", 1)]);
  assert.deepEqual(groups.map((g) => g.kind), ["vet", "rescue", "shop"]);
  assert.deepEqual(groups.map((g) => g.places.map((x) => x.place_id)), [["vet1", "vet2"], [], ["shop1"]], "an empty group is still there, to invite a suggestion");
  assert.ok(QUEUE_FILTERS.includes("places"), "the review queue has a Places filter");
});

check("chapter resources: phone and website links are safe and tappable", () => {
  assert.equal(telHref("(260) 555-0100"), "tel:2605550100");
  assert.equal(telHref("+31 20 555 0100"), "tel:+31205550100");
  assert.equal(telHref("  "), null);
  assert.equal(telHref(null), null);
  assert.equal(telHref("n/a"), null);
  assert.equal(websiteHref("lakeshorebirds.example.com"), "https://lakeshorebirds.example.com/");
  assert.equal(websiteHref("http://northside.example.com/vets"), "http://northside.example.com/vets");
  assert.equal(websiteHref("HTTPS://Example.com"), "https://example.com/");
  assert.equal(websiteHref("javascript:alert(1)"), null, "never a script link");
  assert.equal(websiteHref("mailto:vet@example.com"), null);
  assert.equal(websiteHref(""), null);
  assert.equal(websiteHref("not a url at all"), null);
  // The same limits as the table's checks (20261123140000_flock_chapter_places.sql).
  const sql = readFileSync("supabase/migrations/20261123140000_flock_chapter_places.sql", "utf8");
  for (const [field, max] of Object.entries(PLACE_LIMITS)) {
    assert.ok(new RegExp(`\\b${field}\\b[^\\n]*length\\(${field === "name" ? "btrim\\(name\\)\\) between 1 and" : field + "\\) <="} ${max}\\b`).test(sql), `${field} limit ${max} matches the table`);
  }
});

check("chapter resources: when a listing was last updated", () => {
  const now = new Date("2026-11-23T12:00:00");
  assert.equal(updatedDay("2026-11-22T15:00:00", "en-US", now), "Nov 22");
  assert.equal(updatedDay("2025-10-30T15:00:00", "en-US", now), "Oct 30, 2025");
});

check("votes: rows are cleaned, and only the server's results are shown", () => {
  const v = cleanVote({
    vote_id: "v1", question: "Where should this quarter's donation go?", audience: "nonsense", state: "weird", closes_at: "2026-12-15T20:00:00Z",
    voters: "31", my_choice: null,
    choices: [{ choice_id: "a", name: "The Macaw Society", percent: 52, share: 46, from_votes: 36, votes: null, top: true }, { choice_id: "b", name: "Armonía", percent: "15", share: "20", top: "true" }, "junk"],
  });
  assert.equal(v.audience, "members");
  assert.equal(v.state, "closed", "an unknown state never shows as open");
  assert.equal(v.voters, 31);
  assert.equal(v.choices.length, 3);
  assert.equal(v.choices[1].percent, null, "a percent only when the server sends a number");
  assert.equal(v.choices[1].share, null, "a share only when the server sends a number");
  assert.equal(v.choices[1].top, false);
  assert.equal(v.choices[0].from_votes, 36);
  assert.deepEqual(topNames(v), ["The Macaw Society"]);
  assert.deepEqual(cleanVote({ choices: "x" }).choices, []);
});

check("votes: Today shows open votes; Do good also shows recent results", () => {
  const mk = (id: string, state: Vote["state"]) => cleanVote({ vote_id: id, state, choices: [] });
  const all = [mk("open", "open"), mk("closed", "closed"), mk("draft", "draft")];
  assert.deepEqual(votesFor(all, "today").map((v) => v.vote_id), ["open"]);
  assert.deepEqual(votesFor(all, "good").map((v) => v.vote_id), ["open", "closed"]);
  // A founders-only tie names every top choice.
  assert.deepEqual(topNames({ choices: [{ name: "A", top: true }, { name: "B", top: true }, { name: "C", top: false }] as Vote["choices"] }), ["A", "B"]);
});

check("votes: results are ordered by share, and each choice keeps its color", () => {
  const ranked = rankedChoices({ choices: [
    { choice_id: "a", share: 33, percent: 33 }, { choice_id: "b", share: 44, percent: 48 }, { choice_id: "c", share: 23, percent: 19 },
  ] as Vote["choices"] });
  assert.deepEqual(ranked.map((c) => c.choice_id), ["b", "a", "c"]);
  assert.deepEqual(ranked.map((c) => c.index), [1, 0, 2]);
  // Founders-only votes have no share, so they order by percent.
  assert.deepEqual(rankedChoices({ choices: [{ choice_id: "x", share: null, percent: 40 }, { choice_id: "y", share: null, percent: 60 }] as Vote["choices"] }).map((c) => c.choice_id), ["y", "x"]);
  // Equal choices stay in the vote's order.
  assert.deepEqual(rankedChoices({ choices: [{ choice_id: "p", share: 50, percent: 50 }, { choice_id: "q", share: 50, percent: 50 }] as Vote["choices"] }).map((c) => c.choice_id), ["p", "q"]);
  assert.equal(new Set(Array.from({ length: 8 }, (_, i) => choiceColor(i).solid)).size, 8, "eight choices, eight colors");
  assert.equal(isDonationVote({ audience: "members" }), true);
  assert.equal(isDonationVote({ audience: "founders" }), false);
  const sql = readFileSync("supabase/migrations/20261123183000_flock_votes.sql", "utf8");
  assert.ok(sql.includes(`returns integer language sql immutable set search_path = '' as $$ select ${VOTE_GUARANTEED_PCT}; $$;`), "the guarantee matches the database");
  assert.ok(!sql.includes("flock_vote_min_results"), "no minimum-votes rule");
  assert.ok(!sql.includes("too_few"), "no too-few state");
});

check("votes: what a draft needs before it opens", () => {
  const now = new Date("2026-11-23T12:00:00");
  const ch = (name: string) => ({ key: name || "k", name, blurb: "", photo_path: null });
  const ok = { question: "Which chapter first?", choices: [ch("Great Lakes"), ch("Texas")], closes_at: "2026-12-01T20:00" };
  assert.deepEqual(openProblems(ok, now), []);
  assert.deepEqual(openProblems({ ...ok, question: "  " }, now), ["question"]);
  assert.deepEqual(openProblems({ ...ok, choices: [ch("Only")] }, now), ["choices"]);
  assert.deepEqual(openProblems({ ...ok, choices: Array.from({ length: 9 }, (_, i) => ch(`C${i}`)) }, now), ["choices"]);
  assert.deepEqual(openProblems({ ...ok, choices: [ch("A"), ch(" ")] }, now), ["choiceName"]);
  assert.deepEqual(openProblems({ ...ok, closes_at: "2026-11-20T20:00" }, now), ["closes"]);
  assert.deepEqual(openProblems({ ...ok, closes_at: "" }, now), ["closes"]);
  // A new draft has two empty choices and a close date two weeks out, at 8 PM.
  const d = emptyVoteDraft(now);
  assert.equal(d.choices.length, 2);
  assert.equal(d.closes_at, "2026-12-07T20:00");
  assert.notEqual(d.choices[0].key, d.choices[1].key);
  assert.equal(toLocalInput("not a date"), "");
  assert.equal(voteDay("2026-12-15T20:00:00", "en-US", now), "Dec 15");
  assert.equal(voteDay("2027-01-05T20:00:00", "en-US", now), "Jan 5, 2027");
  // The same limits as the tables' checks (20261123183000_flock_votes.sql).
  const sql = readFileSync("supabase/migrations/20261123183000_flock_votes.sql", "utf8");
  assert.ok(sql.includes(`length(btrim(question)) between 1 and ${VOTE_LIMITS.question}`));
  assert.ok(sql.includes(`length(description) <= ${VOTE_LIMITS.description}`));
  assert.ok(sql.includes(`length(btrim(name)) between 1 and ${VOTE_LIMITS.choiceName}`));
  assert.ok(sql.includes(`length(blurb) <= ${VOTE_LIMITS.choiceBlurb}`));
  assert.ok(sql.includes(`length(announcement) <= ${VOTE_LIMITS.announcement}`));
  assert.ok(sql.includes(`jsonb_array_length(v_choices) > ${VOTE_LIMITS.maxChoices}`));
  assert.ok(sql.includes(`n < ${VOTE_LIMITS.minChoices} or n > ${VOTE_LIMITS.maxChoices}`));
});

check("badges: every badge in screen order, matching the database's list", () => {
  const rows = cleanMyBadges([
    { badge: "voice_of_the_flock", level: 1, earned_at: "2026-11-20T15:00:00Z", unseen: false, at_launch: true },
    { badge: "journey_finisher", level: 3, earned_at: "2026-11-21T15:00:00Z", unseen: true, at_launch: false },
    { badge: "made_up", level: 1 },
    { badge: "trick_star", level: 0, earned_at: "2026-11-21T15:00:00Z", unseen: true },
  ]);
  assert.deepEqual(rows.map((b) => b.badge), [...FLOCK_BADGES]);
  assert.deepEqual(rows.map((b) => b.level), [0, 3, 0, 0, 1, 0]);
  // Not earned: never unseen, never dated.
  assert.equal(rows[2].unseen, false);
  assert.equal(rows[2].earned_at, null);
  assert.equal(earnedCount(rows), 2);
  assert.deepEqual(cleanMyBadges(null).map((b) => b.level), [0, 0, 0, 0, 0, 0]);
  assert.deepEqual(cleanShownBadges([{ badge: "trick_star", level: 1 }, { badge: "first_steps", level: 1 }, { badge: "nope", level: 1 }, { badge: "good_neighbor", level: 0 }]),
    [{ badge: "first_steps", level: 1 }, { badge: "trick_star", level: 1 }]);
  assert.deepEqual(cleanShownBadges(null), []);
  const sql = readFileSync("supabase/migrations/20261124013000_flock_badges.sql", "utf8");
  assert.ok(sql.includes(`select array[${FLOCK_BADGES.map((b) => `'${b}'`).join(", ")}];`));
  assert.ok(sql.includes("when p_finished >= 10 then 10 when p_finished >= 3 then 3 when p_finished >= 1 then 1"));
  assert.deepEqual([...FINISHER_LEVELS], [1, 3, 10]);
});

check("badges: one launch celebration for history, then a card for each new one", () => {
  const b = (badge: (typeof FLOCK_BADGES)[number], level: number, unseen: boolean, at_launch: boolean) =>
    ({ badge, level, earned_at: level ? "2026-11-21T15:00:00Z" : null, unseen, at_launch });
  // History earned two or more: one "Here's what you've already earned".
  const launch = celebrationFor([b("first_steps", 1, true, true), b("journey_finisher", 3, true, true), b("trick_star", 0, false, false)]);
  assert.equal(launch?.kind, "launch");
  assert.deepEqual(launch?.badges.map((x) => x.badge), ["first_steps", "journey_finisher"]);
  // Just one from history (a newcomer who's just set up): the small card.
  assert.equal(celebrationFor([b("first_steps", 1, true, true)])?.kind, "new");
  // Earned later: a card each; seen ones never come back.
  const later = celebrationFor([b("first_steps", 1, false, true), b("journey_finisher", 10, true, false), b("voice_of_the_flock", 1, true, false)]);
  assert.equal(later?.kind, "new");
  assert.deepEqual(later?.badges.map((x) => x.badge), ["journey_finisher", "voice_of_the_flock"]);
  assert.equal(celebrationFor([b("first_steps", 1, false, true)]), null);
  assert.equal(celebrationFor([]), null);
});

check("badges: levels, names and how to earn each one", () => {
  const t = ((_k: string, d: string, o?: Record<string, unknown>) => d.replace(/\{\{(\w+)\}\}/g, (_m, n) => String(o?.[n] ?? ""))) as unknown as Parameters<typeof badgeName>[0];
  assert.equal(nextLevel("journey_finisher", 0), 1);
  assert.equal(nextLevel("journey_finisher", 1), 3);
  assert.equal(nextLevel("journey_finisher", 3), 10);
  assert.equal(nextLevel("journey_finisher", 10), null);
  assert.equal(nextLevel("trick_star", 1), null);
  assert.equal(levelLabel(t, "journey_finisher", 1), "1 journey");
  assert.equal(levelLabel(t, "journey_finisher", 3), "3 journeys");
  assert.equal(levelLabel(t, "journey_finisher", 0), null);
  assert.equal(levelLabel(t, "good_neighbor", 1), null);
  assert.equal(badgeTitle(t, "journey_finisher", 10), "Journey finisher · 10 journeys");
  assert.equal(badgeTitle(t, "voice_of_the_flock", 1), "Voice of the Flock");
  assert.equal(earnedLine(t, "journey_finisher", 1), "You finished your first journey.");
  assert.equal(earnedLine(t, "journey_finisher", 3), "You've finished 3 journeys.");
  assert.equal(howToEarn(t, "trick_star"), "Trick star: finish any tricks journey.");
  // Every badge has a name, a way to earn it and a line for earning it, and
  // none of them talks about points, rankings or health.
  for (const x of FLOCK_BADGES) {
    for (const s of [badgeName(t, x), howToEarn(t, x), earnedLine(t, x, 1)]) {
      assert.ok(s.length > 0);
      assert.ok(!/\b(points?|rank|leaderboard|weight|healthy)\b/i.test(s), s);
    }
  }
});

check("badges: Brittany's art for every badge, level and state, at both sizes", () => {
  // Journey finisher's art levels are its real levels.
  assert.deepEqual(FLOCK_ART_LEVELS.journey_finisher, [...FINISHER_LEVELS]);
  assert.equal(artLevel([1, 3, 10], 0), 1);
  assert.equal(artLevel([1, 3, 10], 5), 3);
  assert.equal(artLevel([1, 3, 10], 12), 10);
  assert.equal(flockBadgeArt("journey_finisher", 3), "/badges/flock/earned/journey-finisher-3-192.png");
  assert.equal(flockBadgeArt("journey_finisher", 0, "sm"), "/badges/flock/unearned/journey-finisher-1-64.png");
  assert.equal(flockBadgeArt("trick_star", 1), "/badges/flock/earned/trick-star-192.png");
  assert.equal(careBadgeArt("steady_scale", 12), "/badges/care/earned/steady-scale-12-weeks-192.png");
  assert.equal(careBadgeArt("daily_check_in", 0), "/badges/care/unearned/daily-check-in-7-days-192.png");
  assert.equal(careBadgeArt("plan_ready", 1, "sm"), "/badges/care/earned/plan-ready-64.png");
  const files: string[] = [];
  for (const size of ["lg", "sm"] as const) {
    for (const b of FLOCK_BADGES) for (const lvl of [0, ...(FLOCK_ART_LEVELS[b] ?? [1])]) files.push(flockBadgeArt(b, lvl, size));
    for (const b of ["steady_scale", "daily_check_in", "plan_ready", "sitter_ready"] as CareBadgeId[]) {
      for (const lvl of [0, ...(CARE_ART_LEVELS[b] ?? [1])]) files.push(careBadgeArt(b, lvl, size));
    }
  }
  for (const f of files) assert.ok(existsSync(`public${f}`), `missing ${f}`);
  // 15 earned designs, plus the gray version of each badge's first level
  // (what an unearned badge shows), at two sizes. The gray higher levels are
  // stored too, unused for now.
  assert.equal(new Set(files).size, (15 + 10) * 2);
});

check("buddy pods: stages, the weekly card, waiting and refusals", () => {
  // Where a member is on the journey; anything else (a "Just me" journey's
  // null included) stays private. No progress numbers since 1.20a.
  assert.equal(podStage("working"), "working");
  assert.equal(podStage("learned"), "learned");
  assert.equal(podStage("happy"), "happy");
  assert.equal(podStage(null), null);
  assert.equal(podStage("finished"), null);
  // Ended pods stay readable but take no posts, and ask nothing weekly.
  // There's no "asking" state any more.
  assert.ok(podOpen("active"));
  assert.ok(!podOpen("closed") && !podOpen("dissolved"));
  assert.ok(!podOpen("asking" as never));
  assert.ok(showWeeklyCard({ status: "active", checked_in_this_week: false }));
  assert.ok(!showWeeklyCard({ status: "active", checked_in_this_week: true }));
  assert.ok(!showWeeklyCard({ status: "dissolved", checked_in_this_week: false }));
  // "Your pod starts when 3 members are ready. N so far."
  assert.equal(podStillNeeded(1), 2);
  assert.equal(podStillNeeded(2), 1);
  assert.equal(podStillNeeded(0), 2);
  assert.equal(podStillNeeded(4), 0);
  assert.equal(podInitial(" ana"), "A");
  assert.equal(podInitial(null), "?");
  assert.equal(podRefusal({ message: "pod_limit" }), "limit");
  assert.equal(podRefusal({ message: "pod_closed" }), "closed");
  assert.equal(podRefusal({ message: "pod_blocked" }), "blocked");
  assert.equal(podRefusal(new Error("network")), "other");
  // Anything unexpected from the database reads as a closed journey pod.
  const p = cleanPod({ pod_id: "x", kind: "nope", status: "weird", member_count: "4", asking_me: "yes" });
  assert.equal(p.kind, "journey");
  assert.equal(p.status, "closed");
  assert.equal(p.member_count, 4);
  assert.ok(!("asking_me" in p) && !("my_answer" in p));
  // No buddy groups, and an old "asking" reads as closed.
  assert.equal(cleanPod({ kind: "group", status: "active" }).kind, "journey");
  assert.equal(cleanPod({ status: "asking" }).status, "closed");
});

check("buddy pods: the app's numbers match the database's", () => {
  const sql = readFileSync("supabase/migrations/20261124070000_flock_buddy_pods.sql", "utf8");
  // The live placement rules (20261124235900 replaced flock_pod_place).
  const next = readFileSync("supabase/migrations/20261124235900_flock_pods_no_groups.sql", "utf8");
  const code = next.replace(/--.*$/gm, "");
  assert.match(code, /cardinality\(v_users\) >= 6/);
  assert.match(code, /cardinality\(v_users\) >= 3/);
  assert.match(code, /flock_pod_size\(p\.id\) between 1 and 5/);
  // No keep-going or groups left in the functions: 'group' and 'asking' only
  // in the one-off update that closes old rows and the constraint lookup.
  assert.match(code, /drop function if exists private\.flock_pod_settle\(uuid\)/);
  assert.match(code, /drop function if exists public\.flock_pod_keep_going\(uuid, boolean\)/);
  assert.ok(!/keep_going\s*=|group_since\s*<|asked_at\s*>/.test(code));
  assert.match(code, /check \(status in \('active', 'closed', 'dissolved'\)\)/);
  // "Finished" means the journey ended either way.
  assert.equal((code.match(/not in \('finished', 'happy_where_we_are'\)/g) ?? []).length, 2);
  assert.match(code, /when 'finished' then 'learned' when 'happy_where_we_are' then 'happy' else 'working'/);
  assert.equal([POD_MIN, POD_MAX, PODS_AT_ONCE].join(), "3,6,2");
  assert.match(sql, /cardinality\(v_users\) >= 6/);
  assert.match(sql, /cardinality\(v_users\) >= 3/);
  assert.match(sql, /flock_pod_size\(p\.id\) between 1 and 5/);
  assert.match(sql, /flock_pod_max\(\)\s+returns integer language sql immutable set search_path = '' as \$\$ select 2; \$\$/);
  // Pod posts never reach Today, and only the pod reads them.
  assert.match(sql, /and r\.space <> ''pod''/);
  assert.match(sql, /p\.space <> ''pod'' or private\.flock_pod_member\(p_user_id, p\.pod_id\)/);
  // No push or email for pods.
  assert.ok(!/push|brevo|email/i.test(sql.replace(/--.*$/gm, "")));
});
// ---- Challenges (backlog 1.10) ----------------------------------------------------------
console.log("challenges");
const challengeRow = {
  challenge_id: "c1", kind: "standalone", title: "Foraging week", description: null, template_slug: null, template_name: null,
  region_slug: null, region_name: null, state: "open", starts_on: "2026-12-01", ends_on: "2026-12-07", days_left: 4,
  prompts: [
    { position: 1, body: "Paper cup surprise", done: true }, { position: 2, body: "Shred a cardboard tube", done: true },
    { position: 3, body: "Hide a treat in a basket", done: true }, { position: 4, body: "Foraging box with crinkle paper", done: false },
    { position: 5, body: "Five", done: false }, { position: 6, body: "Six", done: false }, { position: 7, body: "Seven", done: false },
  ],
  member_count: 63, faces: [{ name: "A", photo_path: null }], joined: true, my_bird_id: "b1", my_bird_name: "Juno", feature_ok: false,
  my_journey_id: null, done_count: 3, total_count: 7, finished: false, wrap_up: null, pinned_post_id: null, featured_post_ids: [],
};
const ct = ((_k: string, d: string, o?: Record<string, unknown>) => d.replace(/\{\{(\w+)\}\}/g, (_m, n) => String(o?.[n] ?? ""))) as unknown as Parameters<typeof challengeEyebrow>[0];
check("challenges: rows are cleaned, and the next prompt is the first not done", () => {
  const c = cleanChallenge(challengeRow);
  assert.equal(nextPrompt(c)?.position, 4);
  assert.equal(nextPrompt({ prompts: c.prompts.map((p) => ({ ...p, done: true })) }), null);
  const odd = cleanChallenge({ kind: "nope", state: "weird", prompts: "x", faces: null, featured_post_ids: ["p1"] });
  assert.equal(odd.kind, "standalone");
  assert.equal(odd.state, "closed");
  assert.deepEqual(odd.prompts, []);
  assert.deepEqual(odd.featured_post_ids, ["p1"]);
});
check("challenges: the card and page lines match the mockup", () => {
  const c = cleanChallenge(challengeRow);
  assert.equal(challengeEyebrow(ct, c), "Challenge · 4 days left");
  assert.equal(challengeEyebrow(ct, { state: "open", days_left: 1 }), "Challenge · 1 day left");
  assert.equal(challengeEyebrow(ct, { state: "open", days_left: 0 }), "Challenge · last day");
  assert.equal(challengeSummary(ct, c), "Standalone challenge · 7 prompts · 63 members joined");
  assert.equal(challengeProgress(ct, c), "Juno · 3 of 7 done");
  // A journey challenge counts no milestones (1.20b): learned it, or still going.
  const jc = { ...c, kind: "journey" as const, template_name: "Recall", total_count: 0, done_count: 0 };
  assert.equal(challengeSummary(ct, jc), "Journey challenge · Recall · 63 members joined");
  assert.equal(challengeProgress(ct, { ...jc, finished: false }), "Juno · In progress");
  assert.equal(challengeProgress(ct, { ...jc, finished: true }), "Juno · Learned it");
  assert.equal(challengeDay("2026-12-01", "en-US"), "Dec 1");
  // No winners, prizes or rankings in anything the card says.
  for (const s of [challengeEyebrow(ct, c), challengeSummary(ct, c), challengeProgress(ct, c)]) {
    assert.ok(!/\b(win|winner|prize|rank|leaderboard|points?)\b/i.test(s), s);
  }
});
check("challenges: food templates can't be challenges", () => {
  assert.equal(challengeTemplateAllowed({ slug: "diet-conversion", category: "food" }), false);
  assert.equal(challengeTemplateAllowed({ slug: "new-foods", category: "food" }), false);
  assert.equal(challengeTemplateAllowed({ slug: "step-up", category: "husbandry" }), true);
});
check("challenges: the admin form's prompts and what scheduling needs", () => {
  assert.deepEqual(parsePrompts(" Paper cup surprise \n\n Shred a tube\n"), ["Paper cup surprise", "Shred a tube"]);
  const d = { id: null, kind: "standalone" as const, title: "", description: "", template_slug: "", prompts: [], region_slug: null, starts_on: "2026-12-07", ends_on: "2026-12-01" };
  assert.deepEqual(challengeProblems(d, "2026-11-30"), ["title", "prompts", "dates"]);
  assert.deepEqual(challengeProblems({ ...d, title: "x", prompts: ["a"], starts_on: "2026-11-29", ends_on: "2026-12-01" }, "2026-11-30"), ["past"]);
  assert.deepEqual(challengeProblems({ ...d, kind: "journey", title: "x", starts_on: "2026-12-01", ends_on: "2026-12-01" }, "2026-11-30"), ["template"]);
  assert.deepEqual(challengeProblems({ ...d, title: "x", prompts: ["a".repeat(CHALLENGE_LIMITS.prompt + 1)], starts_on: "2026-12-01", ends_on: "2026-12-02" }, "2026-11-30"), ["promptLength"]);
  assert.equal(flockTodayIso(new Date("2026-12-01T03:00:00Z")), "2026-11-30");
});
check("challenges: the database's refusals are recognised", () => {
  assert.equal(challengeError({ message: "challenge_overlap" }), "challenge_overlap");
  assert.equal(challengeError({ message: "no_food_challenges" }), "no_food_challenges");
  assert.equal(challengeError({ message: "something else" }), null);
  assert.equal(challengeError(null), null);
});
check("challenges: the migration's food rule matches the app's", () => {
  const sql = readFileSync("supabase/migrations/20261124033000_flock_challenges.sql", "utf8");
  assert.ok(sql.includes("t.slug <> 'diet-conversion' and t.category <> 'food'"));
});


// ---- Rescue partner codes (backlog 1.16) ------------------------------------------------

check("rescue codes: cleaned like the database (capitals, letters and digits)", () => {
  assert.equal(cleanRescueCode("birds and-beaks!"), "BIRDSANDBEAKS");
  assert.ok(rescueCodeLooksValid("Birds and Beaks"));
  assert.ok(!rescueCodeLooksValid("ab-c"), "under four letters");
  assert.ok(!rescueCodeLooksValid("x".repeat(31)), "over thirty");
  const sql = readFileSync("supabase/migrations/20261126130000_flock_rescue_codes.sql", "utf8");
  assert.ok(sql.includes("regexp_replace(upper(coalesce(p_code, '')), '[^A-Z0-9]', '', 'g')"), "the database cleans codes the same way");
  assert.ok(sql.includes(`'^[A-Z0-9]{${RESCUE_LIMITS.codeMin},${RESCUE_LIMITS.codeMax}}$'`), "the same length limits");
  assert.ok(sql.includes(`select ${RESCUE_MONTHS} $$`), "six months, in both places");
  assert.ok(sql.includes(`length(btrim(bird_name)) between 1 and ${RESCUE_LIMITS.birdName}`));
  assert.ok(sql.includes(`length(btrim(species)) between 1 and ${RESCUE_LIMITS.species}`));
  assert.ok(sql.includes(`length(btrim(name)) between 1 and ${RESCUE_LIMITS.partnerName}`));
});

check("rescue codes: never a payment, never seats", () => {
  const sql = readFileSync("supabase/migrations/20261126130000_flock_rescue_codes.sql", "utf8");
  assert.ok(/source <> 'rescue' or \(\s*plan = 'comp'/.test(sql), "a rescue membership is a free comp");
  assert.ok(sql.includes("free_until is null"), "with no billing start");
  assert.doesNotMatch(sql, /crew_seat|sponsor(ed|ship)_?seat|insert into public\.crew/i, "no seat counting");
  for (const f of ["src/routes/_authenticated/flock.rescue.tsx", "src/routes/_authenticated/admin.rescues.tsx", "src/components/flock/RescueParts.tsx"]) {
    // What the screen says, not the comments explaining it.
    const src = readFileSync(f, "utf8").split("\n").filter((l) => !/^\s*(\/\/|\/\*|\*)/.test(l)).join("\n");
    assert.doesNotMatch(src, /\$\s?\d|[Ss]ponsored seats|[Ss]eats/, `${f}: no prices or seats`);
  }
});

check("rescue codes: the adoption form's checks", () => {
  const ok = { birdName: "Sunny", species: "Sun conure", adoptedOn: "2026-11-15" };
  assert.equal(adoptionProblem(ok, "2026-11-26"), null);
  assert.equal(adoptionProblem({ ...ok, birdName: "  " }, "2026-11-26"), "bird_name");
  assert.equal(adoptionProblem({ ...ok, species: "" }, "2026-11-26"), "species");
  assert.equal(adoptionProblem({ ...ok, adoptedOn: "2026-11-27" }, "2026-11-26"), "adopted_on", "not in the future");
  assert.equal(adoptionProblem({ ...ok, adoptedOn: "" }, "2026-11-26"), "adopted_on");
  assert.equal(adoptionProblem(ok, "2026-11-15"), null, "today is fine");
  assert.equal(rescueToday(new Date("2026-11-27T03:00:00Z")), "2026-11-26", "today is Eastern time");
});

check("rescue codes: which screen an adopter sees", () => {
  const base: MyRescue = { redemption_id: "r", status: null, partner_name: "Birds and Beaks", bird_name: "Sunny", species: "Sun conure",
    adopted_on: "2026-11-15", created_at: null, starts_at: null, ends_at: null, seen: false, has_founding: false };
  assert.equal(rescueStep(null), "code");
  assert.equal(rescueStep({ ...base, redemption_id: null }), "code");
  assert.equal(rescueStep({ ...base, status: "pending" }), "pending");
  assert.equal(rescueStep({ ...base, status: "approved" }), "welcome");
  assert.equal(rescueStep({ ...base, status: "declined" }), "declined");
  assert.equal(rescueStep({ ...base, status: "declined", seen: true }), "code", "after seeing a decline, they can try again");
  assert.equal(rescueStep({ ...base, redemption_id: null, has_founding: true }), "founder");
  assert.equal(rescueStep({ ...base, status: "approved", has_founding: true }), "founder", "approved, then claimed a founding spot: the code isn't used");
  assert.equal(rescueStep({ ...base, status: "approved", has_founding: true, ends_at: "2028-01-01T00:00:00Z" }), "welcome", "months already added stay");
});

check("rescue codes: the form is open before joining, without the member chrome", () => {
  assert.ok(isJoinPath("/flock/rescue") && isRescuePath("/flock/rescue"));
  const base: FlockAccess = { member_now: false, has_membership: false, agreed: false, is_admin: false, guidelines_version: FLOCK_GUIDELINES_VERSION, opens_at: null, season_ends_at: null };
  assert.equal(joinRedirect(base, "/flock/rescue"), null, "not joined yet: may open the form");
  assert.equal(joinRedirect(null, "/flock/rescue"), "/dashboard");
  assert.ok(QUEUE_FILTERS.includes("rescues"), "the review queue has a Rescues filter");
});

check("rescue codes: admin helpers", () => {
  assert.equal(parseUseLimit(""), null);
  assert.equal(parseUseLimit(" 25 "), 25);
  assert.equal(parseUseLimit("0"), "bad");
  assert.equal(parseUseLimit("2.5"), "bad");
  assert.equal(rescueErrorKind({ message: "code_taken" }), "code_taken");
  assert.equal(rescueErrorKind({ message: "founder" }), "founder");
  assert.equal(adoptedLabel("2026-11-15", "en-US").startsWith("Nov 15"), true);
});

check("rescue codes: the redeem page shows the link only behind the Flock gate", () => {
  const src = readFileSync("src/routes/redeem.tsx", "utf8");
  assert.ok(src.includes("flockOpen === true &&"), "the link waits for flock_enabled()");
  assert.doesNotMatch(src, /from "@\/lib\/flockRescue"/, "shared code doesn't import Flock code");
});


check("chapter names: every stored chapter has a translation, unknown names pass through", () => {
  const sql = readFileSync("supabase/migrations/20261020180000_flock_foundation.sql", "utf8");
  const seeded = [...sql.slice(sql.indexOf("insert into public.regions")).matchAll(/\('[a-z-]+',\s+'([^']+)'/g)].map((m) => m[1]);
  assert.deepEqual([...CHAPTER_NAMES], seeded, "the same ten names as the regions table");
  const keys: string[] = [];
  const t = ((k: string, d: string) => { keys.push(k); return `<${d}>`; }) as unknown as Parameters<typeof chapterName>[0];
  for (const n of CHAPTER_NAMES) assert.equal(chapterName(t, n), `<${n}>`, n);
  assert.equal(new Set(keys).size, CHAPTER_NAMES.length, "one key each");
  assert.equal(chapterName(t, "Rocky Mountains"), "Rocky Mountains", "a new region shows as stored");
  assert.equal(chapterName(t, null), "");
  assert.equal(chapterLine("Great Lakes", ["IL", "IN"], t), "<Great Lakes> · IL · IN", "state codes stay as they are");
});

check("save a post to moments (CR8): the title, and when the box shows", () => {
  assert.equal(momentTitleFor("  Buzz stepped on the scale!  ", "Day 22"), "Buzz stepped on the scale!", "the post's title first");
  assert.equal(momentTitleFor(null, "Day 22 of scale training\nand he walked right on by himself this morning."),
    "Day 22 of scale training and he walked right on by himself", "else the body's first 60 characters, one line, whole words");
  assert.equal(momentTitleFor(null, "a".repeat(80)), "a".repeat(60), "one long word is cut at 60");
  assert.equal(MOMENT_TITLE_FROM_BODY, 60);
  assert.equal(momentTitleFor("", "🦜".repeat(70)), "🦜".repeat(60), "an emoji is never cut in half");
  assert.equal(momentTitleFor("   ", "short"), "short", "a blank title counts as none");
  const base = { editing: false, pod: false, challenge: false, birdId: "b1", ownedBirdIds: ["b1", "b2"] };
  assert.equal(offersSaveToMoments(base), true, "a new post with your own bird");
  assert.equal(offersSaveToMoments({ ...base, birdId: null }), false, "no bird attached");
  assert.equal(offersSaveToMoments({ ...base, birdId: "co-cared" }), false, "a bird you don't own");
  assert.equal(offersSaveToMoments({ ...base, editing: true }), false, "not on edit");
  assert.equal(offersSaveToMoments({ ...base, pod: true }), false, "not on pod posts");
  assert.equal(offersSaveToMoments({ ...base, challenge: true }), false, "not on challenge entries");
  assert.deepEqual([...MOMENT_POST_SPACES].sort(), ["chapter", "good", "learn", "start"], "never pod or challenge");
});

check("save a post to moments (CR8): additive column, owner-only insert as the caller", () => {
  const sql = readFileSync("supabase/migrations/20261129060000_moments_flock_post.sql", "utf8").replace(/--.*$/gm, "");
  assert.match(sql, /add column if not exists flock_post_id uuid;/);
  assert.match(sql, /create unique index if not exists moments_flock_post_idx/);
  assert.doesNotMatch(sql, /\b(drop|policy|grant|revoke|update|delete|references)\b/i, "a plain column: no policy, grant, data change or foreign key");
  const fn = readFileSync("src/lib/flockPostMoments.functions.ts", "utf8");
  assert.match(fn, /post\.author_id !== userId/, "only the post's author");
  assert.match(fn, /caller\.from\("moments"\)\.insert/, "the moment is written as the caller, so the owner-only policy decides");
  assert.doesNotMatch(fn, /admin\.from\("moments"\)/, "never written with the service role");
  assert.match(fn, /storage\.from\("journal-photos"\)/, "the photo is copied into the bird's moment storage");
  const composer = readFileSync("src/components/flock/PostCompose.tsx", "utf8");
  assert.match(composer, /useState\(true\)/, "the box starts checked");
  assert.match(composer, /noteServerFnError\(e, "flock_post_moment"\)/, "a failure records a save_errors row");
});

check("share a moment with the community (CR10): who's offered the switch, and the post's text", () => {
  const member = { is_admin: false, member_now: true };
  const base = { gateOn: true, access: member, editing: false, birdId: "b1", ownBirdIds: ["b1", "b2"], shown: new Map([["b1", true], ["b2", false]]) };
  assert.equal(offersMomentShare(base), true, "a member adding a moment for a bird they own and show");
  assert.equal(offersMomentShare({ ...base, access: { is_admin: true, member_now: false } }), true, "an admin");
  assert.equal(offersMomentShare({ ...base, gateOn: false }), false, "never while the gate is off");
  assert.equal(offersMomentShare({ ...base, gateOn: undefined }), false, "nor before it's known");
  assert.equal(offersMomentShare({ ...base, access: null }), false, "no access answer, no switch");
  assert.equal(offersMomentShare({ ...base, access: { is_admin: false, member_now: false } }), false, "not a member yet");
  assert.equal(offersMomentShare({ ...base, editing: true }), false, "never when editing a moment");
  assert.equal(offersMomentShare({ ...base, birdId: "b2" }), false, "a bird you don't show in the Flock");
  assert.equal(offersMomentShare({ ...base, birdId: "b3", shown: new Map([["b3", true]]) }), false, "a bird you don't own (co-cared)");
  assert.equal(offersMomentShare({ ...base, shown: undefined }), false, "shown choices still loading");
  assert.equal(MOMENT_SHARE_SPACE, "learn", "posts to Flock talk");
  assert.equal(momentShareBody("Echo", "  First   flight "), "Echo's First flight");
  assert.equal(momentShareBody("Iris", "Gotcha party"), "Iris' Gotcha party");
  assert.equal(momentShareBody("Max", "Eerste vlucht", "nl"), "Max' Eerste vlucht");
  assert.equal(momentShareBody("Kiwi", "Eerste vlucht", "nl"), "Kiwi's Eerste vlucht");
});

check("share a moment with the community (CR10): the copied photo loses its metadata", () => {
  const seg = (marker: number, payload: number[]) => [0xff, marker, (payload.length + 2) >> 8, (payload.length + 2) & 0xff, ...payload];
  const exif = seg(0xe1, [0x45, 0x78, 0x69, 0x66, 0, 0, 1, 2, 3]);
  const xmp = seg(0xe2, [9, 9, 9]);
  const comment = seg(0xfe, [0x68, 0x69]);
  const jfif = seg(0xe0, [0x4a, 0x46, 0x49, 0x46, 0]);
  const dqt = seg(0xdb, [0, 1, 2]);
  const sof = seg(0xc0, [8, 0, 30, 0, 40, 1, 1, 0x11, 0]);
  const scan = [0xff, 0xda, 0, 4, 1, 2, 0x12, 0xff, 0x00, 0x34, 0xff, 0xd9];
  const jpeg = new Uint8Array([0xff, 0xd8, ...jfif, ...exif, ...dqt, ...xmp, ...comment, ...sof, ...scan]);
  const out = cleanPhoto(jpeg)?.bytes;
  assert.ok(out, "a JPEG comes back");
  assert.deepEqual([...out!], [0xff, 0xd8, ...dqt, ...sof, ...scan], "EXIF, other APP segments and comments gone; tables, frame and scan kept byte for byte");
  assert.deepEqual(jpegSize(out!), { width: 40, height: 30 }, "its size still reads");
  assert.equal(cleanPhoto(new Uint8Array([0x89, 0x50, 0x4e, 0x47])), null, "not a JPEG");
  assert.equal(cleanPhoto(new Uint8Array([0xff, 0xd8, 0xff, 0xe1, 0x10, 0x00, 1])), null, "a cut-off segment");
});

check("share a moment with the community (CR10): free accounts load and fetch nothing new", () => {
  const page = readFileSync("src/routes/_authenticated/birds/$birdId.moments.tsx", "utf8");
  const flockImports = [...page.matchAll(/^import .* from "(@\/(?:lib\/flock[^"]*|components\/flock\/[^"]*))";$/gm)].map((m) => m[1]);
  assert.deepEqual(flockImports, ["@/lib/flock"], "the moments page imports only the gate helper statically");
  assert.match(page, /lazy\(\(\) => import\("@\/components\/flock\/MomentShareSwitch"\)/, "the switch is lazy-loaded");
  assert.match(page, /useQuery\(\{ \.\.\.FLOCK_ENABLED_QUERY, enabled: false \}\)/, "the gate is read from the cache, never fetched from here");
  assert.match(page, /!custom && flockOn === true && \(/, "rendered only for a new moment while the gate is on");
  assert.match(page, /const \[share, setShare\] = useState\(false\)/, "off by default");
  assert.match(page, /share && !custom \? await import\(/, "sharing code loads only when the switch is on");
  const fn = readFileSync("src/lib/flockMomentShare.functions.ts", "utf8");
  assert.match(fn, /caller\.from\("moments"\)/, "the moment is read as the caller");
  assert.match(fn, /bird\.owner_id !== userId/, "only the bird's owner");
  assert.match(fn, /caller\.rpc\("flock_post_create"/, "the post is created as the caller, so every Flock rule holds");
  assert.match(fn, /cleanPhoto/, "the copied photo carries no metadata");
  assert.match(fn, /auto_generated/, "never the automatic anchors");
  const sw = readFileSync("src/components/flock/MomentShareSwitch.tsx", "utf8");
  assert.match(sw, /noteServerFnError\(e, "flock_moment_share"\)/, "a failure records a save_errors row");
  assert.match(sw, /role="switch"/);
});

console.log("the Get the app card (CD9)");
const DAY = 24 * 60 * 60 * 1000;
check("never dismissed shows", () => {
  assert.equal(showsGetAppCard(null, 0), true);
});
check("the first Not now hides it for 30 days, then it comes back once", () => {
  assert.equal(GET_APP_SNOOZE_DAYS, 30);
  const once = nextGetAppDismissal(null, 1_000);
  assert.deepEqual(once, { count: 1, at: 1_000 });
  assert.equal(showsGetAppCard(once, 1_000), false);
  assert.equal(showsGetAppCard(once, 1_000 + 30 * DAY - 1), false);
  assert.equal(showsGetAppCard(once, 1_000 + 30 * DAY), true);
});
check("a second Not now hides it for good", () => {
  const twice = nextGetAppDismissal(nextGetAppDismissal(null, 0), 31 * DAY);
  assert.equal(twice.count, 2);
  assert.equal(showsGetAppCard(twice, 31 * DAY + 10_000 * DAY), false);
});
check("anything unexpected in storage counts as never dismissed", () => {
  for (const raw of [null, "", "yes", "{}", '{"count":"1","at":5}', '{"count":0,"at":5}', '{"count":1}', "[1,2]"]) {
    assert.equal(parseGetAppDismissal(raw), null, String(raw));
  }
  assert.deepEqual(parseGetAppDismissal('{"count":1,"at":5}'), { count: 1, at: 5 });
});
check("Not now is remembered on the device", () => {
  g.localStorage = memoryStorage();
  assert.equal(getAppCardDue(0), true);
  dismissGetAppCard(0);
  assert.equal(getAppCardDue(29 * DAY), false);
  assert.equal(getAppCardDue(30 * DAY), true);
  dismissGetAppCard(30 * DAY);
  assert.equal(getAppCardDue(5_000 * DAY), false);
});
check("a blocked store just shows the card, and Not now never throws", () => {
  const blocked = memoryStorage();
  blocked.getItem = () => { throw new Error("SecurityError"); };
  blocked.setItem = () => { throw new Error("QuotaExceededError"); };
  g.localStorage = blocked;
  assert.equal(getAppCardDue(0), true);
  assert.doesNotThrow(() => dismissGetAppCard(0));
  assert.equal(getAppCardDue(0), true);
});
check("the QR code goes to /get-app, tracked as the Flock's desktop card", () => {
  assert.equal(GET_APP_CARD_PATH, "/get-app?utm_source=flock&utm_medium=desktop_card");
});
check("the QR path draws one square per dark module", () => {
  assert.equal(qrModulesPath(2, (r, c) => r === c), "M0 0h1v1h-1zM1 1h1v1h-1z");
  assert.equal(qrModulesPath(3, () => false), "");
});
check("the card: approved wording, desktop browsers only, in both places, QR library loaded lazily", () => {
  const src = readFileSync("src/components/flock/FeedDesktop.tsx", "utf8");
  assert.match(src, /"Get the Kya & Co\. app for daily care"/);
  assert.match(src, /"Weigh-ins, health checks, and reminders work best on your phone\."/);
  assert.match(src, /"Not now"/);
  assert.match(src, /surface === "desktop" && due/, "only when useAppSurface says desktop");
  assert.match(src, /import\("qrcode-generator"\)/, "the QR library is a lazy chunk");
  assert.doesNotMatch(src, /^import .*qrcode-generator/m, "never a static import");
  assert.match(src, /<YourJourneysCard \/>\n\s*<GetAppCard \/>/, "the last card in the right-hand column");
  const feed = readFileSync("src/routes/_authenticated/flock.index.tsx", "utf8");
  assert.match(feed, /desktop === "column" && <GetAppCard compact \/>/, "1024 to 1279px: at the bottom of the Feed");
  const en = readFileSync("src/locales/en.jsonc", "utf8");
  assert.match(en, /"flock\.feed\.getApp\.title": "Get the Kya & Co\. app for daily care"/);
  assert.match(en, /"flock\.feed\.getApp\.body": "Weigh-ins, health checks, and reminders work best on your phone\."/);
});

check("clips: plain video where the browser plays HLS itself, never on Android", () => {
  const iphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 KyaApp";
  const android = "Mozilla/5.0 (Linux; Android 15; Pixel 7 Build/AP3A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/124.0.6367.219 Mobile Safari/537.36 KyaApp";
  assert.equal(hlsInVideoWorks("maybe", iphone), true);
  assert.equal(hlsInVideoWorks("", iphone), false);
  assert.equal(hlsInVideoWorks("maybe", android), false, "Android answers maybe, then can't play it");
  assert.equal(hlsInVideoWorks("probably", android), false);
  for (const file of ["src/components/flock/JourneyClipView.tsx", "src/routes/_authenticated/flock.journeys.$journeyId.compare.tsx"]) {
    const src = readFileSync(file, "utf8");
    assert.match(src, /playsHlsNatively\(\)/, `${file} asks the shared rule`);
    assert.doesNotMatch(src, /canPlayType/, `${file} never asks the browser on its own`);
  }
});

console.log("paused and removed members (2.14)");

check("standing: a pause ends by the clock, and only removed or blocked accounts are barred", () => {
  const p = { state: "paused", reason: "r", ends_at: "2027-01-23T19:10:00Z" } as const;
  assert.equal(pausedNow(p, new Date("2027-01-23T19:09:59Z")), p);
  assert.equal(pausedNow(p, new Date("2027-01-23T19:10:00Z")), null);
  for (const s of [null, undefined, { state: "ok" } as const, p]) assert.equal(barredNow(s), null);
  assert.ok(barredNow({ state: "email_blocked", store: null }));
});

check("standing: removed, only their own journeys open under /flock", () => {
  assert.equal(removedPath("/flock/journeys"), "list");
  assert.equal(removedPath("/flock/journeys/"), "list");
  for (const p of ["", "/post", "/story", "/compare", "/finished", "/card"]) assert.equal(removedPath(`/flock/journeys/abc${p}`), "journey");
  for (const p of ["/flock", "/flock/join", "/flock/agree", "/flock/journeys/start", "/flock/journeys/setup", "/flock/journeys/known", "/flock/journeys/abc/other", "/flock/comments/journey_update/x", "/flock/you/membership"]) assert.equal(removedPath(p), null, p);
  // Every page beside $journeyId is one of the names left out above.
  const pages = readdirSync("src/routes/_authenticated").map((f) => f.match(/^flock\.journeys\.([a-z-]+)\.tsx$/)?.[1]).filter((x) => x && x !== "index");
  for (const p of pages) assert.equal(removedPath(`/flock/journeys/${p}`), null, `/flock/journeys/${p}`);
});

check("standing: dates are Eastern", () => {
  assert.equal(standingDay("2027-01-24T03:10:00Z", "en-US"), "January 23");
  assert.equal(standingDay("2027-06-22T18:10:00Z", "en-US", true), "June 22, 2027");
  assert.equal(standingTime("2027-01-23T19:10:00Z", "en-US").replace(/\s/g, " "), "2:10 PM");
});

check("standing: every Flock data module passes a refusal on", () => {
  assert.equal(refusalKind({ message: "flock_paused" }), "paused");
  assert.equal(refusalKind({ message: "flock_removed" }), "removed");
  assert.equal(refusalKind({ message: "flock_email_blocked" }), "email_blocked");
  assert.equal(refusalKind({ message: "rate_limited" }), null);
  assert.equal(refusalKind(null), null);
  for (const f of readdirSync("src/lib").filter((x) => /\.ts$/.test(x))) {
    const src = readFileSync(`src/lib/${f}`, "utf8");
    if (/function must<T>/.test(src)) assert.match(src, /throw flockRefused\(r\.error\)/, f);
  }
});

check("pinned posts: three spaces, two each, and never twice in a space", () => {
  assert.deepEqual(["start", "learn", "good", "chapter", "pod", "challenge"].filter(isPinSpace), ["start", "learn", "good"]);
  const sql = readFileSync("supabase/migrations/20270102120000_flock_post_pins.sql", "utf8");
  assert.match(sql, new RegExp(`flock_pin_limit\\(\\)[\\s\\S]*?select ${MAX_PINS};`));
  const posts = ["a", "b", "c"].map((post_id) => ({ post_id }));
  assert.deepEqual(withoutPinned(posts, [{ post_id: "b" }]).map((p) => p.post_id), ["a", "c"]);
  assert.equal(withoutPinned(posts, []), posts);
  assert.equal(isPinLimit({ message: "pin_limit" }), true);
  assert.equal(isPinLimit({ message: "pin_not_live" }), false);
});

console.log(`\n${passed} passed${process.exitCode ? ", some FAILED" : ""}`);
