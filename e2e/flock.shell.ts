// The Community (Flock) shell, as an admin and as everyone else, against the
// production build with a made-up signed-in session (e2e/duo-mock.ts): nothing
// real is reached. Runs in the "iPhone hydration" job (e2e/flock.config.ts).
//
//   Routes: the bar's five items in order (Feed, Journeys, Add something,
//   Library, My birds last); the old /flock/spaces and /flock/learn redirect;
//   bad filter links fall back to the defaults.
//   Filters: every chip row and Chapter's sub-tabs change the selection and the
//   URL; the Library search reaches the URL.
//   Header and Add something: the menu tile, wordmark and Updates bell (its dot
//   follows unread notifications); the sheet's focus, Escape and Close, and
//   its three rows (CR6: Weigh & check, Post to the community, journey update).
//   Duo / wide: the five Community items sit in the side column, no care tabs.
//   Desktop (1440×900 and 1024×768, a mouse): the layout rule's desktop branch
//   matches there and never on touch (CD1); the left tab column with the menu
//   button at the top, hover and the drawer, none on full-screen tasks (CD2).
//   Non-admins: every /flock URL sends them Home, and no Community code loads.
import { test, expect, type Browser, type BrowserContext, type Locator, type Page, type Route } from "@playwright/test";
import { devices } from "@playwright/test";
import { duoFixture, ECHO_ID } from "./duo-fixture";
import { mockDuo } from "./duo-mock";
import { readdirSync, readFileSync } from "node:fs";
import { MOCK } from "./helpers";

const { defaultBrowserType: _d, ...IPHONE } = devices["iPhone 13"];
const DUO = { viewport: { width: 951, height: 669 }, screen: { width: 951, height: 669 }, isMobile: true, hasTouch: true };
// Desktop windows (backlog CD1): a mouse, no touch.
const DESKTOP_WIDE = { viewport: { width: 1440, height: 900 }, screen: { width: 1440, height: 900 }, isMobile: false, hasTouch: false, deviceScaleFactor: 1 };
const DESKTOP_NARROW = { viewport: { width: 1024, height: 768 }, screen: { width: 1024, height: 768 }, isMobile: false, hasTouch: false, deviceScaleFactor: 1 };
const SIZES = { phone: IPHONE, duo: DUO, "desktop-wide": DESKTOP_WIDE, "desktop-narrow": DESKTOP_NARROW };
// DESKTOP_QUERY, DESKTOP_SIDEBAR_QUERY and IOS_WEBKIT_SUPPORTS in src/lib/duo.ts.
const MOUSE_FIRST = "(hover: hover) and (pointer: fine)";
const DESKTOP_QUERY = `(min-width: 1024px) and ${MOUSE_FIRST}`;
const DESKTOP_SIDEBAR_QUERY = `(min-width: 1280px) and ${MOUSE_FIRST}`;
const IOS_WEBKIT_SUPPORTS = "(-webkit-touch-callout: none)";
// The rule as readDesktop applies it: the query, not iOS/iPadOS WebKit, not the native shell.
const desktopRule = (page: Page) => page.evaluate(([a, b, ios]) => {
  const ok = !CSS.supports(ios) && !document.documentElement.classList.contains("native-app");
  return [ok && matchMedia(a).matches, ok && matchMedia(b).matches];
}, [DESKTOP_QUERY, DESKTOP_SIDEBAR_QUERY, IOS_WEBKIT_SUPPORTS]);

const REGIONS = [
  { slug: "california", name: "California", states: ["CA"], sort_order: 1 },
  { slug: "great-lakes", name: "Great Lakes", states: ["IL", "IN", "MI", "OH"], sort_order: 3 },
  { slug: "texas", name: "Texas", states: ["TX"], sort_order: 9 },
  { slug: "other", name: "Other region", states: [], sort_order: 10 },
];

/** The Community's own data, stateful so a save changes the next screen:
 *  the member's Flock profile and bird choices, the regions, chapters
 *  (counted from a few made-up neighbours), and their membership. */
type FlockState = {
  profile: Record<string, any> | null;
  shown: Map<string, boolean>;
  saves: Record<string, any>[];
  shownSaves: Record<string, any>[];
  /** Step 4: posts and comments, answered the way the database would. */
  posts: Record<string, any>[];
  comments: Record<string, any>[];
  calls: { fn: string; args: Record<string, any> }[];
  /** Pinned posts (flock_post_pins), the latest last. */
  pins: { post_id: string; space: string; pinned_at: string }[];
  /** Make the next post or comment hit the hourly limit. */
  rateLimit: "posts" | "comments" | null;
  /** Step 4B: notifications and the review queue. */
  notifications: Record<string, any>[];
  /** CR3: the side menu's counts (flock_menu_counts); flock_mark_seen zeroes an area. */
  menuCounts: Record<string, number>;
  queue: Record<string, any>[];
  /** Step 4C: today's idea (null = none) and the admin schedule. */
  idea: Record<string, any> | null;
  schedule: Record<string, any>[];
  /** Step 5: chapter events, the suggest rules, and RSVPs. */
  events: Record<string, any>[];
  eventRules: Record<string, any>;
  /** Step 5B: the Members tab and who leads. */
  roster?: Record<string, any>[];
  leadOf?: Record<string, string>;
  /** Build D: who this account has blocked (hidden from feeds, threads and lists, as the database does). */
  blocks: { user_id: string; display_name: string | null; photo_path: null; blocked_at: string }[];
  /** Build H: the founding members page, and this account's own choice (null = no founding spot). */
  founders: { display_name: string; photo_path: string | null; chapter_name: string | null; spot_number: number }[];
  foundersShow: boolean | null;
  /** Backlog 1.6: the chapter's listings, suggestions waiting, and whether this account manages the chapter. */
  places: Record<string, any>[];
  placeSuggestions: Record<string, any>[];
  placeManage: boolean;
  /** Backlog 1.8: votes, as flock_votes_current / flock_vote return them. */
  votes: Record<string, any>[];
  /** Backlog 1.13a: this account's badges (flock_my_badges), what profiles show (flock_member_badges, by user id), and the profile switch. */
  badges: { badge: string; level: number; earned_at: string | null; unseen: boolean; at_launch: boolean }[];
  memberBadges: Record<string, { badge: string; level: number }[]>;
  badgesShown: boolean;
  /** Backlog 1.10: challenges as flock_challenge(s) return them, and their entries (post rows plus `prompt`). */
  challenges: Record<string, any>[];
  challengeEntries: Record<string, any>[];
  /** No name yet, or one made from their email (flock_name_needed). */
  nameNeeded?: boolean;
  /** Been through the join step before (their flock_agreements row); follows access.agreed when unset. */
  joinedBefore?: boolean;
  /** The region saved with their founding claim. */
  foundingRegion?: string;
  /** Build C: where this account stands (flock_my_access), and its join calls. */
  access: { member_now: boolean; has_membership: boolean; agreed: boolean; is_admin: boolean; guidelines_version: string; opens_at: string | null; season_ends_at: string | null };
  joinResult: string;
  /** The account's membership is paused: joining leaves it with none that counts. */
  joinPaused: boolean;
  /** The guidelines walk-through (20261128180000): has_agreed_to_guidelines, and whether saving the agreement fails. */
  guidelinesAgreed: boolean;
  agreeFails: boolean;
  /** The guidelines version the database takes, when it differs from the app's. */
  dbGuidelinesVersion?: number;
  /** Backlog 1.16: this account's rescue redemption (flock_rescue_status), the partners and adoptions admins see. */
  rescue: { mine: Record<string, any> | null; partners: Record<string, any>[]; pending: Record<string, any>[] };
  /** Backlog 2.14: where this account stands (flock_my_standing), journeys to share again, and what admins see. */
  standing: Record<string, any>;
  shareAgain: { journey_id: string; bird_name: string; skill: string }[];
  person: Record<string, any> | null;
  standingList: Record<string, any>[];
  standingHistory: Record<string, any>[];
  /** Backlog 1.11: buddy pods, as the flock_pod* functions return them. */
  pods: {
    canWait: boolean;
    journey: Record<string, { state: string; pod_id: string | null; waiting: number; can_wait: boolean }>;
    pod: Record<string, any> | null;
    members: Record<string, any>[];
    feed: Record<string, any>[];
    mine: Record<string, any>[];
    admin: Record<string, any>[];
    adminMembers: Record<string, any>[];
  };
};

async function mockFlock(context: BrowserContext, userId: string, opts: { setupDone: boolean; region?: string; admin?: boolean }): Promise<FlockState> {
  const state: FlockState = {
    profile: opts.setupDone || opts.region
      ? { user_id: userId, display_name: "Brittany K.", region_slug: opts.region ?? "great-lakes", bio: null, photo_path: null, setup_completed_at: opts.setupDone ? new Date().toISOString() : null }
      : null,
    shown: new Map(),
    saves: [],
    shownSaves: [],
    posts: [],
    comments: [],
    calls: [],
    rateLimit: null,
    notifications: [],
    menuCounts: { start: 0, learn: 0, good: 0, journeys: 0, chapter: 0 },
    pins: [],
    queue: [],
    idea: null,
    schedule: [],
    events: [],
    eventRules: { region_slug: "great-lakes", region_name: "Great Lakes", member_count: 8, in_person_min: 15, in_person_open: false, can_manage: false },
    blocks: [],
    founders: [],
    foundersShow: false,
    places: [],
    placeSuggestions: [],
    placeManage: false,
    votes: [],
    badges: [],
    memberBadges: {},
    badgesShown: true,
    challenges: [],
    challengeEntries: [],
    access: { member_now: true, has_membership: true, agreed: true, is_admin: true, guidelines_version: "2026-12", opens_at: null, season_ends_at: "2027-07-06T04:00:00Z" },
    guidelinesAgreed: true,
    agreeFails: false,
    joinPaused: false,
    joinResult: "member", // trial-first billing: flock_join answers member | trial_needed
    rescue: { mine: null, partners: [], pending: [] },
    standing: { state: "ok" },
    shareAgain: [],
    person: null,
    standingList: [],
    standingHistory: [],
    pods: { canWait: true, journey: {}, pod: null, members: [], feed: [], mine: [], admin: [], adminMembers: [] },
  };
  const blocked = (id: string) => state.blocks.some((b) => b.user_id === id);
  const neighbours: Record<string, { user_id: string; display_name: string }[]> = {
    "great-lakes": [{ user_id: "00000000-0000-4000-8000-00000000c001", display_name: "Ada L." }],
    texas: [{ user_id: "00000000-0000-4000-8000-00000000c002", display_name: "Cy T." }, { user_id: "00000000-0000-4000-8000-00000000c003", display_name: "Dee R." }],
  };
  const json = (route: Route, body: unknown, status = 200) =>
    route.fulfill({ status, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(body) });
  const wantsObject = (route: Route) => (route.request().headers()["accept"] ?? "").includes("vnd.pgrst.object");
  const membersOf = (slug: string) => [
    ...(neighbours[slug] ?? []).map((m) => ({ ...m, photo_path: null, is_founder: false, bird_names: ["Pip"] })),
    ...(state.profile?.region_slug === slug ? [{ user_id: userId, display_name: state.profile.display_name, photo_path: null, is_founder: true, bird_names: [] }] : []),
  ];

  await context.route(`${MOCK}/rest/v1/flock_profiles**`, async (route) => {
    const req = route.request();
    if (req.method() === "GET" || req.method() === "HEAD") return wantsObject(route) ? (state.profile ? json(route, state.profile) : json(route, { code: "PGRST116" }, 406)) : json(route, state.profile ? [state.profile] : []);
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" } });
    const body = req.postDataJSON();
    state.saves.push(body);
    state.profile = { ...(state.profile ?? {}), ...body };
    return json(route, [], 201);
  });
  await context.route(`${MOCK}/rest/v1/flock_shown_birds**`, async (route) => {
    const req = route.request();
    if (req.method() === "GET") return json(route, [...state.shown].map(([bird_id, shown]) => ({ bird_id, shown })));
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" } });
    const rows = req.postDataJSON() as { bird_id: string; shown: boolean }[];
    state.shownSaves.push(...rows);
    for (const r of rows) state.shown.set(r.bird_id, r.shown);
    return json(route, [], 201);
  });
  await context.route(`${MOCK}/rest/v1/regions**`, (route) => json(route, REGIONS));
  // Whether they've been through the join step before (their own row).
  await context.route(`${MOCK}/rest/v1/flock_agreements**`, (route) =>
    json(route, state.joinedBefore ?? state.access.agreed ? [{ guidelines_version: "2026-12" }] : []));
  await context.route(`${MOCK}/rest/v1/founding_claims**`, (route) => {
    const row = state.foundersShow == null ? null : { show_on_founders_page: state.foundersShow, spot_number: 7, region_slug: state.foundingRegion ?? null };
    return wantsObject(route) ? (row ? json(route, row) : json(route, { code: "PGRST116" }, 406)) : json(route, row ? [row] : []);
  });
  await context.route(`${MOCK}/rest/v1/rpc/founding_set_show`, async (route) => {
    const args = (route.request().postDataJSON() ?? {}) as Record<string, any>;
    state.calls.push({ fn: "founding_set_show", args });
    state.foundersShow = args.p_show === true;
    return json(route, state.foundersShow);
  });
  await context.route(`${MOCK}/rest/v1/entitlements**`, (route) =>
    json(route, [{ plan: "founding", status: "trialing", source: "founding", starts_at: null, current_period_end: null, free_until: null }]));
  await context.route(`${MOCK}/rest/v1/rpc/admin_*`, async (route) => {
    const fn = new URL(route.request().url()).pathname.split("/").pop()!;
    const args = (route.request().postDataJSON() ?? {}) as Record<string, any>;
    state.calls.push({ fn, args });
    if (fn === "admin_flock_pins" || fn === "admin_flock_post_pin") {
      if (!opts.admin) return json(route, { code: "42501", message: "admins only" }, 403);
      if (fn === "admin_flock_pins") {
        return json(route, [...state.pins].reverse().flatMap((x) => state.posts.filter((p) => p.post_id === x.post_id).map((p) => ({
          post_id: p.post_id, space: x.space, author_name: p.author_name, title: p.title ?? null, excerpt: p.body.slice(0, 140), status: p.status, shown: p.status === "live", pinned_at: x.pinned_at,
        }))));
      }
      if (!args.p_on) { state.pins = state.pins.filter((x) => x.post_id !== args.p_post_id); return json(route, null); }
      const p = state.posts.find((x) => x.post_id === args.p_post_id)!;
      if (state.pins.filter((x) => x.space === p.space).length >= 2) return json(route, { code: "P0001", message: "pin_limit" }, 400);
      state.pins.push({ post_id: p.post_id, space: p.space, pinned_at: new Date().toISOString() });
      return json(route, null);
    }
    if (fn === "admin_flock_person") return json(route, state.person);
    if (fn === "admin_flock_standing_list") return json(route, state.standingList);
    if (fn === "admin_flock_standing_history") return json(route, args.p_before ? [] : state.standingHistory);
    if (fn === "admin_flock_find_email") return json(route, args.p_email === "gone@example.com" ? [{ removal_id: "00000000-0000-4000-8000-00000000e0e1", user_id: null, removed_at: "2026-12-24T19:10:00Z" }] : []);
    if (fn === "admin_ideas_schedule") return json(route, state.schedule);
    if (fn === "admin_ideas_unscheduled") return json(route, []);
    if (fn === "admin_pods") return json(route, state.pods.admin);
    if (fn === "admin_pod_members") return json(route, state.pods.adminMembers);
    if (fn === "admin_pod_waitlist") return json(route, [{ template_slug: "step-up", template_name: "Step up", waiting: 2, oldest: new Date().toISOString() }]);
    if (fn === "admin_save_idea") return json(route, "00000000-0000-4000-8000-0000000082aa");
    if (fn === "admin_rescue_partners") return json(route, state.rescue.partners);
    if (fn === "admin_rescue_redemptions") return json(route, args.p_status === "pending" ? state.rescue.pending : []);
    if (fn === "admin_rescue_partner_save") {
      if (state.rescue.partners.some((p) => p.code === args.p_code && p.partner_id !== args.p_id)) return json(route, { code: "P0001", message: "code_taken" }, 400);
      const id = args.p_id ?? "00000000-0000-4000-8000-00000000a1a9";
      const row = { partner_id: id, name: args.p_name, code: args.p_code, use_limit: args.p_use_limit, paused: args.p_paused, approved: 0, pending: 0, created_at: new Date().toISOString() };
      state.rescue.partners = [...state.rescue.partners.filter((p) => p.partner_id !== id), row];
      return json(route, id);
    }
    if (fn === "admin_rescue_review") {
      state.rescue.pending = state.rescue.pending.filter((r) => r.redemption_id !== args.p_id);
      return json(route, null);
    }
    if (fn === "admin_challenges") {
      return json(route, state.challenges.map((c) => ({ challenge_id: c.challenge_id, kind: c.kind, title: c.title, region_slug: c.region_slug, region_name: c.region_name,
        state: c.state, starts_on: c.starts_on, ends_on: c.ends_on, member_count: c.member_count, entry_count: 0, updated_at: new Date().toISOString() })));
    }
    if (fn === "admin_challenge_save") return json(route, "00000000-0000-4000-8000-0000000097aa");
    if (fn === "admin_challenge_featurable") return json(route, []);
    if (fn === "admin_votes") {
      return json(route, state.votes.map((v) => ({ vote_id: v.vote_id, question: v.question, audience: v.audience, state: v.state, closes_at: v.closes_at,
        voters: v.voters, choice_count: v.choices.length, updated_at: v.closes_at })));
    }
    return json(route, null);
  });
  await context.route(`${MOCK}/rest/v1/rpc/has_agreed_to_guidelines`, async (route) => {
    return json(route, state.guidelinesAgreed);
  });
  await context.route(`${MOCK}/rest/v1/rpc/current_guidelines_version`, async (route) => json(route, state.dbGuidelinesVersion ?? 2));
  await context.route(`${MOCK}/rest/v1/flock_guideline_agreements**`, async (route) => {
    if (route.request().method() !== "POST") return json(route, []);
    const args = (route.request().postDataJSON() ?? {}) as Record<string, any>;
    state.calls.push({ fn: "flock_guideline_agreements.insert", args });
    if (state.agreeFails) return json(route, { code: "08006", message: "network" }, 503);
    if (state.dbGuidelinesVersion && args.version !== state.dbGuidelinesVersion) return json(route, { code: "42501", message: "new row violates row-level security policy" }, 403);
    state.guidelinesAgreed = true;
    return route.fulfill({ status: 201, headers: { "access-control-allow-origin": "*" }, body: "" });
  });
  await context.route(`${MOCK}/rest/v1/rpc/flock_*`, async (route) => {
    const fn = new URL(route.request().url()).pathname.split("/").pop();
    const args = (route.request().postDataJSON() ?? {}) as Record<string, any>;
    if (fn === "flock_my_access") return json(route, [state.access]);
    if (fn === "flock_my_standing") return json(route, state.standing);
    if (fn === "flock_journeys_to_share_again") return json(route, state.shareAgain);
    if (fn === "flock_journey_is_held") return json(route, false);
    if (fn === "flock_rescue_status") return json(route, state.rescue.mine ? [state.rescue.mine] : []);
    if (fn === "flock_rescue_check" || fn === "flock_rescue_redeem") {
      state.calls.push({ fn, args });
      if (args.p_code !== "BIRDSANDBEAKS") return json(route, [{ ok: false, partner_name: null, redemption_id: null, reason: "invalid" }]);
      if (fn === "flock_rescue_redeem") {
        state.rescue.mine = { redemption_id: "00000000-0000-4000-8000-00000000a1b1", status: "pending", partner_name: "Birds and Beaks", bird_name: args.p_bird_name,
          species: args.p_species, adopted_on: args.p_adopted_on, created_at: new Date().toISOString(), starts_at: null, ends_at: null, seen: false, has_founding: false, months: 6, added_to: "trial" };
      }
      return json(route, [{ ok: true, partner_name: "Birds and Beaks", redemption_id: "00000000-0000-4000-8000-00000000a1b1", reason: null }]);
    }
    if (fn === "flock_rescue_seen") { state.calls.push({ fn, args }); if (state.rescue.mine) state.rescue.mine.seen = true; return json(route, null); }
    if (fn === "flock_name_needed") return json(route, !!state.nameNeeded);
    if (fn === "flock_set_name") {
      state.calls.push({ fn, args });
      if (!args.p_name?.trim()) return json(route, { code: "22023", message: "name_required" }, 400);
      state.nameNeeded = false;
      state.profile = { ...(state.profile as any), display_name: args.p_name };
      return json(route, null);
    }
    if (fn === "flock_agree") {
      state.calls.push({ fn, args });
      if (state.nameNeeded && !args.p_display_name?.trim()) return json(route, { code: "22023", message: "name_required" }, 400);
      state.nameNeeded = false;
      if (args.p_adult !== true) return json(route, { code: "22023", message: "adult_required" }, 400);
      if (args.p_guidelines_version !== state.access.guidelines_version) return json(route, { code: "22023", message: "guidelines_outdated" }, 400);
      state.access = { ...state.access, agreed: true };
      state.profile = { ...(state.profile ?? { user_id: userId, bio: null, photo_path: null, setup_completed_at: null }), display_name: args.p_display_name, region_slug: args.p_region };
      return json(route, state.access.guidelines_version);
    }
    if (fn === "flock_join") {
      state.calls.push({ fn, args });
      if (!state.access.agreed) return json(route, { code: "42501", message: "agree_first" }, 403);
      const started = !state.access.opens_at || new Date(state.access.opens_at) <= new Date();
      if (!state.joinPaused) state.access = { ...state.access, has_membership: true, member_now: state.access.member_now || started };
      return json(route, [{ result: state.joinResult, starts_at: state.access.opens_at, ends_at: state.access.season_ends_at }]);
    }
    if (fn === "flock_my_setup") return json(route, [{ suggested_region: "great-lakes", founding_spot: 7, setup_completed_at: state.profile?.setup_completed_at ?? null }]);
    if (fn === "flock_chapter") {
      const r = REGIONS.find((x) => x.slug === args.p_region_slug);
      return json(route, r ? [{ region_slug: r.slug, name: r.name, states: r.states, member_count: membersOf(r.slug).length }] : []);
    }
    if (fn === "flock_chapter_members") return json(route, membersOf(args.p_region_slug));
    if (fn === "flock_chapter_roster") {
      return json(route, state.roster ?? membersOf(args.p_region_slug).map((m: any) => ({ user_id: m.user_id, display_name: m.display_name, photo_path: null,
        is_founder: m.is_founder, is_lead: false, birds: (m.bird_names ?? []).map((n: string) => ({ name: n, species: null })) })));
    }
    if (fn === "flock_chapter_lead_of") return json(route, state.leadOf?.[args.p_user_id] ?? null);
    if (fn === "flock_visible_birds") return json(route, []);
    if (fn === "flock_member_profile") {
      // Your own profile too ("Your profile and posts" in the side menu).
      if (args.p_user_id === userId && state.profile) {
        return json(route, [{ user_id: userId, display_name: state.profile.display_name, region_slug: state.profile.region_slug, region_name: "Great Lakes",
          region_states: ["IL", "IN", "MI", "OH"], bio: null, photo_path: null, is_founder: false }]);
      }
      const r = (state.roster ?? []).find((m) => m.user_id === args.p_user_id);
      return json(route, r ? [{ user_id: r.user_id, display_name: r.display_name, region_slug: "great-lakes", region_name: "Great Lakes", region_states: ["IL", "IN", "MI", "OH"],
        bio: null, photo_path: null, is_founder: r.is_founder }] : []);
    }
    if (fn === "flock_enabled") return route.fallback();
    state.calls.push({ fn: fn!, args });
    if (fn === "flock_founders") return json(route, state.founders);
    if (fn === "flock_my_badges") return json(route, state.badges);
    if (fn === "flock_badges_seen") {
      for (const b of state.badges) if (!args.p_badges || args.p_badges.includes(b.badge)) b.unseen = false;
      return json(route, null);
    }
    if (fn === "flock_member_badges") return json(route, state.memberBadges[args.p_user_id] ?? []);
    if (fn === "flock_badges_shown") return json(route, state.badgesShown);
    if (fn === "flock_set_badges_shown") { state.badgesShown = args.p_shown === true; return json(route, state.badgesShown); }
    const ago = (mins: number) => new Date(Date.now() - mins * 60_000).toISOString();
    const counts = (r: any) => ({ great_job: r.great_job ?? 0, been_there: r.been_there ?? 0, rooting_for_you: r.rooting_for_you ?? 0, love_this: r.love_this ?? 0, mine: r.mine ?? [] });
    const postRow = (p: any) => ({
      ...counts(p), post_id: p.post_id, author_id: p.author_id, author_name: p.author_name, author_region: p.author_region ?? "Great Lakes", author_photo_path: null,
      author_is_founder: false, space: p.space, region_slug: p.space === "chapter" ? "great-lakes" : null, region_name: p.space === "chapter" ? "Great Lakes" : null,
      title: p.title ?? null, body: p.body, photo_count: p.photo_count ?? 0, bird_id: null, bird_name: null, bird_has_photo: false, status: p.status, review_note: null,
      created_at: p.created_at, edited_at: p.edited_at ?? null, is_mine: p.author_id === userId,
      comment_count: state.comments.filter((c) => c.subject_id === p.post_id).length,
    });
    if (fn === "flock_feed") {
      const visible = state.posts.filter((p) => (p.status === "live" || p.author_id === userId) && !blocked(p.author_id))
        .filter((p) => args.p_space === "everything" || p.space === args.p_space)
        .sort((a, b) => b.created_at.localeCompare(a.created_at));
      return json(route, visible.map(postRow));
    }
    if (fn === "flock_pinned_posts") {
      const rows = state.pins.filter((x) => x.space === args.p_space).reverse()
        .flatMap((x) => state.posts.filter((p) => p.post_id === x.post_id && p.status === "live" && !blocked(p.author_id)));
      return json(route, rows.map(postRow));
    }
    if (fn === "flock_member_posts") {
      const theirs = state.posts.filter((p) => p.author_id === args.p_user_id && (p.status === "live" || p.author_id === userId) && !blocked(p.author_id))
        .sort((a, b) => b.created_at.localeCompare(a.created_at));
      return json(route, theirs.map(postRow));
    }
    if (fn === "flock_post") { const p = state.posts.find((x) => x.post_id === args.p_post_id && !blocked(x.author_id)); return json(route, p ? [postRow(p)] : []); }
    if (fn === "flock_block") {
      if (args.p_on === false) state.blocks = state.blocks.filter((b) => b.user_id !== args.p_user_id);
      else if (!blocked(args.p_user_id)) {
        const name = state.posts.find((p) => p.author_id === args.p_user_id)?.author_name ?? state.comments.find((c) => c.author_id === args.p_user_id)?.author_name ?? null;
        state.blocks.unshift({ user_id: args.p_user_id, display_name: name, photo_path: null, blocked_at: ago(0) });
      }
      return json(route, null);
    }
    if (fn === "flock_my_blocks") return json(route, state.blocks);
    if (fn === "flock_vet_signs") return json(route, ["fluffed up", "sleeping a lot", "isn't eating", "tail bobbing", "bleeding"]);
    if (fn === "flock_vet_sign_tiers") return json(route, [
      ...["fluffed up all day", "sleeping a lot", "isn't eating", "tail bobbing", "bleeding"].map((phrase) => ({ phrase, tier: "today" })),
      ...["won't stop bleeding", "teflon fumes", "pan fumes", "ate chocolate", "keeps vomiting"].map((phrase) => ({ phrase, tier: "urgent" })),
    ]);
    if (fn === "flock_post_create") {
      if (state.rateLimit === "posts") return json(route, { code: "P0001", message: "rate_limited", details: "posts", hint: null }, 400);
      const post_id = `00000000-0000-4000-8000-0000000080${String(state.posts.length + 1).padStart(2, "0")}`;
      const status = args.p_space === "good" ? "pending" : "live";
      state.posts.push({ post_id, author_id: userId, author_name: state.profile?.display_name ?? "Brittany K.", space: args.p_space, title: args.p_title, body: args.p_body, status, created_at: ago(0) });
      return json(route, [{ post_id, status }]);
    }
    if (fn === "flock_post_edit") { const p = state.posts.find((x) => x.post_id === args.p_post_id); if (p) { p.title = args.p_title; p.body = args.p_body; p.edited_at = ago(0); } return json(route, p?.space === "good" ? "pending" : "live"); }
    if (fn === "flock_comments_for") {
      return json(route, state.comments.filter((c) => c.subject_type === args.p_subject_type && c.subject_id === args.p_subject_id && !blocked(c.author_id)).map((c) => ({
        ...counts(c), comment_id: c.comment_id, parent_id: c.parent_id ?? null, author_id: c.author_id, author_name: c.author_name, author_region: "Great Lakes",
        author_photo_path: null, reply_to_name: c.reply_to_name ?? null, body: c.body, has_photo: false, created_at: c.created_at, edited_at: c.edited_at ?? null,
        is_mine: c.author_id === userId,
      })));
    }
    if (fn === "flock_comment_create") {
      if (state.rateLimit === "comments") return json(route, { code: "P0001", message: "rate_limited", details: "comments", hint: null }, 400);
      const to = state.comments.find((c) => c.comment_id === args.p_reply_to);
      const comment_id = `00000000-0000-4000-8000-0000000081${String(state.comments.length + 1).padStart(2, "0")}`;
      state.comments.push({ comment_id, subject_type: args.p_subject_type, subject_id: args.p_subject_id, parent_id: to ? (to.parent_id ?? to.comment_id) : null,
        reply_to_name: to?.author_name ?? null, author_id: userId, author_name: state.profile?.display_name ?? "Brittany K.", body: args.p_body, created_at: ago(0) });
      return json(route, comment_id);
    }
    if (fn === "flock_comment_edit") { const c = state.comments.find((x) => x.comment_id === args.p_comment_id); if (c) { c.body = args.p_body; c.edited_at = ago(0); } return json(route, null); }
    if (fn === "flock_comment_counts") return json(route, (args.p_ids ?? []).map((id: string) => ({ subject_id: id, comment_count: state.comments.filter((c) => c.subject_id === id).length })).filter((r: any) => r.comment_count > 0));
    if (fn === "flock_react") {
      const all = [...state.posts, ...state.comments];
      const x = all.find((r) => r.post_id === args.p_subject_id || r.comment_id === args.p_subject_id);
      if (x) { x[args.p_kind] = Math.max(0, (x[args.p_kind] ?? 0) + (args.p_on ? 1 : -1)); x.mine = args.p_on ? [...(x.mine ?? []), args.p_kind] : (x.mine ?? []).filter((k: string) => k !== args.p_kind); }
      return json(route, null);
    }
    if (fn === "flock_reactors") {
      return json(route, [
        { user_id: "00000000-0000-4000-8000-00000000d001", display_name: "Priya S.", region_name: "Southeast", photo_path: null, kind: "great_job", created_at: ago(5) },
        { user_id: "00000000-0000-4000-8000-00000000d002", display_name: "Sam T.", region_name: "Great Lakes", photo_path: null, kind: "been_there", created_at: ago(9) },
        { user_id: "00000000-0000-4000-8000-00000000d003", display_name: "Jo K.", region_name: "Texas", photo_path: null, kind: "great_job", created_at: ago(15) },
      ]);
    }
    if (fn === "flock_event_rules") return json(route, [state.eventRules]);
    if (fn === "flock_chapter_events") {
      const past = args.p_when === "past";
      return json(route, state.events.filter((e) => (new Date(e.starts_at).getTime() < Date.now()) === past));
    }
    if (fn === "flock_event") {
      const e = state.events.find((x) => x.event_id === args.p_event_id);
      if (!e) return json(route, { code: "P0002", message: "not found", details: null, hint: null }, 404);
      return json(route, [{ region_slug: "great-lakes", region_name: "Great Lakes", description: null, address: null, review_note: null, host_id: null,
        host_name: null, host_is_lead: false, goers: [], can_manage: false, ...e, online_url: e.my_answer === "going" ? e.online_url ?? null : null }]);
    }
    if (fn === "flock_event_rsvp") {
      const e = state.events.find((x) => x.event_id === args.p_event_id);
      if (e && args.p_answer === "going" && e.spot_limit != null && e.going >= e.spot_limit && e.my_answer !== "going") return json(route, { code: "P0001", message: "event_full", details: null, hint: null }, 400);
      if (e) {
        if (e.my_answer === "going") e.going -= 1;
        if (e.my_answer === "maybe") e.maybe -= 1;
        e.my_answer = args.p_answer;
        if (args.p_answer === "going") e.going += 1;
        if (args.p_answer === "maybe") e.maybe += 1;
      }
      return json(route, args.p_answer);
    }
    if (fn === "flock_event_suggest" || fn === "flock_event_save") return json(route, "00000000-0000-4000-8000-0000000083ff");
    if (fn === "flock_event_cancel") return json(route, null);
    if (fn === "flock_chapter_places") return json(route, state.places);
    if (fn === "flock_place_rules") {
      return json(route, [{ region_slug: args.p_region ?? "great-lakes", region_name: args.p_region === "texas" ? "Texas" : "Great Lakes", can_manage: state.placeManage,
        pending: state.placeManage ? state.placeSuggestions.length : 0, is_lead: false }]);
    }
    if (fn === "flock_place_suggestions") return json(route, state.placeManage ? state.placeSuggestions : []);
    if (fn === "flock_place_suggest") {
      const pending = state.placeSuggestions.length;
      state.placeSuggestions.push({ place_id: `00000000-0000-4000-8000-0000000084${String(pending + 1).padStart(2, "0")}`, region_slug: "great-lakes", region_name: "Great Lakes",
        kind: args.p_kind, name: args.p_name, area: args.p_area, note: args.p_note, suggested_by_name: "Brittany K.", created_at: ago(0) });
      return json(route, state.placeSuggestions[pending].place_id);
    }
    if (fn === "flock_place_review") {
      const sug = state.placeSuggestions.find((x) => x.place_id === args.p_id);
      state.placeSuggestions = state.placeSuggestions.filter((x) => x.place_id !== args.p_id);
      if (sug && args.p_decision === "approve") state.places.push({ ...sug, phone: null, website: null, position: 99, updated_at: ago(0) });
      return json(route, null);
    }
    if (fn === "flock_place_save") return json(route, "00000000-0000-4000-8000-0000000085aa");
    if (fn === "flock_place_move" || fn === "flock_place_remove") return json(route, null);
    if (fn === "flock_votes_current") return json(route, state.votes.filter((v) => v.state !== "draft"));
    if (fn === "flock_vote") return json(route, state.votes.filter((v) => v.vote_id === args.p_id));
    if (fn === "flock_vote_cast") {
      state.calls.push({ fn, args });
      const v = state.votes.find((x) => x.vote_id === args.p_vote_id);
      if (v?.my_choice) return route.fulfill({ status: 400, contentType: "application/json", body: JSON.stringify({ code: "P0001", message: "already_voted" }) });
      if (v) { v.voters += 1; v.my_choice = args.p_choice_id; }
      return json(route, null);
    }
    if (fn === "flock_pod_can_wait") return json(route, state.pods.canWait);
    if (fn === "flock_pod_for_journey") { const x = state.pods.journey[args.p_journey_id]; return json(route, x ? [x] : []); }
    if (fn === "flock_pod_wait") {
      state.pods.journey[args.p_journey_id] = { state: "waiting", pod_id: null, waiting: 1, can_wait: false };
      return json(route, [{ state: "waiting", pod_id: null }]);
    }
    if (fn === "flock_pod_unwait") { delete state.pods.journey[args.p_journey_id]; return json(route, null); }
    if (fn === "flock_my_pods") return json(route, state.pods.mine);
    if (fn === "flock_pod") return json(route, state.pods.pod && state.pods.pod.pod_id === args.p_pod_id ? [state.pods.pod] : []);
    if (fn === "flock_pod_members") return json(route, state.pods.members);
    if (fn === "flock_pod_feed") return json(route, state.pods.feed.map(postRow));
    if (fn === "flock_pod_post_create") {
      const post = { post_id: "00000000-0000-4000-8000-0000000091aa", author_id: userId, author_name: "Brittany K.", space: "pod", body: args.p_body, status: "live", created_at: ago(0) };
      state.pods.feed.unshift(post);
      if (state.pods.pod) state.pods.pod.checked_in_this_week = true;
      return json(route, [{ post_id: post.post_id, status: "live" }]);
    }
    if (fn === "flock_pod_finished_seen") { if (state.pods.pod) state.pods.pod.my_finished = false; return json(route, null); }
    if (fn === "flock_pod_leave") return json(route, null);
    if (fn === "flock_challenges_current") return json(route, state.challenges.filter((c) => c.state === "open"));
    if (fn === "flock_challenge") return json(route, state.challenges.filter((c) => c.challenge_id === args.p_id));
    if (fn === "flock_challenge_entries") return json(route, state.challengeEntries.filter((e) => e.challenge_id === args.p_id));
    if (fn === "flock_challenge_join" || fn === "flock_challenge_set_feature" || fn === "flock_challenge_entry_create") {
      const c =state.challenges.find((x) => x.challenge_id === args.p_id);
      if (!c) return json(route, { code: "P0002", message: "not found" }, 404);
      if (fn === "flock_challenge_join") {
        Object.assign(c, { joined: true, my_bird_id: args.p_bird_id, my_bird_name: "Echo", feature_ok: args.p_feature_ok, member_count: c.member_count + 1 });
        return json(route, null);
      }
      if (fn === "flock_challenge_set_feature") { c.feature_ok = args.p_ok; return json(route, null); }
      const id = `00000000-0000-4000-8000-0000000098${String(state.challengeEntries.length).padStart(2, "0")}`;
      state.challengeEntries.unshift({ post_id: id, challenge_id: c.challenge_id, author_id: userId, author_name: "Brittany K.", author_region: "Great Lakes", author_photo_path: null,
        author_is_founder: false, space: "challenge", region_slug: null, region_name: null, title: null, body: args.p_body, photo_count: 0, bird_id: null, bird_name: null,
        bird_has_photo: false, status: "live", review_note: null, created_at: new Date().toISOString(), edited_at: null, is_mine: true, comment_count: 0,
        great_job: 0, been_there: 0, rooting_for_you: 0, love_this: 0, mine: [], prompt: args.p_prompt });
      const p = c.prompts.find((x: any) => x.position === args.p_prompt);
      if (p) { p.done = true; c.done_count += 1; }
      c.finished = c.kind === "standalone" && c.prompts.every((x: any) => x.done);
      return json(route, id);
    }
    if (fn === "flock_challenge_finished") return json(route, state.challenges.find((x) => x.challenge_id === args.p_id)?.finished === true);
    if (fn === "flock_todays_idea") return json(route, state.idea ? [state.idea] : []);
    if (fn === "flock_idea_try") { if (state.idea) { state.idea.my_outcome = args.p_outcome; state.idea.my_bird_id = args.p_bird_id; } return json(route, null); }
    if (fn === "flock_report") return json(route, null);
    if (fn === "flock_notifications_list") {
      const f = args.p_filter;
      return json(route, state.notifications.filter((n) => f === "all" || (f === "replies" && n.kind === "reply") || (f === "cheers" && n.kind === "cheer") || (f === "chapter" && n.kind === "chapter")));
    }
    if (fn === "flock_notifications_mark_read") { for (const n of state.notifications) n.unread = false; return json(route, null); }
    if (fn === "flock_notifications_unread") return json(route, state.notifications.filter((n) => n.unread).length);
    if (fn === "flock_menu_counts") return json(route, [{ ...state.menuCounts }]);
    if (fn === "flock_mark_seen") { state.calls.push({ fn, args }); state.menuCounts[args.p_area] = 0; return json(route, null); }
    if (fn === "flock_can_review") return json(route, true);
    if (fn === "flock_review_post_spaces") return json(route, (args.p_post_ids as string[]).map((id) => state.posts.find((p) => p.post_id === id)).filter(Boolean).map((p) => ({ post_id: p!.post_id, space: p!.space, chapter_name: p!.space === "chapter" ? "Great Lakes" : null })));
    if (fn === "flock_review_counts") return json(route, [{ good: state.queue.filter((q) => q.item_type === "good").length, reports: state.queue.filter((q) => q.item_type === "report").length, events: state.queue.filter((q) => q.item_type === "event").length }]);
    if (fn === "flock_review_queue") return json(route, state.queue.filter((q) => args.p_filter === "all" || q.item_type === ({ good: "good", reports: "report", events: "event" } as Record<string, string>)[args.p_filter]));
    if (fn === "flock_remove_reported") { state.queue = state.queue.filter((q) => q.subject_id !== args.p_subject_id); return json(route, null); }
    if (fn === "flock_review_post" || fn === "flock_resolve_report" || fn === "flock_review_event") {
      if (fn === "flock_review_event") { state.queue = state.queue.filter((q) => q.subject_id !== args.p_event_id); return json(route, null); }
      state.queue = state.queue.filter((q) => q.subject_id !== (args.p_post_id ?? args.p_subject_id) || (fn === "flock_resolve_report" && args.p_action === "message"));
      return json(route, null);
    }
    return json(route, null);
  });
  return state;
}

async function open(browser: Browser, baseURL: string, opts: { admin: boolean; membersOpen?: boolean; size?: keyof typeof SIZES; setupDone?: boolean; region?: string; storagePhotos?: boolean; locale?: string; journeys?: JourneyMockOpts }): Promise<{ context: BrowserContext; page: Page; flockChunks: string[]; state: FlockState; journeys: JourneyState }> {
  const context = await browser.newContext({
    ...SIZES[opts.size ?? "phone"],
    locale: opts.locale ?? "en-US", serviceWorkers: "block", baseURL,
  });
  const fx = duoFixture(baseURL, Date.now());
  // membersOpen: opening day set and the members switch on (build C), so the
  // door is open to a signed-in non-admin too.
  fx.rpc.flock_enabled = opts.admin || !!opts.membersOpen;
  fx.rpc.is_admin = opts.admin;
  if (opts.locale === "nl-NL") for (const p of fx.tables.profiles) p.locale = "nl";
  if (opts.storagePhotos) storagePhotoPaths(fx);
  await mockDuo(context, fx);
  if (opts.storagePhotos) await storagePhotos(context, fx);
  const state = await mockFlock(context, fx.user.id, { setupDone: opts.setupDone ?? true, region: opts.region, admin: opts.admin });
  const journeys = await mockJourneys(context, opts.journeys ?? {}, (fx.tables as any).birds);
  // Hide the open-in-app strip on every page (a session-only choice).
  await context.addInitScript(() => { try { sessionStorage.setItem("kya:openInAppDismissed", "1"); } catch { /* ignore */ } });
  const flockChunks: string[] = [];
  context.on("request", (r) => { if (FLOCK_CHUNK.test(r.url())) flockChunks.push(r.url()); });
  const page = await context.newPage();
  return { context, page, flockChunks, state, journeys };
}

/** Bird photos the way production stores them: a path in the private
 *  bird-photos bucket, signed by Storage (the fixture's plain web URLs skip
 *  signing entirely, which is how a missing photo got past this check).
 *  Echo, Buzz and Willow have photos; Max has none. Willow's resized copy
 *  fails, so the original must take over. Every image request is counted. */
function storagePhotoPaths(fx: ReturnType<typeof duoFixture>) {
  for (const b of (fx.tables as any).birds) b.photo_url = b.name === "Max" ? null : `${fx.user.id}/${b.id}.jpg`;
}
async function storagePhotos(context: BrowserContext, fx: ReturnType<typeof duoFixture>) {
  const birds = (fx.tables as any).birds as { id: string; name: string; photo_url: string | null }[];
  const jpg = (await import("node:fs")).readFileSync("public/brand/email/juno.jpg");
  const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
  const willow = birds.find((b) => b.name === "Willow")!.id;
  // Single sign (with or without a resize) and the batch sign.
  await context.route(`${MOCK}/storage/v1/object/sign/**`, async (route) => {
    const req = route.request();
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    const path = new URL(req.url()).pathname.replace("/storage/v1/object/sign/bird-photos", "").replace(/^\//, "");
    if (req.method() === "POST") {
      const body = req.postDataJSON() ?? {};
      if (!path) {
        return route.fulfill({ status: 200, contentType: "application/json", headers: cors,
          body: JSON.stringify((body.paths as string[]).map((p) => ({ path: p, signedURL: `/object/sign/bird-photos/${p}?token=t`, error: null }))) });
      }
      const signedURL = body.transform ? `/render/image/sign/bird-photos/${path}?token=t` : `/object/sign/bird-photos/${path}?token=t`;
      return route.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify({ signedURL }) });
    }
    return route.fulfill({ status: 200, contentType: "image/jpeg", body: jpg });
  });
  await context.route(`${MOCK}/storage/v1/render/image/sign/**`, (route) =>
    route.request().url().includes(willow) ? route.fulfill({ status: 404, body: "" }) : route.fulfill({ status: 200, contentType: "image/jpeg", body: jpg }));
}

// ---- Journeys (step 3) --------------------------------------------------------
// Seven of the fourteen skills, with the 1.20a draft text (e2e/journey-fixture.json):
// a description (`purpose`), safety notes and no tips. `history_milestones` are
// the old journey_template_milestones rows, kept only as history: journeys
// started before the redesign (`done` below) still have milestone rows, and a
// journey started now gets none (1.20a).
const JOURNEY_TEMPLATES = JSON.parse(readFileSync(`${process.cwd()}/e2e/journey-fixture.json`, "utf8")) as {
  id: string; slug: string; name: string; tier: string; purpose: string; safety_notes: string[]; tips: string[];
  history_milestones: { position: number; title: string; ask: string; done_line: string }[];
}[];
/** A journey already under way: which template (or your own skill), and, for one
 *  started before the redesign, how many of its old milestones were done. */
type SeedJourney = {
  id: string; birdName: string; slug?: string; custom?: { name: string; milestones: string[]; description?: string }; done: number; status?: string; pausedReason?: string;
  /** Diet conversion's vet card answer. */
  vetCheck?: "talked" | "will_call";
  lastPostedDaysAgo?: number; visibility?: string;
  /** Someone else's journey (a made-up member), not one of the signed-in owner's birds. */
  owner?: string; region?: string;
  /** How many clips it has: the first is the day-one clip, one is a Question, the newest is a Big moment. */
  clips?: number; followers?: number; following?: boolean;
};
type JourneyMockOpts = {
  tier?: "free" | "flock"; openCustom?: number; knownSlugs?: string[];
  seed?: SeedJourney[]; canAddClip?: boolean;
  weight?: {
    level: "none" | "notice" | "pause"; start: number; now: number;
    /** The smoothed rules (journey_weight_check since 20261108160000). */
    avg?: number; pauseKind?: "drop" | "slide" | "sudden"; recheck?: boolean; missed?: boolean;
    excluded?: { grams: number; daysAgo: number; reason: "other_time" | "unconfirmed" }[];
    /** The starting week is over (diet_starting_weight, 20261125030000); default true. */
    startSet?: boolean;
  };
  /** Today's "Weigh [Bird] today" list. */
  weighReminders?: { journey_id: string; bird_id: string; bird_name: string; days_since_weigh: number }[];
  /** Finished members' tips, by template slug (the database gives free accounts none). */
  finisherTips?: Record<string, string[]>;
};
type JourneyState = { starts: Record<string, any>[]; known: Record<string, any>[]; calls: { fn: string; args: Record<string, any> }[] };

/** Journey tables and functions, answered the way the database would for a
 *  member of `tier` (admins are "flock"). Records every call. */
async function mockJourneys(context: BrowserContext, opts: JourneyMockOpts, birds: { id: string; name: string }[]): Promise<JourneyState> {
  const state: JourneyState = { starts: [], known: [], calls: [] };
  const tier = opts.tier ?? "flock";
  const limits = {
    free: { max_clip_seconds: 60, max_clips_per_journey: 10, max_open_custom: 1, max_upload_bytes: 262144000, can_use_premium: false, can_share: false, can_view_community: false },
    flock: { max_clip_seconds: 1200, max_clips_per_journey: null, max_open_custom: null, max_upload_bytes: 2000000000, can_use_premium: true, can_share: true, can_view_community: true },
  }[tier];
  const json = (route: Route, body: unknown, status = 200) =>
    route.fulfill({ status, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(body) });
  const journeys = new Map<string, any>();
  const lastPosted = new Map<string, string>();
  /** `history`: a journey started before the redesign, which keeps its milestone rows. */
  const make = (id: string, birdId: string, tp: (typeof JOURNEY_TEMPLATES)[number] | undefined, custom: { name: string; milestones?: string[] | null; description?: string | null } | null, extra: Record<string, any>, history = false) => {
    const ms = !history ? [] : tp ? tp.history_milestones.map((m) => ({ title: m.title, words: { ask: m.ask, done_line: m.done_line } })) : (custom!.milestones ?? []).map((title) => ({ title, words: null }));
    return {
      id, bird_id: birdId, template_id: tp?.id ?? null, custom_name: custom?.name ?? null, status: "active", visibility: "community", rhythm: "most_days",
      started_at: new Date(Date.now() - 16 * 86_400_000).toISOString(), finished_at: null as string | null, paused_reason: null, vet_check: null, vet_remind_after: null,
      custom_description: custom?.description ?? null, source_journey_id: null as string | null,
      template: tp ? { name: tp.name, slug: tp.slug } : null, bird: { name: birds.find((b) => b.id === birdId)?.name ?? "", passed_at: null },
      milestones: ms.map((m, i) => ({ id: `${id}-m${i + 1}`, position: i + 1, title: m.title, state: "todo", reached_at: null, shared_at: null, words: m.words })),
      ...extra,
    };
  };
  const updates = new Map<string, any[]>();
  /** Updates posted during the test. */
  const posted: { update_id: string; journey_id: string; caption: string | null; is_question: boolean; is_day_one: boolean; created_at: string }[] = [];
  /** "This was a big moment" updates (the newest of each seeded journey with 2+ clips, and new posts that say so). */
  const bigMoments = new Set<string>();
  const follows = new Set<string>();
  /** CR4: journeys whose stories were opened (journey_story_mark_seen). */
  const storySeen = new Set<string>();
  const meta = new Map<string, { owner: string; region: string | null; mine: boolean; followers: number }>();
  for (const sj of opts.seed ?? []) {
    const bird = birds.find((b) => b.name === sj.birdName) ?? { id: `00000000-0000-4000-8000-0000000075${sj.id.slice(-2)}`, name: sj.birdName };
    const j = make(sj.id, bird.id, JOURNEY_TEMPLATES.find((x) => x.slug === sj.slug), sj.custom ?? null,
      { status: sj.status ?? "active", paused_reason: sj.pausedReason ?? null, visibility: sj.visibility ?? "community", vet_check: sj.vetCheck ?? null }, sj.done > 0);
    j.milestones.forEach((m: any, i: number) => { if (i < sj.done) m.state = "reached"; });
    if (j.status === "finished") j.finished_at = new Date(Date.now() - 3_600_000).toISOString();
    journeys.set(sj.id, j);
    if (sj.lastPostedDaysAgo != null) lastPosted.set(sj.id, new Date(Date.now() - sj.lastPostedDaysAgo * 86_400_000).toISOString());
    if (sj.owner) j.bird = { name: sj.birdName, passed_at: null };
    meta.set(sj.id, { owner: sj.owner ?? "Brittany K.", region: sj.region ?? null, mine: !sj.owner, followers: sj.followers ?? 0 });
    if (sj.following) follows.add(sj.id);
    const n = sj.clips ?? 0;
    updates.set(sj.id, Array.from({ length: n }, (_, k) => {
      const newest = k === n - 1;
      return {
        update_id: `${sj.id.slice(0, -4)}${String(9000 + k)}`, has_clip: true, caption: newest ? `${sj.birdName} did it!` : k === 1 ? "Almonds or walnuts?" : null,
        is_question: k === 1 && n > 2, is_day_one: k === 0, is_milestone: newest && n > 1, milestone_position: newest && n > 1 ? sj.done : 1,
        created_at: new Date(Date.now() - (n - k) * 2 * 86_400_000).toISOString(),
        great_job: newest ? 3 : 0, been_there: 0, rooting_for_you: 0, love_this: 0, mine: [],
      };
    }).reverse());
    if (n > 1) bigMoments.add(`${sj.id}:${updates.get(sj.id)![0].update_id}`);
  }
  const card = (j: any) => {
    const m = meta.get(j.id) ?? { owner: "Brittany K.", region: null, mine: true, followers: 0 };
    const tp = JOURNEY_TEMPLATES.find((x) => x.id === j.template_id);
    const done = j.milestones.filter((x: any) => x.state !== "todo").length;
    return {
      journey_id: j.id, bird_id: j.bird_id, bird_name: j.bird?.name ?? "", bird_has_photo: false, skill: tp?.name ?? j.custom_name,
      template_slug: tp?.slug ?? null, category: tp ? (["wave", "spin"].includes(tp.slug) ? "tricks" : "foundations") : null, template_tier: tp?.tier ?? null,
      status: j.status, visibility: j.visibility, started_at: j.started_at, finished_at: j.finished_at, done, total: j.milestones.length,
      next_title: j.milestones.find((x: any) => x.state === "todo")?.title ?? null, owner_id: "00000000-0000-4000-8000-0000000076aa",
      owner_name: m.owner, followers: m.followers + (follows.has(j.id) ? 1 : 0), following: follows.has(j.id), is_mine: m.mine,
      last_activity: lastPosted.get(j.id) ?? j.started_at,
    };
  };
  await context.route(`${MOCK}/rest/v1/journey_templates**`, (route) => json(route, JOURNEY_TEMPLATES));
  const dayAt = (daysAgo: number) => { const d = new Date(Date.now() - daysAgo * 86_400_000); d.setUTCHours(8, 30, 0, 0); return d.toISOString(); };
  await context.route(`${MOCK}/rest/v1/weight_entries**`, (route) => json(route, opts.weight ? [
    { grams: opts.weight.start, measured_at: dayAt(14) },
    ...(opts.weight.excluded ?? []).map((x) => ({ grams: x.grams, measured_at: dayAt(x.daysAgo) })),
    { grams: opts.weight.avg ?? opts.weight.now, measured_at: dayAt(2) },
    { grams: opts.weight.now, measured_at: dayAt(1) },
  ].sort((a, b) => a.measured_at.localeCompare(b.measured_at)) : []));
  await context.route(`${MOCK}/rest/v1/journey_updates**`, (route) => {
    const url = new URL(route.request().url());
    if ((url.searchParams.get("select") ?? "").startsWith("journey_id")) return json(route, [...lastPosted].map(([journey_id, created_at]) => ({ journey_id, created_at })));
    // One journey's own updates (the household reads the table): the share card's big moment.
    const jid = url.searchParams.get("journey_id")?.replace(/^eq\./, "");
    if (jid) return json(route, [...(updates.get(jid) ?? []), ...posted.filter((p) => p.journey_id === jid)].map((u) => ({
      id: u.update_id, clip_ref: "cfstream:0123456789abcdef", caption: u.caption, is_question: u.is_question, is_day_one: u.is_day_one,
      is_big_moment: bigMoments.has(`${jid}:${u.update_id}`), milestone_position: null, created_at: u.created_at,
    })));
    return json(route, []);
  });
  await context.route(`${MOCK}/rest/v1/bird_skills**`, (route) => {
    const known = JOURNEY_TEMPLATES.filter((x) => (opts.knownSlugs ?? []).includes(x.slug));
    return json(route, known.map((x) => ({ id: `skill-${x.slug}`, name: x.name, template_id: x.id, source: "known" })));
  });
  await context.route(`${MOCK}/rest/v1/journeys**`, (route) => {
    const url = new URL(route.request().url());
    const id = url.searchParams.get("id")?.replace(/^eq\./, "");
    if (id) {
      const j = journeys.get(id);
      return j ? json(route, j) : json(route, { code: "PGRST116" }, 406);
    }
    const status = url.searchParams.get("status")?.replace(/^eq\./, "");
    // The table only ever returns the household's own journeys (RLS).
    return json(route, [...journeys.values()].filter((j) => (meta.get(j.id)?.mine ?? true) && (!status || j.status === status)));
  });
  await context.route(`${MOCK}/rest/v1/rpc/journey_*`, async (route) => {
    const fn = new URL(route.request().url()).pathname.split("/").pop()!;
    const args = (route.request().postDataJSON() ?? {}) as Record<string, any>;
    state.calls.push({ fn, args });
    const j = journeys.get(args.p_journey_id);
    if (fn === "journey_weigh_reminders") return json(route, opts.weighReminders ?? []);
    if (fn === "journey_my_access") return json(route, [{ tier, open_custom: opts.openCustom ?? 0, ...limits }]);
    if (fn === "journey_clip_allowance") {
      const can = opts.canAddClip ?? true;
      return json(route, [{ max_seconds: limits.max_clip_seconds, max_upload_bytes: limits.max_upload_bytes, clips_used: can ? 2 : (limits.max_clips_per_journey ?? 0), clips_max: limits.max_clips_per_journey, can_add: can }]);
    }
    if (fn === "journey_start") {
      state.starts.push(args);
      const id = `00000000-0000-4000-8000-0000000072${String(state.starts.length).padStart(2, "0")}`;
      const tp = JOURNEY_TEMPLATES.find((x) => x.slug === args.p_template_slug);
      const jn = make(id, args.p_bird_id, tp, tp ? null : { name: args.p_custom_name, description: args.p_custom_description ?? null },
        { visibility: args.p_visibility, rhythm: args.p_rhythm, started_at: new Date().toISOString() });
      journeys.set(id, jn);
      return json(route, id);
    }
    // Skills from the Flock (1.20c): other members' own community journeys with an update.
    const memberSkill = (x: any) => !x.template_id && x.visibility === "community" && !(meta.get(x.id)?.mine ?? true) && (updates.get(x.id) ?? []).length > 0;
    if (fn === "journey_member_skills") {
      if (tier === "free") return json(route, []);
      const q = String(args.p_q ?? "").toLowerCase();
      return json(route, [...journeys.values()].filter(memberSkill)
        .filter((x) => !q || `${x.custom_name} ${x.custom_description ?? ""}`.toLowerCase().includes(q))
        .map((x) => ({ ...card(x), skill: x.custom_name, description: x.custom_description, updates: (updates.get(x.id) ?? []).length })));
    }
    if (fn === "journey_custom_about") {
      if (!j || j.template_id) return json(route, []);
      const src = j.source_journey_id ? journeys.get(j.source_journey_id) : undefined;
      return json(route, [{ description: j.custom_description, is_member_skill: memberSkill(j), source_journey_id: src?.id ?? null, source_bird_name: src?.bird?.name ?? null }]);
    }
    if (fn === "journey_start_member_skill") {
      const src = journeys.get(args.p_source_id);
      state.starts.push(args);
      const id = `00000000-0000-4000-8000-0000000072${String(state.starts.length).padStart(2, "0")}`;
      const jn = make(id, args.p_bird_id, undefined, { name: src.custom_name, description: src.custom_description },
        { visibility: args.p_visibility, rhythm: args.p_rhythm, started_at: new Date().toISOString(), source_journey_id: src.id });
      journeys.set(id, jn);
      return json(route, id);
    }
    if (fn === "journey_post_update") {
      const id = `00000000-0000-4000-8000-0000000073${String(posted.length + 10).padStart(2, "0")}`;
      posted.push({ update_id: id, journey_id: args.p_journey_id, caption: args.p_caption, is_question: /\?/.test(args.p_caption ?? ""), is_day_one: false, created_at: new Date().toISOString() });
      if (args.p_big_moment) bigMoments.add(`${args.p_journey_id}:${id}`);
      return json(route, id);
    }
    if (fn === "journey_finish" && j) {
      j.status = args.p_how === "learned" ? "finished" : "happy_where_we_are";
      j.finished_at = new Date().toISOString(); j.paused_reason = null;
      return json(route, j.status);
    }
    if (fn === "journey_vet_sign_tiers") return json(route, [
      ...["fluffed up all day", "sleeping a lot", "isn't eating", "tail bobbing", "bleeding"].map((phrase) => ({ phrase, tier: "today" })),
      ...["won't stop bleeding", "teflon fumes", "ate chocolate"].map((phrase) => ({ phrase, tier: "urgent" })),
    ]);
    if (fn === "journey_big_moments") return json(route, (updates.get(args.p_journey_id) ?? []).filter((u) => bigMoments.has(`${args.p_journey_id}:${u.update_id}`)).map((u) => ({ update_id: u.update_id })));
    if (fn === "journey_following_latest") {
      return json(route, [...journeys.values()].filter((x) => follows.has(x.id)).map((x) => ({ journey_id: x.id, update_id: (updates.get(x.id) ?? [])[0]?.update_id ?? null })));
    }
    // CR4: the Feed's Journeys row. Followed first, then other members'
    // community journeys with a clip; a ring until the stories are opened.
    if (fn === "journey_story_row") {
      if (tier === "free") return json(route, []);
      const row = (x: any, source: "following" | "community") => {
        const c = card(x); const latest = (updates.get(x.id) ?? [])[0]?.update_id ?? null;
        return { journey_id: x.id, bird_id: x.bird_id, bird_name: c.bird_name, bird_has_photo: false, skill: c.skill, status: x.status,
          started_at: x.started_at, is_mine: c.is_mine, source, latest_update_id: latest, unseen: !!latest && !storySeen.has(x.id) };
      };
      const all = [...journeys.values()];
      return json(route, [
        ...all.filter((x) => follows.has(x.id)).map((x) => row(x, "following")),
        ...all.filter((x) => !follows.has(x.id) && x.visibility === "community" && !(meta.get(x.id)?.mine ?? true) && (updates.get(x.id) ?? []).length > 0)
          .map((x) => row(x, "community")),
      ].slice(0, args.p_limit ?? 12));
    }
    if (fn === "journey_story_mark_seen") { storySeen.add(args.p_journey_id); return json(route, null); }
    if (fn === "journey_skill_journeys") {
      if (tier === "free") return json(route, []);
      return json(route, [...journeys.values()].filter((x) => x.visibility === "community" && !(meta.get(x.id)?.mine ?? true)).map(card)
        .filter((c) => c.template_slug === args.p_template_slug));
    }
    if (fn === "journey_moment_cards") {
      return json(route, [...journeys.values()].filter((x) => follows.has(x.id)).flatMap((x) => {
        const c = card(x); const m = meta.get(x.id);
        const base = { journey_id: x.id, bird_id: x.bird_id, bird_name: c.bird_name, bird_has_photo: false, skill: c.skill, template_slug: c.template_slug,
          owner_name: m?.owner ?? null, owner_region: m?.region ?? null };
        const big = (updates.get(x.id) ?? []).filter((u) => bigMoments.has(`${x.id}:${u.update_id}`)).map((u) => ({ ...base, card_kind: "big_moment", update_id: u.update_id,
          happened_at: new Date(Date.now() - 2 * 3_600_000).toISOString(), caption: u.caption, has_clip: true,
          great_job: 12, been_there: 4, rooting_for_you: 0, love_this: 0, mine: [] }));
        const learned = x.status === "finished" ? [{ ...base, card_kind: "learned", update_id: null, happened_at: x.finished_at, caption: null, has_clip: false,
          great_job: 0, been_there: 0, rooting_for_you: 0, love_this: 0, mine: [] }] : [];
        return [...big, ...learned];
      }));
    }
    if (fn === "journey_view") return json(route, j ? [card(j)] : []);
    if (fn === "journey_finisher_tips_for") {
      const list = tier === "free" ? [] : (opts.finisherTips?.[args.p_template_slug] ?? []);
      return json(route, list.map((body, k) => ({ body, created_at: new Date(Date.now() - k * 86_400_000).toISOString(), total: list.length })));
    }
    if (fn === "journey_view_updates") return json(route, updates.get(args.p_journey_id) ?? []);
    if (fn === "journey_view_milestones") return json(route, j ? j.milestones.map((m: any) => ({ milestone_position: m.position, title: m.title, state: m.state, reached_at: m.reached_at })) : []);
    if (fn === "journey_feed") {
      const all = [...journeys.values()].filter((x) => x.visibility === "community").map(card);
      const f = args.p_filter;
      return json(route, all.filter((c) => f === "for_you" || (f === "following" && c.following) || (f === "tricks" && c.category === "tricks") || (f === "basics" && c.template_tier === "free")));
    }
    if (fn === "journey_following") return json(route, [...journeys.values()].filter((x) => follows.has(x.id)).map(card));
    if (fn === "journey_milestone_cards") {
      return json(route, [...journeys.values()].filter((x) => follows.has(x.id)).flatMap((x) => {
        const c = card(x); const m = meta.get(x.id);
        return x.milestones.filter((mm: any) => mm.state === "reached").slice(-1).map((mm: any) => ({
          journey_id: x.id, milestone_id: `${x.id}-m${mm.position}`, bird_id: x.bird_id, bird_name: c.bird_name, bird_has_photo: false, skill: c.skill,
          owner_name: m?.owner ?? null, owner_region: m?.region ?? null, milestone_position: mm.position, total: c.total, title: mm.title,
          reached_at: new Date(Date.now() - 2 * 3_600_000).toISOString(), update_id: (updates.get(x.id) ?? [])[0]?.update_id ?? null,
          caption: (updates.get(x.id) ?? [])[0]?.caption ?? null, has_clip: (updates.get(x.id) ?? []).length > 0,
          great_job: 12, been_there: 4, rooting_for_you: 0, love_this: 0, mine: [],
        }));
      }));
    }
    if (fn === "journey_follow") { if (args.p_follow) follows.add(args.p_journey_id); else follows.delete(args.p_journey_id); return json(route, (meta.get(args.p_journey_id)?.followers ?? 0) + (args.p_follow ? 1 : 0)); }
    if (fn === "journey_react") return json(route, null);
    if (fn === "journey_set_status" && j) { j.status = args.p_status; return json(route, null); }
    // journey_reach_milestone and journey_share_milestone are gone from the app
    // (1.20): nothing marks or shares a milestone. Any call is recorded in
    // state.calls and answered null, and the journeys tests fail on it.
    if (fn === "journey_set_visibility" && j) { j.visibility = args.p_visibility; return json(route, null); }
    if (fn === "journey_set_vet_check" && j) {
      if (args.p_choice === "remind_later") j.vet_remind_after = new Date(Date.now() + 3 * 86_400_000).toISOString();
      else { j.vet_check = args.p_choice; j.vet_remind_after = null; }
      return json(route, null);
    }
    if (fn === "journey_resume_after_vet" && j) { j.status = "active"; j.paused_reason = null; return json(route, null); }
    if (fn === "journey_weight_check") {
      const w = opts.weight;
      const avg = w ? (w.avg ?? w.now) : null;
      return json(route, [{ start_grams: w?.start ?? null, current_grams: w?.now ?? null, avg_grams: avg, drop_pct: w && avg != null ? Math.round((w.start - avg) / w.start * 1000) / 10 : null,
        level: j?.paused_reason === "weight_drop" ? "pause" : (w?.level ?? "none"), paused: j?.paused_reason === "weight_drop",
        pause_kind: j?.paused_reason === "weight_drop" ? (w?.pauseKind ?? "drop") : null, recheck: !!w?.recheck, recheck_grams: null,
        missed: !!w?.missed, days_since_weigh: w?.missed ? 3 : 1, usual_meal: w?.excluded ? "before_meal" : null,
        excluded: [...(w?.excluded ?? []).map((x) => ({ grams: x.grams, measured_at: dayAt(x.daysAgo), reason: x.reason })),
          ...(w?.recheck ? [{ grams: w.now, measured_at: dayAt(1), reason: "pending" }] : [])],
        window_from: new Date(Date.now() - 16 * 86_400_000).toISOString(), window_to: new Date(Date.now() - 9 * 86_400_000).toISOString(),
        start_set: w ? (w.startSet ?? true) : false, start_set_at: w && (w.startSet ?? true) ? new Date(Date.now() - 9 * 86_400_000).toISOString() : null }]);
    }
    return json(route, null);
  });
  await context.route(`${MOCK}/rest/v1/rpc/bird_set_known_skills`, (route) => {
    state.known.push(route.request().postDataJSON());
    return json(route, 2);
  });
  return state;
}

// Community code chunks (FlockHealthDuo is the care app's, not Community's).
const FLOCK_CHUNK = /\/assets\/(?!FlockHealthDuo)(Flock\w+|SpacesSheet|SideMenu|CommentThread|ReportSheet|IdeaParts|EventParts|PodParts|admin\.(?:review|ideas|library|pods)|Library(?:Parts|Filters|Desktop)|AdminOnly|Post(?:Compose|Feed|Parts)|Journey\w+|[jJ]ourney\w*(\.[\w$-]+)*|flock\w*(\.[\w$-]+)*)-[\w-]+\.js/;

const tabs = (page: Page) => page.locator("nav[aria-label='Community']:visible [data-flock-tab]");
/** Each tab icon (components/flock/NavIcons.tsx): its size, whether it's
 *  hidden from screen readers, whether its outline matches its label, and its
 *  fill (null on every tab but the lit one). */
const tabIcons = (items: Locator) => items.evaluateAll((els) => els.map((e) => {
  const svg = e.querySelector("svg")!;
  const fills = [...svg.querySelectorAll("rect, path")].map((s) => s.getAttribute("fill")).filter((f) => f && f !== "none");
  return { size: svg.getBoundingClientRect().width, hidden: svg.getAttribute("aria-hidden"), matches: getComputedStyle(svg).stroke === getComputedStyle(e).color, fill: fills[0] ?? null };
}));
const iconRow = (size: number, lit: number, fill: string) => [0, 1, 2, 3].map((i) => ({ size, hidden: "true", matches: true, fill: i === lit ? fill : null }));

test.describe("as an admin, on a phone", () => {
  test("Feed: header, the bar in order, a space is the title (CR5)", async ({ browser, baseURL }) => {
    const { context, page } = await open(browser, baseURL!, { admin: true });
    await page.goto("/flock");
    await expect(page.getByRole("heading", { level: 1, name: "Feed" })).toBeVisible();
    // CR1: the menu tile, the wordmark and the Updates bell; no Spaces button or avatar.
    const header = page.locator("header").first();
    await expect(header.getByRole("button", { name: "Menu" })).toBeVisible();
    await expect(header.getByText("Kya & Co.", { exact: true })).toBeVisible();
    await expect(header.getByRole("link", { name: "Updates" })).toHaveAttribute("href", "/flock/you/notifications");
    await expect(page.getByTestId("flock-updates-dot")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Spaces" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "You", exact: true })).toHaveCount(0);
    // Feed, Journeys, the gold Add something button, Library, My birds; no Chapter.
    await expect(tabs(page)).toHaveText(["Feed", "Journeys", "Library", "My birds"]);
    const bar = page.locator("nav[aria-label='Community']:visible > div > *");
    await expect(bar).toHaveCount(5);
    await expect(bar.nth(2)).toHaveAttribute("data-flock-add");
    await expect(bar.nth(2)).toHaveAccessibleName("Add something");
    await expect(tabs(page).first()).toHaveAttribute("aria-current", "page");
    await expect(tabs(page).last()).toHaveAttribute("href", "/dashboard");
    // Brittany's icons: 24px, only the lit tab filled, in her green.
    await expect.poll(() => tabIcons(tabs(page))).toEqual(iconRow(24, 0, "#CDE9A4"));

    // CR5: no space chips and no compose prompt; posting is the center plus.
    await expect(page.getByRole("group", { name: "Filter Today" })).toHaveCount(0);
    await expect(page.getByTestId("compose-prompt")).toHaveCount(0);
    await expect(page.getByTestId("feed-clear")).toHaveCount(0);
    await expect(page.getByTestId("flock-empty")).toContainText("This is where the Flock's days come together.");

    // A space (from the menu, or a link): its name is the title, and "Feed ×" goes back.
    await page.goto("/flock?space=good");
    await expect(page.getByRole("heading", { level: 1, name: "Do good" })).toBeVisible();
    await expect(page.getByTestId("flock-empty")).toContainText("Rescue stories");
    await expect(page.getByTestId("feed-clear")).toHaveAccessibleName("Show the whole Feed");
    await expect(tabs(page).first()).toHaveAttribute("aria-current", "page");
    await page.getByTestId("feed-clear").click();
    await expect(page).toHaveURL(/\/flock$/);
    await expect(page.getByRole("heading", { level: 1, name: "Feed" })).toBeVisible();
    await context.close();
  });

  test("Add something: the gold button opens the sheet, Escape and Close close it; the bell's dot follows unread notifications", async ({ browser, baseURL }) => {
    const { context, page, state } = await open(browser, baseURL!, { admin: true });
    state.notifications.push({ ids: ["n1"], kind: "reply", actor_name: "Priya S.", others: 0, subject_type: "comment", subject_id: "c1", detail: "reply", note: null,
      post_id: null, post_title: null, post_space: null, journey_id: null, bird_name: null, skill: null, milestone_title: null, region_name: null,
      created_at: new Date(Date.now() - 60_000).toISOString(), unread: true });
    await page.goto("/flock/journeys");
    const add = page.getByRole("button", { name: "Add something" });
    const sheet = page.getByRole("dialog", { name: "Add something" });

    await add.click();
    await expect(sheet).toBeVisible();
    await expect(sheet.getByRole("button", { name: "Close" })).toBeFocused();
    await page.keyboard.press("Tab");
    expect(await sheet.evaluate((d) => d.contains(document.activeElement))).toBe(true);
    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();
    await expect(add).toBeFocused();
    await add.click();
    await sheet.getByRole("button", { name: "Close" }).click();
    await expect(sheet).toBeHidden();
    // The center button is never a lit tab.
    await expect(add).not.toHaveAttribute("aria-current", /.*/);

    // One unread notification: the bell has its dot until the list is opened.
    const bell = page.locator("header").first().getByRole("link", { name: "Updates, new activity" });
    await expect(bell).toBeVisible();
    await expect(page.getByTestId("flock-updates-dot")).toBeVisible();
    await bell.click();
    await expect(page).toHaveURL(/\/flock\/you\/notifications$/);
    await expect.poll(() => state.calls.some((c) => c.fn === "flock_notifications_mark_read")).toBe(true);
    await page.goto("/flock/library");
    await expect(page.locator("header").first().getByRole("link", { name: "Updates" })).toBeVisible();
    await expect(page.getByTestId("flock-updates-dot")).toHaveCount(0);
    await context.close();
  });

  test("Side menu (CR2): the drawer in the mockup's order, spaces, your profile and posts, Escape returns focus", async ({ browser, baseURL }) => {
    const { context, page, state } = await open(browser, baseURL!, { admin: true, setupDone: true });
    const me = state.profile!.user_id;
    state.posts.push({ post_id: "00000000-0000-4000-8000-0000000c2001", author_id: me, author_name: "Brittany K.", space: "learn", title: null,
      body: "Kiwi tried the new foraging box.", status: "live", created_at: new Date(Date.now() - 3_600_000).toISOString() });
    await page.goto("/flock");
    const menuButton = page.locator("header").first().getByRole("button", { name: "Menu" });
    const menu = page.getByRole("dialog", { name: "Kya & Co." });

    await menuButton.click();
    await expect(menu).toBeVisible();
    await expect(menu.getByRole("button", { name: "Close menu" })).toBeFocused();
    // Exactly the mockup's order.
    const items = menu.locator("[data-menu], [data-menu-space]");
    expect(await items.evaluateAll((els) => els.map((e) => e.getAttribute("data-menu") ?? `space:${e.getAttribute("data-menu-space")}`))).toEqual([
      "guidelines", "feed", "space:start", "space:learn", "space:good", "journeys", "chapter", "events", "home", "sits", "profile", "notifications", "settings",
    ]);
    await expect(menu.getByRole("link", { name: /Community guidelines/ })).toHaveAttribute("href", "/flock/guidelines");
    await expect(menu.locator("[data-menu='feed']")).toHaveAttribute("aria-current", "page");
    await expect(menu.locator("[data-menu-space='learn']")).toContainText("Flock talk");
    await expect(menu.locator("[data-menu-space='learn']")).toContainText("Questions, small wins, and everyday life with your birds");
    await expect(menu.locator("[data-menu-space='start']")).toContainText("Say hello and ask your first questions");
    await expect(menu.locator("[data-menu-space='good']")).toContainText("Rescue, conservation, and ways to help");
    await expect(menu.locator("[data-menu='chapter']")).toHaveText("Great Lakes chapter");
    await expect(menu.locator("[data-menu='chapter']")).toHaveAttribute("href", "/flock/chapter");
    await expect(menu.locator("[data-menu='events']")).toHaveAttribute("href", "/flock/chapter?tab=events");
    await expect(menu.locator("[data-menu='home']")).toHaveAttribute("href", "/dashboard");
    await expect(menu.locator("[data-menu='sits']")).toHaveAttribute("href", "/sits");
    await expect(menu.locator("[data-menu='profile']")).toContainText("Your profile and posts");
    await expect(menu.locator("[data-menu='notifications']")).toHaveAttribute("href", "/flock/you/notifications");
    await expect(menu.locator("[data-menu='settings']")).toHaveAttribute("href", "/flock/you");
    // Tab stays inside; Escape closes and focus goes back to the menu tile.
    for (let i = 0; i < 15; i++) await page.keyboard.press("Tab");
    expect(await menu.evaluate((d) => d.contains(document.activeElement))).toBe(true);
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await expect(menuButton).toBeFocused();

    // A space: the Feed narrows to it, the menu closes, and its row is lit next time.
    await menuButton.click();
    await menu.locator("[data-menu-space='learn']").click();
    await expect(page).toHaveURL(/\/flock\?space=learn$/);
    await expect(menu).toBeHidden();
    await expect(page.getByRole("heading", { level: 1, name: "Flock talk" })).toBeVisible();
    await menuButton.click();
    await expect(menu.locator("[data-menu-space='learn']")).toHaveAttribute("aria-current", "page");
    await expect(menu.locator("[data-menu='feed']")).not.toHaveAttribute("aria-current", /.*/);
    // Feed clears the space and closes it.
    await menu.locator("[data-menu='feed']").click();
    await expect(page).toHaveURL(/\/flock$/);
    await expect(menu).toBeHidden();

    // Your profile and posts.
    await menuButton.click();
    await menu.locator("[data-menu='profile']").click();
    await expect(page).toHaveURL(new RegExp(`/flock/members/${me}$`));
    const posts = page.getByTestId("member-posts");
    await expect(posts.getByRole("heading", { name: "Your posts" })).toBeVisible();
    await expect(posts).toContainText("Kiwi tried the new foraging box.");
    expect(state.calls.some((c) => c.fn === "flock_member_posts" && c.args.p_user_id === me)).toBe(true);
    await context.close();
  });

  test("Side menu with no chapter: no chapter tile, and Events says it's coming soon", async ({ browser, baseURL }) => {
    const { context, page } = await open(browser, baseURL!, { admin: true, setupDone: true, region: "other" });
    await page.goto("/flock/journeys");
    await page.locator("header").first().getByRole("button", { name: "Menu" }).click();
    const menu = page.getByRole("dialog", { name: "Kya & Co." });
    await expect(menu.locator("[data-menu='journeys']")).toBeVisible();
    await expect(menu.locator("[data-menu='chapter']")).toHaveCount(0);
    await expect(menu.locator("[data-menu='events']")).toHaveAttribute("href", "/flock/events");
    await menu.locator("[data-menu='events']").click();
    await expect(page).toHaveURL(/\/flock\/events$/);
    await expect(page.getByRole("heading", { level: 1, name: "Events" })).toBeVisible();
    await expect(page.getByTestId("flock-empty")).toContainText("Events are coming soon");
    // No tab is lit on Events (loaded fresh, as the Chapter check does).
    await page.goto("/flock/events");
    await expect(page.getByTestId("flock-empty")).toContainText("Events are coming soon");
    await expect(page.locator("nav[aria-label='Community']:visible [data-flock-tab][aria-current='page']")).toHaveCount(0);
    await context.close();
  });

  test("Menu badges (CR3): counts on the spaces, Journeys and the chapter, 9+, the tile's dot, and opening an area clears it", async ({ browser, baseURL }) => {
    const { context, page, state } = await open(browser, baseURL!, { admin: true, setupDone: true });
    state.menuCounts = { start: 0, learn: 12, good: 0, journeys: 2, chapter: 1 };
    await page.goto("/flock/library");
    const menuButton = page.locator("header").first().getByRole("button", { name: "Menu" });
    const menu = page.getByRole("dialog", { name: "Kya & Co." });
    await expect(page.getByTestId("flock-menu-dot")).toBeVisible();
    await expect(menuButton).toHaveAttribute("aria-label", "Menu, new activity");

    await menuButton.click();
    await expect(menu.locator("[data-menu-badge='learn'] [aria-hidden='true']")).toHaveText("9+");
    await expect(menu.locator("[data-menu-badge='learn'] .sr-only")).toHaveText("9+ new");
    await expect(menu.locator("[data-menu-badge='journeys'] [aria-hidden='true']")).toHaveText("2");
    await expect(menu.locator("[data-menu-badge='chapter'] [aria-hidden='true']")).toHaveText("1");
    await expect(menu.locator("[data-menu-badge='start']")).toHaveCount(0);
    await expect(menu.locator("[data-menu-badge='good']")).toHaveCount(0);
    await expect(menu.locator("[data-menu-badge='events']")).toHaveCount(0);

    // Opening a space clears its badge; the others stay.
    await menu.locator("[data-menu-space='learn']").click();
    await expect(page).toHaveURL(/\/flock\?space=learn$/);
    await expect.poll(() => state.calls.some((c) => c.fn === "flock_mark_seen" && c.args.p_area === "learn")).toBe(true);
    await menuButton.click();
    await expect(menu.locator("[data-menu-badge='learn']")).toHaveCount(0);
    await expect(menu.locator("[data-menu-badge='journeys'] [aria-hidden='true']")).toHaveText("2");

    // Journeys, then the chapter; with nothing left, the dot goes.
    await menu.locator("[data-menu='journeys']").click();
    await expect(page).toHaveURL(/\/flock\/journeys$/);
    await expect.poll(() => state.calls.some((c) => c.fn === "flock_mark_seen" && c.args.p_area === "journeys")).toBe(true);
    await menuButton.click();
    await expect(menu.locator("[data-menu-badge='journeys']")).toHaveCount(0);
    await menu.locator("[data-menu='chapter']").click();
    await expect(page).toHaveURL(/\/flock\/chapter$/);
    await expect.poll(() => state.calls.some((c) => c.fn === "flock_mark_seen" && c.args.p_area === "chapter")).toBe(true);
    await expect(page.getByTestId("flock-menu-dot")).toHaveCount(0);
    await expect(menuButton).toHaveAttribute("aria-label", "Menu");
    // The Feed with no space marks nothing. (The mock can see one call more
    // than once, so compare the areas in order, each once.)
    await page.goto("/flock");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const marked = state.calls.filter((c) => c.fn === "flock_mark_seen").map((c) => c.args.p_area as string);
    expect(marked.filter((a, i) => a !== marked[i - 1])).toEqual(["learn", "journeys", "chapter"]);
    await context.close();
  });

  test("Journeys, Chapter and Library: chips, sub-tabs and search", async ({ browser, baseURL }) => {
    const { context, page } = await open(browser, baseURL!, { admin: true });

    await page.goto("/flock/journeys");
    await expect(page.getByRole("heading", { level: 1, name: "Journeys" })).toBeVisible();
    const jChips = page.getByRole("group", { name: "Filter journeys" }).getByRole("button");
    await expect(jChips).toHaveText(["For you", "Following", "Tricks", "Basics"]);
    await jChips.filter({ hasText: "Tricks" }).click();
    await expect(page).toHaveURL(/\/flock\/journeys\?filter=tricks$/);
    await expect(jChips.filter({ hasText: "Tricks" })).toHaveAttribute("aria-pressed", "true");

    // Chapter is off the bar (CR1; the side menu reaches it in CR2), and no tab is lit there.
    await page.goto("/flock/chapter");
    await expect(tabs(page).locator("[aria-current]")).toHaveCount(0);
    await expect(page.locator("nav[aria-label='Community']:visible [aria-current='page']")).toHaveCount(0);
    await expect(page.getByTestId("chapter-line")).toHaveText("Great Lakes · IL · IN · MI · OH");
    await expect(page.getByTestId("chapter-count")).toContainText("2 members · meetups unlock at 15");
    const sub = page.getByRole("tablist", { name: "Chapter sections" }).getByRole("tab");
    await expect(sub).toHaveText(["Posts", "Events", "Resources", "Members"]);
    await expect(sub.first()).toHaveAttribute("aria-selected", "true");
    await sub.filter({ hasText: "Events" }).click();
    await expect(page).toHaveURL(/\/flock\/chapter\?tab=events$/);
    await expect(sub.filter({ hasText: "Events" })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByTestId("flock-empty")).toContainText("meetups");

    await tabs(page).filter({ hasText: "Library" }).click();
    await expect(page.getByRole("searchbox", { name: "Search the library" })).toBeVisible();
    // No chip rows any more: search, a Filters button and the sort line.
    await expect(page.getByTestId("library-filters-button")).toBeVisible();
    await expect(page.getByTestId("library-sort-line")).toHaveText("Newest first");
    // Nothing published yet: the shelves are filling.
    await expect(page.getByTestId("flock-empty")).toContainText("The shelves are filling");
    await page.getByTestId("library-filters-button").click();
    const sheet = page.getByRole("dialog", { name: "Filters" });
    await sheet.getByRole("group", { name: /^Type/ }).getByRole("button", { name: "Videos" }).click();
    await sheet.getByRole("group", { name: "Subject" }).getByRole("button", { name: "Hormones" }).click();
    await expect(sheet.getByTestId("filters-show")).toHaveText("Show 0 resources");
    await sheet.getByTestId("filters-show").click();
    await expect(page).toHaveURL(/type=videos/);
    await expect(page).toHaveURL(/subject=hormones/);
    await page.getByTestId("library-active-filters").getByRole("button", { name: "Remove Hormones" }).click();
    await expect(page).not.toHaveURL(/subject=/);
    await page.getByRole("searchbox", { name: "Search the library" }).fill("pellets");
    await expect(page).toHaveURL(/q=pellets/);
    await expect(page.getByTestId("flock-empty")).toContainText("Nothing in the library matches that yet.");

    await tabs(page).filter({ hasText: "My birds" }).click();
    await expect(page).toHaveURL(/\/dashboard/);
    await context.close();
  });

  test("old and bad links: /flock/spaces and /flock/learn redirect, bad filters fall back", async ({ browser, baseURL }) => {
    const { context, page } = await open(browser, baseURL!, { admin: true });
    await page.goto("/flock/spaces");
    await expect(page).toHaveURL(/\/flock$/);
    await expect(page.getByRole("heading", { level: 1, name: "Feed" })).toBeVisible();
    await page.goto("/flock/learn");
    await expect(page).toHaveURL(/\/flock\/library$/);
    await expect(page.getByRole("heading", { level: 1, name: "Library" })).toBeVisible();
    // The Library's old single-value links still read (CR9); unknown values drop out.
    await page.goto("/flock/library?type=videos&subject=diet");
    await expect(page.getByTestId("library-active-filters").locator("[data-chip]")).toHaveText(["Videos", "Diet"]);
    await expect(page.getByTestId("library-filters-count")).toHaveText("2");
    await page.goto("/flock/library?type=all,nonsense,links&subject=nope&sort=sideways");
    await expect(page.getByTestId("library-active-filters").locator("[data-chip]")).toHaveText(["Links"]);
    await expect(page.getByTestId("library-sort-line")).toHaveText("Newest first");
    await page.goto("/flock?space=nonsense");
    await expect(page.getByRole("heading", { level: 1, name: "Feed" })).toBeVisible();
    await expect(page.getByTestId("feed-clear")).toHaveCount(0);
    await page.goto("/flock/chapter?tab=nope");
    await expect(page.getByRole("tab", { name: "Posts" })).toHaveAttribute("aria-selected", "true");
    await context.close();
  });
});

test("as an admin, Duo / wide: the five Community items sit in the side column", async ({ browser, baseURL }) => {
  const { context, page } = await open(browser, baseURL!, { admin: true, size: "duo" });
  await page.goto("/flock/library");
  await expect(page.getByRole("heading", { level: 1, name: "Library" })).toBeVisible();
  await expect(page.locator("html")).toHaveClass(/\bduo\b/);
  const rail = page.locator("nav.duo-rail");
  await expect(rail.locator("[data-flock-tab]")).toHaveText(["Feed", "Journeys", "Library", "My birds"]);
  // The gold Add something circle in the middle, opening its sheet.
  const items = rail.locator("[data-flock-tab], [data-flock-add]");
  await expect(items).toHaveCount(5);
  await expect(items.nth(2)).toHaveAttribute("data-flock-add");
  await items.nth(2).click();
  await expect(page.getByRole("dialog", { name: "Add something" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Add something" })).toBeHidden();
  await expect(rail.locator("[data-flock-tab='library']")).toHaveAttribute("aria-current", "page");
  // In the column the lit icon is filled white: the green would vanish on the tab's own light green.
  await expect.poll(() => tabIcons(rail.locator("[data-flock-tab]"))).toEqual(iconRow(26, 2, "#ffffff"));
  // No care tabs in the column, and no bottom bar.
  await expect(rail.locator("[data-coach^='owner-tab-']")).toHaveCount(0);
  await expect(page.locator("nav.fixed.bottom-0")).toHaveCount(0);
  // Back to care: the care tabs come back to the column.
  await rail.locator("[data-flock-tab='care']").click();
  await expect(page).toHaveURL(/\/dashboard/);
  await expect(rail.locator("[data-coach='owner-tab-home']")).toBeVisible();
  await expect(rail.locator("[data-flock-tab]")).toHaveCount(0);
  await context.close();
});

// Desktop windows (backlog CD1, CD2): the layout rule's desktop branch
// matches, and the Community's column is the Duo column's component
// (DuoRail's wide column) on the left: the menu button at the top (the header
// has none), then Feed, Journeys, the gold +, Library, My birds, right under
// it. No bottom bar, no Duo column, and the content starts after the column.
// At 1280px and wider the sidebar replaces it (CD3, the next test).
for (const [size, width, sidebar] of [["desktop-narrow", 1024, false]] as const) {
  test(`as an admin, desktop ${width}px: the left tab column, and the desktop rule matches`, async ({ browser, baseURL }) => {
    const { context, page } = await open(browser, baseURL!, { admin: true, size });
    await page.goto("/flock/library");
    await expect(page.getByRole("heading", { level: 1, name: "Library" })).toBeVisible();
    expect(await desktopRule(page)).toEqual([true, sidebar]);
    const html = page.locator("html");
    // Not the Duo's html.duo (whose rules are for the Duo only).
    await expect(html).not.toHaveClass(/(^|\s)duo(\s|$)/);
    await expect(html).toHaveClass(/(^|\s)duo-wide(\s|$)/);
    await expect(html).toHaveAttribute("data-duo-rail", "left");
    await expect(page.locator("nav.fixed.bottom-0:visible")).toHaveCount(0);
    const column = page.locator("nav[aria-label='Community']:visible");
    await expect(column).toHaveCount(1);
    await expect(column).toHaveClass(/\bduo-rail-wide\b/);
    const box = await column.boundingBox();
    expect(box && [Math.round(box.x), Math.round(box.width)]).toEqual([0, 104]);
    await expect(column.locator("[data-flock-tab]")).toHaveText(["Feed", "Journeys", "Library", "My birds"]);
    const items = column.locator("[data-flock-tab], [data-flock-add]");
    await expect(items).toHaveCount(5);
    await expect(items.nth(2)).toHaveAttribute("data-flock-add");
    await expect(column.locator("[data-flock-tab='library']")).toHaveAttribute("aria-current", "page");
    // The menu button at the top, the tabs straight under it (not at the bottom).
    const menuButton = column.getByTestId("flock-column-menu-button");
    await expect(menuButton).toBeVisible();
    const menuBox = (await menuButton.boundingBox())!;
    const feedBox = (await column.locator("[data-flock-tab='feed']").boundingBox())!;
    expect(menuBox.y).toBeLessThan(40);
    expect(feedBox.y).toBeGreaterThan(menuBox.y + menuBox.height);
    expect(feedBox.y).toBeLessThan(menuBox.y + menuBox.height + 60);
    // The header has no menu tile; its wordmark and bell stay.
    const header = page.locator("header").first();
    await expect(header.getByRole("button", { name: /^Menu/ })).toBeHidden();
    await expect(header.getByTestId("flock-updates")).toBeVisible();
    // The content starts after the column.
    const headerBox = (await header.boundingBox())!;
    expect(Math.round(headerBox.x)).toBe(104);
    // Hover tints a tab that isn't lit.
    const journeys = column.locator("[data-flock-tab='journeys']");
    await journeys.hover();
    await expect(journeys).toHaveCSS("background-color", "rgb(238, 244, 234)");
    // The menu button opens today's drawer; closing it puts focus back on it.
    await menuButton.click();
    const menu = page.getByRole("dialog", { name: "Kya & Co." });
    await expect(menu).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await expect(menuButton).toBeFocused();
    // The + opens Add something.
    await column.locator("[data-flock-add]").click();
    await expect(page.getByRole("dialog", { name: "Add something" })).toBeVisible();
    await page.keyboard.press("Escape");
    // A task opens as a centered dialog over the column (CD5): 600px wide,
    // 60px from the top, its own forest header; Cancel goes back.
    await page.goto("/flock/post/new");
    const dialog = page.getByRole("dialog", { name: "New post" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByTestId("post-to")).toBeVisible();
    const dBox = (await dialog.boundingBox())!;
    expect([Math.round(dBox.width), Math.round(dBox.y), Math.round(dBox.x + dBox.width / 2)]).toEqual([600, 60, 512]);
    await expect(dialog).toHaveCSS("border-top-left-radius", "24px");
    await expect(dialog.locator("header")).toHaveCSS("background-color", "rgb(26, 61, 46)");
    await expect(html).toHaveClass(/(^|\s)duo-wide(\s|$)/);
    await expect(page.locator("nav.duo-rail-wide")).toBeVisible();
    await expect(page.getByTestId("flock-sidebar")).toHaveCount(0);
    await dialog.getByTestId("composer-cancel").click();
    await expect(page).toHaveURL(/\/flock\/library$/);
    await expect(page.getByRole("dialog")).toHaveCount(0);
    // Wait for the Library to be back on screen (its desktop filter panel,
    // CD7, loads a moment after the address changes) before the next page
    // load, or that load can race the back step and Escape below goes back
    // past the Library.
    await expect(page.getByTestId("library-filter-panel")).toBeVisible();
    // Starting a journey is a dialog too; Escape closes it.
    await page.goto("/flock/journeys/start");
    await expect(page.getByRole("dialog", { name: "Pick a skill" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page).toHaveURL(/\/flock\/library$/);
    await context.close();
  });
}

// Desktop windows 1280px and wider (backlog CD3, mockup Sidebar.dc.html): a
// permanent 260px forest sidebar on the left instead of the column, the bottom
// bar, the menu tile and the drawer. Top to bottom: the wordmark and the bell
// (unread count), Add, the guidelines, Feed, the three spaces, Journeys, your
// chapter, Library, Events, My birds (Home, Sits) and the account row; the
// drawer's badges; the lit item in lime-light with forest text. The header
// keeps only its title. A narrower window goes back to the column.
test("as an admin, desktop 1440px: the permanent sidebar", async ({ browser, baseURL }) => {
  const { context, page, state } = await open(browser, baseURL!, { admin: true, size: "desktop-wide" });
  state.menuCounts = { start: 0, learn: 12, good: 0, journeys: 2, chapter: 1 };
  const note = { ids: ["n"], others: 0, detail: null, note: null, post_id: null, post_title: null, post_space: null, journey_id: null, bird_name: null, skill: null, milestone_title: null, region_name: null, unread: true, kind: "cheer", actor_name: "Sam T.", subject_type: "post", subject_id: "p1", created_at: new Date().toISOString() };
  state.notifications.push({ ...note, ids: ["n1"] }, { ...note, ids: ["n2"] });
  await page.goto("/flock/library");
  await expect(page.getByRole("heading", { level: 1, name: "Library" })).toBeVisible();
  expect(await desktopRule(page)).toEqual([true, true]);
  const html = page.locator("html");
  await expect(html).toHaveClass(/(^|\s)duo-wide(\s|$)/);
  await expect(html).toHaveAttribute("data-duo-rail", "left");

  const sidebar = page.getByTestId("flock-sidebar");
  await expect(sidebar).toBeVisible();
  await expect(sidebar).toHaveAttribute("aria-label", "Community");
  const box = (await sidebar.boundingBox())!;
  expect([Math.round(box.x), Math.round(box.y), Math.round(box.width), Math.round(box.height)]).toEqual([0, 0, 260, 900]);
  await expect(sidebar).toHaveCSS("background-color", "rgb(26, 61, 46)");
  // The column, the bottom bar and the menu tile are gone: no way to the drawer.
  await expect(page.locator("nav[aria-label='Community']:visible")).toHaveCount(1);
  await expect(page.locator("nav.duo-rail-wide")).toBeHidden();
  await expect(page.locator("nav.fixed.bottom-0:visible")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Menu/ })).toHaveCount(0);
  await expect(page.locator("[data-testid='flock-menu-button']:visible, [data-testid='flock-column-menu-button']:visible")).toHaveCount(0);

  // Top to bottom, in the mockup's order.
  const order = await sidebar.locator("[data-flock-add], [data-testid='flock-sidebar-updates'], [data-sidebar], [data-sidebar-space]").evaluateAll((els) =>
    els.map((e) => e.getAttribute("data-sidebar") ?? e.getAttribute("data-sidebar-space") ?? (e.hasAttribute("data-flock-add") ? "add" : "bell")));
  expect(order).toEqual(["bell", "add", "guidelines", "feed", "start", "learn", "good", "journeys", "chapter", "library", "events", "home", "sits", "account"]);
  await expect(sidebar.getByText("Kya & Co.", { exact: true })).toBeVisible();
  await expect(sidebar.locator("[data-flock-add]")).toHaveText("Add");
  await expect(sidebar.locator("[data-sidebar='guidelines']")).toContainText("How we take care of each other");
  await expect(sidebar.locator("[data-sidebar='chapter']")).toContainText("Great Lakes chapter");
  await expect(sidebar.locator("[data-sidebar='account']")).toContainText("Brittany K.");
  await expect(sidebar.locator("[data-sidebar='account']")).toContainText("Profile, membership, settings");
  await expect(sidebar.locator("[data-sidebar='account']")).toHaveAttribute("href", "/flock/you");

  // The drawer's badges; the bell's unread count.
  await expect(sidebar.locator("[data-menu-badge='learn'] [aria-hidden='true']")).toHaveText("9+");
  await expect(sidebar.locator("[data-menu-badge='journeys'] [aria-hidden='true']")).toHaveText("2");
  await expect(sidebar.locator("[data-menu-badge='chapter'] [aria-hidden='true']")).toHaveText("1");
  await expect(sidebar.locator("[data-menu-badge='start'], [data-menu-badge='good']")).toHaveCount(0);
  await expect(page.getByTestId("flock-sidebar-updates")).toHaveAttribute("aria-label", "Updates, new activity");
  await expect(page.getByTestId("flock-sidebar-updates-badge")).toHaveText("2");

  // Library is lit, in lime-light with forest text, and nothing else is.
  const library = sidebar.locator("[data-sidebar='library']");
  await expect(library).toHaveAttribute("aria-current", "page");
  await expect(library).toHaveCSS("background-color", "rgb(214, 235, 196)");
  await expect(library).toHaveCSS("color", "rgb(26, 61, 46)");
  await expect(sidebar.locator("[aria-current='page']")).toHaveCount(1);

  // The header keeps only its title, and the content starts after the sidebar.
  const header = page.locator("header").first();
  await expect(header.getByTestId("flock-updates")).toBeHidden();
  expect(Math.round((await header.boundingBox())!.x)).toBe(260);

  // Hover tints an item that isn't lit; the pointer cursor.
  const journeys = sidebar.locator("[data-sidebar='journeys']");
  await journeys.hover();
  await expect(journeys).not.toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(journeys).toHaveCSS("cursor", "pointer");

  // Add opens Add something; closing it puts focus back on Add.
  const add = sidebar.locator("[data-flock-add]");
  await add.click();
  await expect(page.getByRole("dialog", { name: "Add something" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Add something" })).toBeHidden();
  await expect(add).toBeFocused();

  // A space lights the space, not Feed; Feed lights on its own.
  await sidebar.locator("[data-sidebar-space='good']").click();
  await expect(page).toHaveURL(/\/flock\?space=good$/);
  await expect(sidebar.locator("[data-sidebar-space='good']")).toHaveAttribute("aria-current", "page");
  await expect(sidebar.locator("[aria-current='page']")).toHaveCount(1);
  await sidebar.locator("[data-sidebar='feed']").click();
  await expect(page).toHaveURL(/\/flock$/);
  await expect(sidebar.locator("[data-sidebar='feed']")).toHaveAttribute("aria-current", "page");
  await expect(sidebar.locator("[aria-current='page']")).toHaveCount(1);

  // Narrower than 1280px, the column comes back with the header's top row.
  await page.setViewportSize({ width: 1100, height: 800 });
  await expect(sidebar).toBeHidden();
  await expect(page.locator("nav.duo-rail-wide")).toBeVisible();
  await expect(page.getByTestId("flock-column-menu-button")).toBeVisible();
  await expect(header.getByTestId("flock-updates")).toBeVisible();
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(sidebar).toBeVisible();

  // Add something is a centered dialog, not a bottom sheet (CD5).
  await page.goto("/flock/library");
  await add.click();
  const addSheet = page.getByRole("dialog", { name: "Add something" });
  await expect(addSheet).toBeVisible();
  const sBox = (await addSheet.boundingBox())!;
  expect(sBox.y).toBeGreaterThan(40);
  expect(sBox.y + sBox.height).toBeLessThan(860);
  expect(Math.round(sBox.x + sBox.width / 2)).toBe(720);
  await expect(addSheet).toHaveCSS("border-bottom-left-radius", "24px");
  // Its "Post to the community" opens New post as a dialog over the sidebar;
  // Escape closes it and focus goes back to Add.
  await addSheet.getByTestId("add-post").click();
  const dialog = page.getByRole("dialog", { name: "New post" });
  await expect(dialog).toBeVisible();
  expect(Math.round((await dialog.boundingBox())!.width)).toBe(600);
  await expect(sidebar).toBeVisible();
  await expect(dialog.getByTestId("post-body-input")).toBeFocused();
  // Tab stays inside the dialog.
  for (let i = 0; i < 12; i++) await page.keyboard.press("Tab");
  expect(await dialog.evaluate((d) => d.contains(document.activeElement))).toBe(true);
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/\/flock\/library$/);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(add).toBeFocused();
  // A direct link still works.
  await page.goto("/flock/post/new?space=good");
  await expect(page.getByRole("dialog", { name: "New post" }).locator("[data-space='good']")).toHaveAttribute("aria-pressed", "true");
  await context.close();
});

// Every other Community screen in a desktop window (backlog CD8): the same
// 672px frame as the Feed's column, centered in the room beside the column or
// sidebar, never wider than the window; a post with its comments and who
// reacted keep the column or sidebar beside them (writing a post is a
// dialog over the page, CD5); pointer cursors, a hover tint and a focus ring. Screenshots of
// each go in the test's output folder.
const CD8_SCREENS = ["/flock/you", "/flock/you/edit", "/flock/you/notifications", "/flock/you/membership", "/flock/you/privacy", "/flock/you/badges",
  "/flock/you/blocked", "/flock/guidelines", "/flock/founders", "/flock/events", "/flock/chapter", "/flock/pods", "/flock/members/00000000-0000-4000-8000-00000000e001"];
const CD8_POST = "00000000-0000-4000-8000-0000000079d1";
for (const [size, width, room] of [["desktop-wide", 1440, 260], ["desktop-narrow", 1024, 104]] as const) {
  test(`as an admin, desktop ${width}px: every other screen uses the desktop frame`, async ({ browser, baseURL }, info) => {
    const { context, page, state } = await open(browser, baseURL!, { admin: true, size });
    state.posts.push({ post_id: CD8_POST, author_id: "00000000-0000-4000-8000-00000000e001", author_name: "Alex R.", space: "learn", title: "Recall treats",
      body: "What treat works best for recall?", status: "live", created_at: new Date(Date.now() - 3 * 3_600_000).toISOString(), great_job: 2, been_there: 1, mine: [] });
    const viewport = page.viewportSize()!;
    const center = room + (viewport.width - room) / 2;
    const noSideways = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
    for (const path of CD8_SCREENS) {
      await page.goto(path);
      const main = page.locator("main").first();
      await expect(main, path).toBeVisible();
      const box = (await main.boundingBox())!;
      expect(Math.round(box.width), `${path} width`).toBe(672);
      expect(Math.abs(box.x + box.width / 2 - center), `${path} centered`).toBeLessThan(2);
      expect(await noSideways(), `${path} no sideways scroll`).toBe(true);
      await page.screenshot({ path: info.outputPath(`${size}${path.replaceAll("/", "_")}.png`) });
    }
    // A post with its comments: the column or sidebar stays beside it, and
    // the post, the comments and the composer share the frame.
    await page.goto(`/flock/post/${CD8_POST}`);
    await expect(page.getByTestId("comments")).toBeVisible();
    await expect(page.locator("html")).toHaveClass(/(^|\s)duo-wide(\s|$)/);
    await expect(width >= 1280 ? page.getByTestId("flock-sidebar") : page.locator("nav.duo-rail-wide")).toBeVisible();
    for (const id of ["comments", "comment-composer"]) {
      const box = (await page.getByTestId(id).boundingBox())!;
      expect(box.x, id).toBeGreaterThanOrEqual(room - 1);
    }
    const thread = (await page.getByTestId("comments").boundingBox())!;
    expect(Math.round(thread.width)).toBe(672);
    expect(Math.abs(thread.x + thread.width / 2 - center)).toBeLessThan(2);
    expect(await noSideways()).toBe(true);
    await page.screenshot({ path: info.outputPath(`${size}_post.png`) });
    // Pointer cursor, hover tint and focus ring on the screen's own buttons.
    const back = page.locator("header").getByRole("button", { name: "Back" });
    await expect(back).toHaveCSS("cursor", "pointer");
    await back.hover();
    await expect(back).toHaveCSS("filter", "brightness(0.96)");
    // From the comment box, Tab reaches the photo button (Send is disabled
    // while the box is empty).
    await page.getByTestId("comment-box").focus();
    await page.keyboard.press("Tab");
    const photo = page.getByTestId("comment-photo");
    await expect(photo).toBeFocused();
    await expect(photo).toHaveCSS("outline-style", "solid");
    await expect(photo).toHaveCSS("outline-color", "rgb(45, 106, 79)");
    // Who reacted keeps the column or sidebar too; writing a post opens as a
    // dialog over the page, with the column or sidebar behind it (CD5).
    await page.goto(`/flock/reactions/post/${CD8_POST}`);
    await expect(page.getByTestId("reactors")).toBeVisible();
    await expect(page.locator("html")).toHaveClass(/(^|\s)duo-wide(\s|$)/);
    await page.goto("/flock/post/new");
    await expect(page.getByRole("dialog", { name: "New post" }).getByTestId("post-to")).toBeVisible();
    await expect(page.locator("html")).toHaveClass(/(^|\s)duo-wide(\s|$)/);
    await context.close();
  });
}

// CD8 changes nothing on a phone or the Duo: inner screens keep their phone
// width (448px at most), and a post with its comments keeps its own screen.
for (const size of ["phone", "duo"] as const) {
  test(`as an admin, ${size}: inner screens keep their width (CD8)`, async ({ browser, baseURL }) => {
    const { context, page, state } = await open(browser, baseURL!, { admin: true, size });
    state.posts.push({ post_id: CD8_POST, author_id: "00000000-0000-4000-8000-00000000e001", author_name: "Alex R.", space: "learn", title: "Recall treats",
      body: "What treat works best for recall?", status: "live", created_at: new Date(Date.now() - 3 * 3_600_000).toISOString(), great_job: 2, been_there: 1, mine: [] });
    await page.goto("/flock/you/notifications");
    const main = page.locator("main").first();
    await expect(main).toBeVisible();
    expect((await main.boundingBox())!.width).toBeLessThanOrEqual(448);
    await page.goto(`/flock/post/${CD8_POST}`);
    await expect(page.getByTestId("comments")).toBeVisible();
    expect((await page.getByTestId("comments").boundingBox())!.width).toBeLessThanOrEqual(576);
    await expect(page.locator("[data-flock-tab]")).toHaveCount(0);
    await context.close();
  });
}

// The Feed in a desktop window (backlog CD4, mockup Main.dc.html): the forest
// band holds a larger title lined up with the content; the feed is a column
// of at most 640px overlapping the band; the whole Feed has an "Ask a
// question…" prompt under the Journeys row that opens New post; at 1280px and
// wider a 328px right-hand column, 32px from the feed, with Today's idea, the
// chapter's next live event and your open journeys, each only with real data,
// and Try today moves there. Spaces keep the layout; 1024–1279px has no
// right-hand column. No header search (there's no post search yet).
test("as an admin, desktop: the Feed's band, 640px column, prompt and right-hand column", async ({ browser, baseURL }) => {
  const echo = { id: "00000000-0000-4000-8000-0000000074c1", birdName: "Echo", slug: "step-up", done: 0, lastPostedDaysAgo: 2 };
  const { context, page, state } = await open(browser, baseURL!, { admin: true, size: "desktop-wide", journeys: { seed: [echo] } });
  state.idea = { idea_id: "00000000-0000-4000-8000-0000000082c1", shown_on: "2026-11-08", title: "Wrap a treat in a paper cup", category: "enrichment",
    body: "Fold a plain paper cup around a favorite treat and hand it over.", has_photo: false, is_reused: false,
    my_outcome: null, my_bird_id: null, my_has_photo: false, tried: null, loved_pct: null, top_species: null, photo_count: 0 };
  const inDays = (d: number) => new Date(Date.now() + d * 86_400_000).toISOString();
  const event = { kind: "meetup", ends_at: null, mode: "in_person", spot_limit: null, going: 4, maybe: 0, my_answer: null, has_photo: false, is_mine: false };
  state.events.push(
    { ...event, event_id: "00000000-0000-4000-8000-0000000083c2", title: "Holiday volunteer day", starts_at: inDays(9), place_name: "Midwest Avian Rescue", status: "live" },
    { ...event, event_id: "00000000-0000-4000-8000-0000000083c1", title: "Fall flock meetup", starts_at: inDays(3), place_name: "Ann Arbor District Library", status: "live" },
    // A suggestion still waiting for review isn't the chapter's next event.
    { ...event, event_id: "00000000-0000-4000-8000-0000000083c3", title: "My suggested swap", starts_at: inDays(1), place_name: "Gallup Park", status: "pending", is_mine: true },
  );
  await page.goto("/flock");
  const h1 = page.getByRole("heading", { level: 1, name: "Feed" });
  await expect(h1).toBeVisible();
  await expect(h1).toHaveCSS("font-size", "36px");
  await expect(page.getByRole("textbox", { name: /search/i })).toHaveCount(0);

  const column = page.getByTestId("flock-feed-column");
  const aside = page.getByTestId("flock-feed-aside");
  await expect(aside).toBeVisible();
  const colBox = (await column.boundingBox())!;
  const asideBox = (await aside.boundingBox())!;
  expect(colBox.width).toBeLessThanOrEqual(640);
  expect(Math.round(asideBox.width)).toBe(328);
  expect(Math.round(asideBox.x - (colBox.x + colBox.width))).toBe(32);
  // The title lines up with the feed; the feed overlaps the band.
  expect(Math.abs((await h1.boundingBox())!.x - colBox.x)).toBeLessThan(2);
  const headerBox = (await page.locator("header").first().boundingBox())!;
  expect(colBox.y).toBeLessThan(headerBox.y + headerBox.height);
  expect(Math.abs(asideBox.y - colBox.y)).toBeLessThan(2);

  // The three cards, in the mockup's order, from real data.
  const cards = aside.locator("[data-testid^='feed-side-']");
  await expect(cards).toHaveCount(3);
  expect(await cards.evaluateAll((els) => els.map((e) => e.getAttribute("data-testid")))).toEqual(["feed-side-idea", "feed-side-event", "feed-side-journeys"]);
  const idea = aside.getByTestId("feed-side-idea");
  await expect(idea).toContainText("Today's idea");
  await expect(idea).toContainText("Wrap a treat in a paper cup");
  await expect(idea.getByRole("link", { name: "Share how it went" })).toHaveAttribute("href", "/flock/idea");
  const ev = aside.getByTestId("feed-side-event");
  await expect(ev).toContainText("Great Lakes chapter");
  await expect(ev.getByRole("link", { name: "Fall flock meetup" })).toHaveAttribute("href", "/flock/events/00000000-0000-4000-8000-0000000083c1");
  await expect(ev).toContainText("Ann Arbor District Library");
  await expect(ev).not.toContainText("My suggested swap");
  await expect(ev.getByRole("link", { name: "See the chapter" })).toHaveAttribute("href", "/flock/chapter");
  const mine = aside.getByTestId("feed-side-journeys");
  await expect(mine).toContainText("Your journeys");
  await expect(mine.getByRole("link", { name: "Echo is learning step up" })).toHaveAttribute("href", `/flock/journeys/${echo.id}`);
  await expect(mine).toContainText("Last posted 2 days ago");
  await expect(mine.getByRole("link", { name: "Post an update" })).toHaveAttribute("href", `/flock/journeys/${echo.id}/post`);
  // Try today is in the right-hand column now.
  await expect(page.getByTestId("try-today")).toBeHidden();

  // The prompt, right under the Journeys row (a white card here).
  const journeysRow = page.getByTestId("feed-journeys");
  await expect(journeysRow).toHaveCSS("background-color", "rgb(255, 255, 255)");
  const prompt = page.getByTestId("feed-prompt");
  await expect(prompt).toContainText("Ask a question, share what worked, or say hello.");
  const rowBox = (await journeysRow.boundingBox())!;
  const promptBox = (await prompt.boundingBox())!;
  expect(promptBox.y).toBeGreaterThan(rowBox.y + rowBox.height);
  expect(promptBox.y).toBeLessThan(rowBox.y + rowBox.height + 30);

  // A space keeps the layout and the right-hand column; the prompt is the whole Feed's.
  await page.goto("/flock?space=learn");
  await expect(page.getByRole("heading", { level: 1, name: "Flock talk" })).toHaveCSS("font-size", "36px");
  await expect(aside).toBeVisible();
  await expect(prompt).toHaveCount(0);

  // 1024–1279px: no right-hand column, so Try today is back in the feed.
  await page.goto("/flock");
  await expect(aside).toBeVisible();
  await page.setViewportSize({ width: 1100, height: 800 });
  await expect(aside).toHaveCount(0);
  await expect(page.getByTestId("try-today")).toBeVisible();
  await expect(prompt).toBeVisible();
  expect((await column.boundingBox())!.width).toBeLessThanOrEqual(640);
  await expect(h1).toHaveCSS("font-size", "36px");

  // The prompt opens New post.
  await prompt.click();
  await expect(page).toHaveURL(/\/flock\/post\/new$/);
  await expect(page.getByTestId("post-to")).toBeVisible();
  await context.close();
});

test("as an admin, desktop 1440px: the right-hand column leaves out cards with nothing real", async ({ browser, baseURL }) => {
  const { context, page } = await open(browser, baseURL!, { admin: true, size: "desktop-wide", journeys: { seed: [] } });
  await page.goto("/flock");
  await expect(page.getByRole("heading", { level: 1, name: "Feed" })).toBeVisible();
  await expect(page.getByTestId("feed-prompt")).toBeVisible();
  await expect(page.locator("[data-testid^='feed-side-']")).toHaveCount(0);
  await context.close();
});

// The "Get the app" card (backlog CD9): the last card in the right-hand
// column at 1280px and wider, a compact card at the bottom of the Feed from
// 1024 to 1279px, a QR code drawn in the page that goes to /get-app with the
// Flock's UTMs, and "Not now" remembered on the device (30 days, then for
// good after a second one; the timing is unit-tested in test:flock-shell).
const GET_APP_KEY = "kya_get_app_card";
test("as an admin, desktop: the Get the app card, its QR code and Not now", async ({ browser, baseURL }) => {
  const echo = { id: "00000000-0000-4000-8000-0000000074c2", birdName: "Echo", slug: "step-up", done: 0, lastPostedDaysAgo: 2 };
  const { context, page } = await open(browser, baseURL!, { admin: true, size: "desktop-wide", journeys: { seed: [echo] } });
  await page.goto("/flock");
  const aside = page.getByTestId("flock-feed-aside");
  const card = aside.getByTestId("get-app-card");
  await expect(card).toBeVisible();
  await expect(card).toContainText("Get the Kya & Co. app for daily care");
  await expect(card).toContainText("Weigh-ins, health checks, and reminders work best on your phone.");
  // The last card in the column, under Your journeys.
  expect(await aside.evaluate((el) => el.lastElementChild?.getAttribute("data-testid"))).toBe("get-app-card");
  expect((await card.boundingBox())!.y).toBeGreaterThan((await aside.getByTestId("feed-side-journeys").boundingBox())!.y);
  const qr = card.getByTestId("get-app-qr");
  await expect(qr).toHaveAttribute("href", `${new URL(baseURL!).origin}/get-app?utm_source=flock&utm_medium=desktop_card`);
  await expect(qr).toHaveAccessibleName("Get the Kya & Co. app for daily care");
  await expect(qr.locator("svg path")).toHaveAttribute("d", /^M\d+ \d+h1v1h-1z/);

  // Not now hides it and stays hidden on this device.
  await card.getByRole("button", { name: "Not now" }).click();
  await expect(page.getByTestId("get-app-card")).toHaveCount(0);
  const stored = JSON.parse((await page.evaluate((k) => localStorage.getItem(k), GET_APP_KEY))!);
  expect(stored.count).toBe(1);
  await page.reload();
  await expect(page.getByTestId("feed-side-journeys")).toBeVisible();
  await expect(page.getByTestId("get-app-card")).toHaveCount(0);

  // 30 days later it comes back once; a second Not now is for good.
  await page.evaluate((k) => localStorage.setItem(k, JSON.stringify({ count: 1, at: Date.now() - 31 * 86_400_000 })), GET_APP_KEY);
  await page.reload();
  await expect(page.getByTestId("get-app-card")).toBeVisible();
  await page.getByTestId("get-app-card").getByRole("button", { name: "Not now" }).click();
  await expect(page.getByTestId("get-app-card")).toHaveCount(0);
  expect(JSON.parse((await page.evaluate((k) => localStorage.getItem(k), GET_APP_KEY))!).count).toBe(2);
  await page.evaluate((k) => localStorage.setItem(k, JSON.stringify({ count: 2, at: 0 })), GET_APP_KEY);
  await page.reload();
  await expect(page.getByTestId("feed-side-journeys")).toBeVisible();
  await expect(page.getByTestId("get-app-card")).toHaveCount(0);

  // 1024–1279px: one compact card at the bottom of the Feed.
  await page.evaluate((k) => localStorage.removeItem(k), GET_APP_KEY);
  await page.reload();
  await expect(aside.getByTestId("get-app-card")).toBeVisible();
  await page.setViewportSize({ width: 1100, height: 800 });
  await expect(aside).toHaveCount(0);
  const compact = page.getByTestId("flock-feed-column").getByTestId("get-app-card");
  await expect(compact).toBeVisible();
  await expect(compact).toHaveAttribute("data-compact", "true");
  await expect(page.getByTestId("get-app-card")).toHaveCount(1);
  expect((await compact.boundingBox())!.y).toBeGreaterThan((await page.getByTestId("feed-prompt").boundingBox())!.y);
  await context.close();
});

test("as an admin, desktop: no Get the app card in an installed web app", async ({ browser, baseURL }) => {
  const { context, page } = await open(browser, baseURL!, { admin: true, size: "desktop-wide", journeys: { seed: [] } });
  await page.addInitScript(() => { Object.defineProperty(navigator, "standalone", { get: () => true }); });
  await page.goto("/flock");
  await expect(page.getByTestId("feed-prompt")).toBeVisible();
  await expect(page.getByTestId("get-app-card")).toHaveCount(0);
  await context.close();
});

// Phones and the Duo keep the Feed exactly as before: no prompt, no
// right-hand column, today's title size, and the feed column wrapper is
// `display: contents`.
for (const size of ["phone", "duo"] as const) {
  test(`as an admin, ${size}: the Feed has no desktop layout`, async ({ browser, baseURL }) => {
    const { context, page } = await open(browser, baseURL!, { admin: true, size, journeys: { seed: [] } });
    await page.goto("/flock");
    const h1 = page.getByRole("heading", { level: 1, name: "Feed" });
    await expect(h1).toBeVisible();
    await expect(h1).toHaveCSS("font-size", "30px");
    await expect(page.getByTestId("feed-prompt")).toHaveCount(0);
    await expect(page.getByTestId("flock-feed-aside")).toHaveCount(0);
    await expect(page.getByTestId("get-app-card")).toHaveCount(0);
    await expect(page.getByTestId("flock-feed-column")).toHaveCSS("display", "contents");
    await context.close();
  });
}

// Under 1024px on a desktop, a phone, and the Duo: no wide column on screen
// and no column menu button in the page (CD2 changes nothing there), and no
// sidebar (CD3).
for (const size of ["phone", "duo"] as const) {
  test(`as an admin, ${size}: no left column, the header keeps its menu tile`, async ({ browser, baseURL }) => {
    const { context, page } = await open(browser, baseURL!, { admin: true, size });
    await page.goto("/flock/library");
    await expect(page.getByRole("heading", { level: 1, name: "Library" })).toBeVisible();
    await expect(page.locator("nav.duo-rail-wide:visible")).toHaveCount(0);
    await expect(page.getByTestId("flock-sidebar")).toHaveCount(0);
    await expect(page.getByTestId("flock-column-menu-button")).toHaveCount(0);
    await expect(page.locator("html")).not.toHaveAttribute("data-duo-rail", "left");
    await expect(page.locator("header").first().getByTestId("flock-menu-button")).toBeVisible();
    // Tasks stay full screens and sheets stay bottom sheets (CD5 is desktop only).
    await page.goto("/flock/post/new");
    await expect(page.getByTestId("composer")).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    const vw = page.viewportSize()!.width;
    const cBox = (await page.getByTestId("composer").boundingBox())!;
    expect(cBox.y).toBeLessThan(10);
    expect(Math.round(cBox.width)).toBeGreaterThan(vw / 2 - 1);
    await context.close();
  });
}

test("the desktop rule never matches a phone or the Duo (touch)", async ({ browser, baseURL }) => {
  for (const size of ["phone", "duo"] as const) {
    const { context, page } = await open(browser, baseURL!, { admin: true, size });
    await page.goto("/flock/library");
    await expect(page.getByRole("heading", { level: 1, name: "Library" })).toBeVisible();
    expect(await desktopRule(page), size).toEqual([false, false]);
    await context.close();
  }
});

test.describe("journeys: start a journey (admin, phone)", () => {
  test("pick a bird, pick a skill from one list, read about it, choose how often and who sees it, start: the database gets exactly that", async ({ browser, baseURL }) => {
    const { context, page, journeys } = await open(browser, baseURL!, { admin: true, journeys: { knownSlugs: ["target-training"] } });
    await page.goto("/flock/journeys");
    await page.getByTestId("start-journey").click();
    await expect(page).toHaveURL(/\/flock\/journeys\/start$/);
    // A full screen: no tab bar.
    await expect(page.locator("[data-flock-tab]")).toHaveCount(0);
    await page.getByTestId("pick-bird").locator("[data-bird]", { hasText: "Echo" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Pick a skill");
    const list = page.getByTestId("template-list");
    // One list, no free/Flock split: Handling and health, Foundations, Food, Tricks.
    await expect(list.getByRole("heading")).toHaveText(["Handling and health", "Foundations", "Food", "Tricks"]);
    await expect(list.getByRole("heading", { name: "Flock journeys" })).toHaveCount(0);
    await expect(list.locator("[data-template]")).toHaveCount(7);
    await expect(list.locator("[data-skill-group='tricks'] [data-template]")).toHaveCount(2);
    // Already knows it: says so, and it can still be started.
    await expect(list.locator("[data-template='target-training']")).toContainText("Echo already knows this");
    await expect(list.locator("[data-template='step-up']")).toContainText("Your bird steps onto your hand calmly and by choice, without biting.");
    await expect(list.locator("[data-locked]")).toHaveCount(0);
    await expect(page.getByTestId("write-own")).toHaveText("Your own skill");
    await list.locator("[data-template='step-up']").click();

    await expect(page).toHaveURL(/\/flock\/journeys\/setup\?/);
    const setup = page.getByTestId("journey-setup");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Step up");
    await expect(setup.getByTestId("skill-description")).toContainText("Your bird steps onto your hand calmly and by choice, without biting.");
    await expect(setup.getByTestId("safety-notes")).toContainText("Never withhold food to make a bird hungrier for training.");
    await expect(setup.getByTestId("skill-video")).toHaveCount(0);
    // No milestone checklist, no "already does", no day-one clip, no tips list.
    await expect(setup.locator("[data-position]")).toHaveCount(0);
    await expect(setup.getByText("Where is Echo starting?")).toHaveCount(0);
    await expect(setup.getByTestId("day-one-add")).toHaveCount(0);
    await expect(setup.getByTestId("how-to")).toHaveCount(0);
    // How others did it: a Flock member sees the section (empty here).
    await expect(setup.getByTestId("how-others")).toContainText("How others did it");
    await expect(setup.getByTestId("how-others-empty")).toBeVisible();
    await expect(setup.getByTestId("rhythm").locator("[aria-checked='true']")).toHaveText("A few times a week");
    await expect(setup.getByTestId("visibility").locator("[role='radio']")).toHaveText(["The community", "Just me"]);
    await expect(setup.getByTestId("visibility").locator("[aria-checked='true']")).toHaveText("The community");
    await setup.getByTestId("rhythm").getByRole("radio", { name: "Most days" }).click();
    await page.getByRole("button", { name: "Start Echo's journey" }).click();

    await expect(page).toHaveURL(/\/flock\/journeys\/00000000-0000-4000-8000-000000007201$/);
    expect(journeys.starts).toHaveLength(1);
    expect(journeys.starts[0]).toMatchObject({ p_template_slug: "step-up", p_custom_name: null, p_custom_milestones: null, p_already: null, p_rhythm: "most_days", p_visibility: "community", p_day_one_clip: null });
    await expect(page.getByTestId("journey-page")).toBeVisible();
    await expect(page.getByTestId("progress-bar")).toHaveCount(0);
    // Skills, not milestones (1.20): nothing marks, shares or reads a milestone.
    expect(journeys.calls.some((c) => /milestone/.test(c.fn))).toBe(false);
    await context.close();
  });

  test("How others did it: other members' community journeys for the skill, and their tips", async ({ browser, baseURL }) => {
    const kiwi = { id: "00000000-0000-4000-8000-0000000074a3", birdName: "Kiwi", slug: "step-up", done: 0, owner: "Alex R.", region: "Great Lakes", status: "finished" };
    const { context, page } = await open(browser, baseURL!, { admin: true, journeys: { seed: [kiwi], finisherTips: { "step-up": ["Keep your hand still and let them choose."] } } });
    await page.goto("/flock/journeys/start");
    await page.getByTestId("pick-bird").locator("[data-bird]", { hasText: "Echo" }).click();
    await page.locator("[data-template='step-up']").click();
    const others = page.getByTestId("how-others");
    await expect(others.getByTestId("finisher-tips")).toContainText("Keep your hand still and let them choose.");
    await expect(others.locator(`[data-other-journey='${kiwi.id}']`)).toContainText("Kiwi · Alex R.");
    await expect(others.locator(`[data-other-journey='${kiwi.id}']`)).toContainText(/Learned it in \d+ days?/);
    await expect(others.getByTestId("how-others-empty")).toHaveCount(0);
    await others.locator(`[data-other-journey='${kiwi.id}']`).click();
    await expect(page).toHaveURL(new RegExp(`/flock/journeys/${kiwi.id}$`));
    await context.close();
  });

  test("Diet conversion: the vet card comes first, both answers continue, and the answer is saved on the journey", async ({ browser, baseURL }) => {
    const { context, page, journeys } = await open(browser, baseURL!, { admin: true });
    await page.goto("/flock/journeys/start");
    await page.getByTestId("pick-bird").locator("[data-bird]", { hasText: "Willow" }).click();
    await page.locator("[data-template='diet-conversion']").click();
    const card = page.getByTestId("diet-vet-card");
    await expect(card.getByRole("heading")).toHaveText("Bring your avian vet in on this one");
    await expect(card).toContainText("Before you start, check in with your avian vet to make sure your bird is healthy enough for a diet change.");
    await expect(card.getByTestId("diet-young")).toHaveCount(0);
    await expect(card.getByTestId("diet-disclaimer")).toHaveText("Kya & Co. helps you keep track of Willow's weight and progress during the switch, but it isn't a substitute for your avian vet. The tips and alerts here are general guidance, not medical advice, so please lean on your vet for decisions about Willow's health and diet.");
    await expect(card.getByTestId("diet-find-vet")).toHaveAttribute("href", "https://www.aav.org/page/FindAVet2");
    await expect(page.getByTestId("journey-setup")).toHaveCount(0);
    await card.getByRole("button", { name: "I'll call before we go further" }).click();

    const setup = page.getByTestId("journey-setup");
    await expect(setup.getByTestId("safeguards")).toContainText("If weight drops, the journey pauses with a clear message to call your avian vet.");
    await expect(setup.getByTestId("vet-check")).toHaveCount(0);
    // The "How to make it work" tips list is gone (its protective lines are safety notes now).
    await expect(setup.getByTestId("how-to")).toHaveCount(0);
    await page.getByRole("button", { name: "Start Willow's journey" }).click();
    await expect(page).toHaveURL(/\/flock\/journeys\/00000000-0000-4000-8000-000000007201$/);
    expect(journeys.starts[0]).toMatchObject({ p_template_slug: "diet-conversion" });
    expect(journeys.calls.find((c) => c.fn === "journey_set_vet_check")?.args).toEqual({ p_journey_id: "00000000-0000-4000-8000-000000007201", p_choice: "will_call" });
    await expect(page.getByTestId("diet-disclaimer")).toContainText("isn't a substitute for your avian vet");
    await context.close();
  });

  test("Diet conversion hidden (its switch is off): not in any list, no suggestion, and its link goes back to the skills", async ({ browser, baseURL }) => {
    const { context, page, journeys } = await open(browser, baseURL!, { admin: true });
    // What the database hands out while the switch is off: the other 13.
    await context.route(`${MOCK}/rest/v1/journey_templates**`, (route) => route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" },
      body: JSON.stringify(JOURNEY_TEMPLATES.filter((x) => x.slug !== "diet-conversion")) }));
    await page.goto("/flock/journeys/start");
    await page.getByTestId("pick-bird").locator("[data-bird]", { hasText: "Willow" }).click();
    await expect(page.locator("[data-template='target-training']")).toBeVisible();
    await expect(page.locator("[data-template='diet-conversion']")).toHaveCount(0);
    await expect(page.getByText("Food", { exact: true })).toHaveCount(0);
    await expect(page.getByText(/diet conversion/i)).toHaveCount(0);
    const bird = new URL(page.url()).searchParams.get("bird");
    await page.goto(`/flock/journeys/known?bird=${bird}`);
    await expect(page.getByTestId("known-skills").getByText("Step up")).toBeVisible();
    await expect(page.getByText(/diet conversion/i)).toHaveCount(0);
    await page.goto(`/flock/journeys/setup?bird=${bird}&template=diet-conversion`);
    await expect(page).toHaveURL(new RegExp(`/flock/journeys/start\\?bird=${bird}$`));
    await expect(page.getByTestId("diet-vet-card")).toHaveCount(0);
    expect(journeys.starts).toHaveLength(0);
    await context.close();
  });

  test("the vet card is Diet conversion's only; a young bird gets the extra line; lories and lorikeets can't start it", async ({ browser, baseURL }) => {
    const { context, page, journeys } = await open(browser, baseURL!, { admin: true });
    const row = (id: string, name: string, species: string, birth: string | null) => ({ id, name, species, sex: null, photo_url: null, birth_date: birth, passed_at: null });
    const young = new Date(Date.now() - 120 * 86_400_000).toISOString().slice(0, 10);
    await context.route(`${MOCK}/rest/v1/birds**`, (route) => route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" },
      body: JSON.stringify([row("00000000-0000-4000-8000-0000000071b1", "Pip", "Cockatiel", young), row("00000000-0000-4000-8000-0000000071b2", "Sunny", "Rainbow Lorikeet", "2020-05-01"), row("00000000-0000-4000-8000-0000000071b3", "Rio", "Congo grey", null)]) }));
    // Step up: straight to setup, no vet card, no disclaimer.
    await page.goto("/flock/journeys/setup?bird=00000000-0000-4000-8000-0000000071b3&template=step-up");
    await expect(page.getByTestId("journey-setup")).toBeVisible();
    await expect(page.getByTestId("diet-vet-card")).toHaveCount(0);
    await expect(page.getByTestId("diet-disclaimer")).toHaveCount(0);
    // A young bird, and one with no hatch date, get the extra line.
    await page.goto("/flock/journeys/setup?bird=00000000-0000-4000-8000-0000000071b1&template=diet-conversion");
    await expect(page.getByTestId("diet-young")).toHaveText("Young birds still learning to eat on their own need food available all day, so please talk with your vet before changing anything.");
    await page.goto("/flock/journeys/setup?bird=00000000-0000-4000-8000-0000000071b3&template=diet-conversion");
    await expect(page.getByTestId("diet-young")).toBeVisible();
    // A lorikeet: no card, no setup, no way to start.
    await page.goto("/flock/journeys/setup?bird=00000000-0000-4000-8000-0000000071b2&template=diet-conversion");
    await expect(page.getByTestId("diet-not-for-bird")).toContainText("This journey isn't made for Sunny. Lories and lorikeets eat a nectar-based diet, so their food needs are different. Your avian vet is the best guide for any changes.");
    await expect(page.getByTestId("diet-vet-card")).toHaveCount(0);
    await expect(page.getByRole("button", { name: /Start .* journey/ })).toHaveCount(0);
    expect(journeys.starts).toHaveLength(0);
    await context.close();
  });

  test("the eclectus alert sits above the vet card only when its switch is on; other species never see it", async ({ browser, baseURL }) => {
    const { context, page } = await open(browser, baseURL!, { admin: true });
    const row = (id: string, name: string, species: string | null) => ({ id, name, species, sex: null, photo_url: null, birth_date: "2020-05-01", passed_at: null });
    await context.route(`${MOCK}/rest/v1/birds**`, (route) => route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" },
      body: JSON.stringify([row("00000000-0000-4000-8000-0000000071c1", "Ruby", "Eclectus"), row("00000000-0000-4000-8000-0000000071c2", "Rio", null)]) }));
    let on = false;
    const asked: string[] = [];
    await context.route(`${MOCK}/rest/v1/rpc/health_feature_enabled`, (route) => {
      asked.push(route.request().postDataJSON()?.p_feature);
      return route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(on) });
    });
    // Off (as it ships): the vet card alone.
    await page.goto("/flock/journeys/setup?bird=00000000-0000-4000-8000-0000000071c1&template=diet-conversion");
    await expect(page.getByTestId("diet-vet-card")).toBeVisible();
    await expect(page.getByTestId("diet-eclectus")).toHaveCount(0);
    expect(asked).toContain("diet_eclectus_alert");
    await context.close();

    const o = await open(browser, baseURL!, { admin: true });
    await o.context.route(`${MOCK}/rest/v1/birds**`, (route) => route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" },
      body: JSON.stringify([row("00000000-0000-4000-8000-0000000071c1", "Ruby", "Eclectus"), row("00000000-0000-4000-8000-0000000071c2", "Rio", null)]) }));
    on = true;
    await o.context.route(`${MOCK}/rest/v1/rpc/health_feature_enabled`, (route) =>
      route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(on) }));
    // On: the alert comes first, then the vet card.
    await o.page.goto("/flock/journeys/setup?bird=00000000-0000-4000-8000-0000000071c1&template=diet-conversion");
    const alert = o.page.getByTestId("diet-eclectus");
    await expect(alert).toHaveText("Eclectus have specific food needs. They generally do best on plenty of fresh vegetables and fruit, and many avian vets advise caution with heavily fortified pellets and added vitamins. Please make a plan with your avian vet before changing Ruby's food.");
    const [a, v] = await Promise.all([alert.boundingBox(), o.page.getByTestId("diet-vet-card").boundingBox()]);
    expect(a!.y).toBeLessThan(v!.y);
    // Unknown species: no species alert, the general vet card.
    await o.page.goto("/flock/journeys/setup?bird=00000000-0000-4000-8000-0000000071c2&template=diet-conversion");
    await expect(o.page.getByTestId("diet-vet-card")).toBeVisible();
    await expect(o.page.getByTestId("diet-eclectus")).toHaveCount(0);
    await o.context.close();
  });

  test("Diet conversion pages: the vet reminder only for \"I'll call\" once the starting weight is set, and the disclaimer at the bottom", async ({ browser, baseURL }) => {
    const id = "00000000-0000-4000-8000-0000000074a2";
    // No milestone reached: the reminder follows the starting weight alone.
    const diet = { id, birdName: "Willow", slug: "diet-conversion", done: 0, vetCheck: "will_call" as const };
    let o = await open(browser, baseURL!, { admin: true, journeys: { seed: [diet], weight: { level: "none", start: 400, now: 401 } } });
    await o.page.goto(`/flock/journeys/${id}`);
    const reminder = o.page.getByTestId("vet-reminder");
    await expect(reminder).toContainText("Have you had a chance to check in with your avian vet? It's worth doing before the new food becomes a bigger share.");
    await expect(o.page.getByTestId("diet-disclaimer")).toContainText("Kya & Co. helps you keep track of Willow's weight");
    await reminder.getByRole("button", { name: "Remind me later" }).click();
    await expect(reminder).toHaveCount(0);
    expect(o.journeys.calls.find((c) => c.fn === "journey_set_vet_check")?.args).toEqual({ p_journey_id: id, p_choice: "remind_later" });
    await o.context.close();

    o = await open(browser, baseURL!, { admin: true, journeys: { seed: [diet], weight: { level: "none", start: 400, now: 401 } } });
    await o.page.goto(`/flock/journeys/${id}`);
    await o.page.getByTestId("vet-reminder").getByRole("button", { name: "Yes, we've talked" }).click();
    await expect(o.page.getByTestId("vet-reminder")).toHaveCount(0);
    expect(o.journeys.calls.find((c) => c.fn === "journey_set_vet_check")?.args).toEqual({ p_journey_id: id, p_choice: "talked" });
    await o.context.close();

    // Still in the starting week (even with milestone history), or "I've talked": no reminder. Another journey: no disclaimer.
    o = await open(browser, baseURL!, { admin: true, journeys: { weight: { level: "none", start: 400, now: 401, startSet: false }, seed: [{ ...diet, done: 0 },{ ...diet, id: "00000000-0000-4000-8000-0000000074b2", birdName: "Echo", vetCheck: "talked" }, { id: "00000000-0000-4000-8000-0000000074b3", birdName: "Max", slug: "step-up", done: 1 }] } });
    await o.page.goto(`/flock/journeys/${id}`);
    await expect(o.page.getByTestId("journey-page")).toBeVisible();
    await expect(o.page.getByTestId("vet-reminder")).toHaveCount(0);
    await expect(o.page.getByTestId("diet-disclaimer")).toBeVisible();
    await o.page.goto("/flock/journeys/00000000-0000-4000-8000-0000000074b2");
    await expect(o.page.getByTestId("journey-page")).toBeVisible();
    await expect(o.page.getByTestId("vet-reminder")).toHaveCount(0);
    await o.page.goto("/flock/journeys/00000000-0000-4000-8000-0000000074b3");
    await expect(o.page.getByTestId("journey-page")).toBeVisible();
    await expect(o.page.getByTestId("diet-disclaimer")).toHaveCount(0);
    await o.context.close();
  });

  test("your own skill: a name and a description, no steps; one of the 14's names suggests that skill", async ({ browser, baseURL }) => {
    const { context, page, journeys } = await open(browser, baseURL!, { admin: true });
    await page.goto("/flock/journeys/start");
    await page.getByTestId("pick-bird").locator("[data-bird]", { hasText: "Max" }).click();
    await page.getByTestId("write-own").click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Your own skill");
    await expect(page.getByTestId("custom-milestones")).toHaveCount(0);
    const start = page.getByRole("button", { name: "Start Max's journey" });
    await expect(start).toBeDisabled();
    await page.getByTestId("custom-name").fill("step up");
    await expect(page.getByTestId("skill-suggestion")).toContainText("Step up is one of our skills, with its description and safety notes.");
    await expect(page.getByTestId("skill-suggestion").getByRole("button", { name: "Start Step up instead" })).toBeVisible();
    await page.getByTestId("custom-name").fill("Bath time");
    await expect(page.getByTestId("skill-suggestion")).toHaveCount(0);
    await expect(start).toBeEnabled();
    await page.getByTestId("custom-description").fill("Splashing in a shallow dish.");
    await expect(page.getByTestId("custom-description-count")).toHaveText("28 of 500");
    await page.getByTestId("visibility").getByRole("radio", { name: "Just me" }).click();
    await start.click();
    await expect(page).toHaveURL(/\/flock\/journeys\/0000/);
    expect(journeys.starts[0]).toMatchObject({ p_template_slug: null, p_custom_name: "Bath time", p_custom_milestones: null, p_custom_description: "Splashing in a shallow dish.", p_visibility: "private" });
    await expect(page.getByTestId("journey-page")).toBeVisible();
    await expect(page.getByTestId("member-supplied")).toHaveCount(0);
    await context.close();
  });

  test("skills from the Flock: search, the member-supplied label, start this skill, report it", async ({ browser, baseURL }) => {
    const SOURCE = "00000000-0000-4000-8000-0000000074c1";
    const { context, page, journeys, state } = await open(browser, baseURL!, { admin: true, journeys: { seed: [
      { id: SOURCE, birdName: "Sunny", custom: { name: "Bell ringing", milestones: [], description: "Rings the bell when it wants out." }, done: 0, owner: "Robin P.", clips: 1 },
      { id: "00000000-0000-4000-8000-0000000074c2", birdName: "Pip", custom: { name: "Quiet mornings", milestones: [] }, done: 0, owner: "Robin P.", clips: 0 },
    ] } });
    await page.goto("/flock/journeys/start");
    await page.getByTestId("pick-bird").locator("[data-bird]", { hasText: "Max" }).click();
    await page.getByTestId("from-flock-skills").click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Skills from the Flock");
    await expect(page.getByTestId("member-supplied-note")).toContainText("A member shared this skill. It hasn't been reviewed by The Kya Project.");
    // Only a skill with an update is findable.
    const rows = page.locator("[data-member-skill]");
    await expect(rows).toHaveCount(1);
    await expect(rows).toContainText("Bell ringing");
    await expect(rows).toContainText("From Sunny's journey · Robin P.");
    await expect(rows.getByTestId("member-supplied")).toHaveText("Member-supplied journey");
    await page.getByTestId("member-skills-search").fill("harness");
    await expect(page.getByTestId("member-skills-empty")).toHaveText("No shared skills match that yet.");
    await page.getByTestId("member-skills-search").fill("wants out");
    await expect(rows).toHaveCount(1);
    await rows.click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Bell ringing");
    await expect(page.getByTestId("member-supplied-note")).toBeVisible();
    await expect(page.getByTestId("skill-description")).toHaveText("Rings the bell when it wants out.");
    await expect(page.getByTestId("see-source")).toHaveText("See Sunny's journey");
    await page.getByRole("button", { name: "Start this skill" }).click();
    await expect(page).toHaveURL(/\/flock\/journeys\/0000/);
    expect(journeys.starts.at(-1)).toMatchObject({ p_source_id: SOURCE, p_visibility: "community" });
    expect(journeys.starts.at(-1)!.p_bird_id).toBeTruthy();
    // The copy is yours: no label, and "Started from Sunny's journey" links back.
    await expect(page.getByTestId("member-supplied")).toHaveCount(0);
    await expect(page.getByTestId("started-from")).toHaveText("Started from Sunny's journey");
    await page.getByTestId("started-from").click();
    await expect(page).toHaveURL(new RegExp(`/flock/journeys/${SOURCE}`));
    // The source journey: labeled, "Start this skill", and "Flag this skill" in its menu.
    await expect(page.getByTestId("member-supplied-note")).toBeVisible();
    await expect(page.getByTestId("start-this-skill")).toBeVisible();
    await page.getByTestId("journey-other-menu").click();
    await page.getByTestId("options-sheet").locator("[data-action='flag']").click();
    const sheet = page.getByTestId("flag-sheet");
    await sheet.locator("[data-reason='care_standards']").click();
    await page.getByTestId("flag-send").click();
    await expect(page.getByTestId("flag-sent")).toBeVisible();
    expect(state.calls.find((c) => c.fn === "flock_report")!.args).toMatchObject({ p_subject_type: "journey", p_subject_id: SOURCE, p_reason: "care_standards" });
    // The Journeys tab labels it too.
    await page.goto("/flock/journeys");
    await expect(page.locator(`[data-journey-card='${SOURCE}']`).getByTestId("member-supplied")).toBeVisible();
    await context.close();
  });

  test("mark known skills: tap, save, and the button counts them", async ({ browser, baseURL }) => {
    const { context, page, journeys } = await open(browser, baseURL!, { admin: true, journeys: { knownSlugs: ["target-training"] } });
    await page.goto("/flock/journeys/start");
    await page.getByTestId("pick-bird").locator("[data-bird]", { hasText: "Echo" }).click();
    await page.getByRole("button", { name: "Mark what Echo already knows" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("What does Echo already know?");
    await expect(page.getByText("It goes on his skill list, and those journeys start as finished.")).toBeVisible();
    await expect(page.locator("[data-skill='target-training']")).toHaveAttribute("aria-pressed", "true");
    await page.locator("[data-skill='wave']").click();
    await page.getByRole("button", { name: "Save 2 skills" }).click();
    await expect(page).toHaveURL(/\/flock\/journeys\/start\?bird=/);
    expect(journeys.known[0]).toMatchObject({ p_template_slugs: ["target-training", "wave"] });
    await context.close();
  });
});

test.describe("journeys: posting updates and milestones (admin, phone)", () => {
  const CLIP = "cfstream:0123456789abcdef0123456789abcdef";
  const stepUp = { id: "00000000-0000-4000-8000-0000000074a1", birdName: "Echo", slug: "step-up", done: 2, lastPostedDaysAgo: 2 };

  test("a good day: post a big moment with a question, no milestone question, then a share card", async ({ browser, baseURL }) => {
    const { context, page, journeys } = await open(browser, baseURL!, { admin: true, journeys: { seed: [stepUp] } });
    await page.goto(`/flock/journeys/00000000-0000-4000-8000-0000000074a1`);
    await page.getByTestId("post-update").click();
    await expect(page.getByTestId("post-camera")).toBeVisible();
    await expect(page.getByTestId("working-on")).toHaveCount(0);
    await expect(page.locator("[data-flock-tab]")).toHaveCount(0);

    await page.goto(`/flock/journeys/00000000-0000-4000-8000-0000000074a1/post?clip=${CLIP}`);
    const compose = page.getByTestId("post-compose");
    // Nothing to answer first: Post is ready with just the clip.
    await expect(compose).not.toContainText("How into it");
    await expect(compose.getByTestId("engagement")).toHaveCount(0);
    const post = page.getByRole("button", { name: "Post", exact: true });
    await expect(post).toBeEnabled();
    await compose.getByTestId("caption").fill("Three seconds on my hand! Almonds or walnuts?");
    // A question on a community journey shows to the Flock too.
    await expect(compose.getByTestId("ask-community")).toHaveText("Your question will show to the Flock too, so members can answer.");
    await expect(compose.getByTestId("ask-flock")).toHaveCount(0);
    await expect(compose.getByTestId("posting-to")).toContainText("Posting to your followers and the community");
    await expect(compose.getByTestId("posting-to").getByRole("button", { name: "Change" })).toBeVisible();
    await compose.getByTestId("big-moment").getByRole("switch", { name: "This was a big moment" }).click();
    await post.click();

    const after = page.getByTestId("after-post");
    await expect(after).toContainText("Posted to Echo's journey");
    await expect(after.getByRole("heading")).toHaveText("What a moment for Echo!");
    await expect(after.getByRole("button", { name: "Yes!" })).toHaveCount(0);
    await expect(page.getByTestId("tip")).toHaveCount(0);
    const posted = journeys.calls.find((c) => c.fn === "journey_post_update")!;
    expect(posted.args).toMatchObject({ p_journey_id: "00000000-0000-4000-8000-0000000074a1", p_clip_ref: CLIP, p_engagement: null,
      p_caption: "Three seconds on my hand! Almonds or walnuts?", p_big_moment: true });
    expect(journeys.calls.some((c) => c.fn === "journey_reach_milestone")).toBe(false);
    await after.getByRole("button", { name: "Make a share card" }).click();
    await expect(page).toHaveURL(/\/card\?kind=moment&u=0000/);
    await expect(page.getByTestId("card-preview")).toHaveAttribute("alt", "A big moment for Echo!");
    await context.close();
  });

  test("an ordinary update: posted with just the clip, no tip after it, and it isn't a big moment", async ({ browser, baseURL }) => {
    const { context, page, journeys } = await open(browser, baseURL!, { admin: true, journeys: { seed: [stepUp] } });
    await page.goto(`/flock/journeys/00000000-0000-4000-8000-0000000074a1/post?clip=${CLIP}`);
    await page.getByRole("button", { name: "Post", exact: true }).click();
    await expect(page.getByTestId("after-post")).toContainText("Posted to Echo's journey");
    await expect(page.getByTestId("tip")).toHaveCount(0);
    await expect(page.getByTestId("make-share-card")).toHaveCount(0);
    expect(journeys.calls.find((c) => c.fn === "journey_post_update")!.args).toMatchObject({ p_engagement: null, p_caption: null, p_big_moment: false });
    await page.getByRole("button", { name: "Back to the journey" }).click();
    await expect(page).toHaveURL(new RegExp(`/flock/journeys/00000000-0000-4000-8000-0000000074a1$`));
    await context.close();
  });

  test("a clip that's gone: no playback link is asked for, and Trim says so instead of \"still processing\"", async ({ browser, baseURL }) => {
    const { context, page } = await open(browser, baseURL!, { admin: true, journeys: { seed: [stepUp] } });
    const asked: string[] = [];
    await context.route("**/_serverFn/**", async (route) => {
      if (!(route.request().postData() ?? "").includes(CLIP.slice("cfstream:".length))) return route.continue();
      asked.push(new URL(route.request().url()).pathname);
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ result: { gone: true } }) });
    });
    await page.goto(`/flock/journeys/00000000-0000-4000-8000-0000000074a1/post?clip=${CLIP}`);
    await expect(page.getByTestId("post-compose")).toContainText("We couldn't play this clip.");
    await page.getByTestId("trim").click();
    const sheet = page.getByTestId("trim-sheet");
    await expect(sheet.getByRole("alert")).toHaveText("This clip is no longer available. Close this and record a different clip.");
    await expect(sheet).not.toContainText("Getting the clip ready");
    // Only the status was ever asked for (one server function), never a link.
    expect(new Set(asked).size).toBe(1);
    await context.close();
  });

  test("the vet nudge runs on every caption: the card first, and posting is never blocked", async ({ browser, baseURL }) => {
    const { context, page, journeys } = await open(browser, baseURL!, { admin: true, journeys: { seed: [stepUp] } });
    await page.goto(`/flock/journeys/00000000-0000-4000-8000-0000000074a1/post?clip=${CLIP}`);
    await page.getByTestId("caption").fill("Echo has been fluffed up all day and sleeping a lot. Should we keep training?");
    await page.getByRole("button", { name: "Post", exact: true }).click();
    const card = page.getByTestId("vet-nudge");
    await expect(card.getByRole("heading")).toHaveText("This sounds like something for your avian vet");
    await expect(card.getByTestId("find-vet")).toHaveAttribute("href", "https://www.aav.org/page/FindAVet2");
    expect(journeys.calls.some((c) => c.fn === "journey_post_update")).toBe(false);
    await card.getByTestId("post-anyway").click();
    await expect(page.getByTestId("after-post")).toContainText("Posted to Echo's journey");
    expect(journeys.calls.filter((c) => c.fn === "journey_post_update")).toHaveLength(1);
    await context.close();
  });

  test("Ask the Flock on a private journey: members can share it; free accounts see the Flock sheet", async ({ browser, baseURL }) => {
    const priv = { ...stepUp, visibility: "private" };
    let o = await open(browser, baseURL!, { admin: true, journeys: { seed: [priv] } });
    await o.page.goto(`/flock/journeys/${priv.id}/post?clip=${CLIP}`);
    await o.page.getByTestId("caption").fill("How long did step up take your bird?");
    const ask = o.page.getByTestId("ask-flock");
    await expect(ask).toContainText("Only you can see this journey, so only you will see the question.");
    await ask.getByRole("button", { name: "Ask the Flock" }).click();
    await o.page.getByTestId("change-visibility").getByRole("radio", { name: "The community" }).click();
    await expect.poll(() => o.journeys.calls.find((c) => c.fn === "journey_set_visibility")?.args).toMatchObject({ p_journey_id: priv.id, p_visibility: "community" });
    await o.context.close();

    o = await open(browser, baseURL!, { admin: true, journeys: { tier: "free", seed: [priv] } });
    await o.page.goto(`/flock/journeys/${priv.id}/post?clip=${CLIP}`);
    await o.page.getByTestId("caption").fill("How long did step up take your bird?");
    await o.page.getByTestId("ask-flock").getByRole("button", { name: "Ask the Flock" }).click();
    const sheet = o.page.getByTestId("flock-only-sheet");
    await expect(sheet).toHaveAttribute("data-reason", "ask");
    await expect(o.page.getByRole("heading", { name: "Ask the Flock" })).toBeVisible();
    await expect(sheet).toContainText("In the Flock, you can ask other members about your journey");
    await expect(sheet).not.toContainText("$");
    await o.context.close();
  });

  test("[Bird] learned it!: the journey ends, the skill is on the list, a tip for the next person", async ({ browser, baseURL }) => {
    const spin = { id: "00000000-0000-4000-8000-0000000074a2", birdName: "Willow", slug: "spin", done: 0 };
    const { context, page, journeys } = await open(browser, baseURL!, { admin: true, journeys: { seed: [spin] } });
    await page.goto(`/flock/journeys/${spin.id}`);
    await page.getByTestId("learned-it").getByRole("button", { name: "Willow learned it!" }).click();
    const confirm = page.getByTestId("learned-confirm");
    await expect(confirm).toContainText("This finishes the journey and adds spin to Willow's skills.");
    await confirm.getByRole("button", { name: "Finish the journey" }).click();
    await expect(page).toHaveURL(/\/finished$/);
    expect(journeys.calls.find((c) => c.fn === "journey_finish")!.args).toEqual({ p_journey_id: spin.id, p_how: "learned" });
    await expect(page.getByTestId("finished-title")).toHaveText("Willow learned spin!");
    await expect(page.getByText("Spin is now on Willow's skill list.")).toBeVisible();
    await expect(page.getByText("Shown to members who start Spin later.")).toBeVisible();
    await page.getByTestId("finisher-tip").fill("Pick one direction and stay with it.");
    await page.getByRole("button", { name: "Done" }).click();
    await expect(page).toHaveURL(new RegExp(`/flock/journeys/${spin.id}$`));
    expect(journeys.calls.find((c) => c.fn === "journey_save_finisher_tip")!.args).toMatchObject({ p_journey_id: spin.id, p_body: "Pick one direction and stay with it." });
    expect(journeys.calls.some((c) => c.fn === "journey_share_milestone")).toBe(false);
    await context.close();
  });

  test("Diet conversion finishes as \"[Bird] is on the new diet\"; a weight pause can't be finished as learned", async ({ browser, baseURL }) => {
    const diet = { id: "00000000-0000-4000-8000-0000000074a2", birdName: "Willow", slug: "diet-conversion", done: 2, vetCheck: "talked" as const };
    let o = await open(browser, baseURL!, { admin: true, journeys: { seed: [diet], weight: { level: "none", start: 400, now: 401 } } });
    await o.page.goto(`/flock/journeys/${diet.id}`);
    await o.page.getByTestId("learned-it").getByRole("button", { name: "Willow is on the new diet" }).click();
    await o.page.getByTestId("learned-confirm").getByRole("button", { name: "Finish the journey" }).click();
    await expect(o.page).toHaveURL(/\/finished$/);
    await expect(o.page.getByTestId("finished-title")).toHaveText("Willow is on the new diet");
    await expect(o.page.getByText("is now on Willow's skill list.")).toHaveCount(0);
    await o.context.close();

    o = await open(browser, baseURL!, { admin: true, journeys: { seed: [{ ...diet, status: "paused", pausedReason: "weight_drop" }], weight: { level: "pause", start: 400, now: 378 } } });
    await o.page.goto(`/flock/journeys/${diet.id}`);
    await expect(o.page.getByTestId("weight-paused")).toBeVisible();
    await expect(o.page.getByTestId("learned-it")).toHaveCount(0);
    await o.context.close();
  });

  test("which journey: with two going, Post an update asks which, with when each was last posted", async ({ browser, baseURL }) => {
    const spin = { id: "00000000-0000-4000-8000-0000000074a2", birdName: "Willow", slug: "spin", done: 1 };
    const { context, page } = await open(browser, baseURL!, { admin: true, journeys: { seed: [stepUp, spin] } });
    await page.goto("/flock/journeys");
    await page.getByTestId("post-update-any").click();
    const sheet = page.getByTestId("which-journey");
    await expect(page.getByRole("heading", { name: "Post an update for…" })).toBeVisible();
    await expect(sheet.locator("[data-journey]")).toHaveCount(2);
    await expect(sheet.locator("[data-journey='00000000-0000-4000-8000-0000000074a1']")).toContainText("Echo · Step up");
    await expect(sheet.locator("[data-journey='00000000-0000-4000-8000-0000000074a1']")).toContainText("Last posted 2 days ago");
    await expect(sheet.locator("[data-journey='00000000-0000-4000-8000-0000000074a2']")).toContainText("Nothing posted yet");
    await expect(sheet.getByRole("button", { name: "Or start a new journey" })).toBeVisible();
    await sheet.locator("[data-journey='00000000-0000-4000-8000-0000000074a2']").click();
    await expect(page).toHaveURL(new RegExp(`/flock/journeys/00000000-0000-4000-8000-0000000074a2/post$`));
    await context.close();
  });

  test("at the clip limit the camera offers Flock membership instead", async ({ browser, baseURL }) => {
    const { context, page } = await open(browser, baseURL!, { admin: true, journeys: { tier: "free", seed: [stepUp], canAddClip: false } });
    await page.goto(`/flock/journeys/00000000-0000-4000-8000-0000000074a1/post`);
    const card = page.getByTestId("clip-limit");
    await expect(card.getByRole("heading")).toHaveText("This journey has 10 clips");
    await expect(card.getByRole("link", { name: "Compare with Flock membership" })).toHaveAttribute("href", "/flock/you/membership");
    await context.close();
  });

  test("free accounts post privately: Posting to just you, no Change", async ({ browser, baseURL }) => {
    const { context, page } = await open(browser, baseURL!, { admin: true, journeys: { tier: "free", seed: [{ ...stepUp, visibility: "private" }] } });
    await page.goto(`/flock/journeys/00000000-0000-4000-8000-0000000074a1/post?clip=${CLIP}`);
    await expect(page.getByTestId("posting-to")).toHaveText("Posting to just you");
    await expect(page.getByTestId("posting-to").getByRole("button", { name: "Change" })).toHaveCount(0);
    await context.close();
  });

  test("free co-carers read their bird's journey comments, read-only (1.20f)", async ({ browser, baseURL }) => {
    const { context, page, state } = await open(browser, baseURL!, { admin: true, journeys: { tier: "free", seed: [stepUp] } });
    const UPDATE = "00000000-0000-4000-8000-0000000074f1";
    state.comments.push({ comment_id: "00000000-0000-4000-8000-0000000074f2", subject_type: "journey_update", subject_id: UPDATE,
      author_id: "00000000-0000-4000-8000-0000000074f3", author_name: "Alex R.", body: "Try the perch next.", created_at: new Date(Date.now() - 3_600_000).toISOString() });
    await page.goto(`/flock/comments/journey_update/${UPDATE}`);
    const comment = page.locator("[data-comment='00000000-0000-4000-8000-0000000074f2']");
    await expect(comment).toContainText("Alex R.");
    await expect(comment).toContainText("Try the perch next.");
    // No writing: no box, no reaction button, no Reply, no menu (Report, Block).
    await expect(page.getByTestId("comment-composer")).toHaveCount(0);
    await expect(page.getByTestId("comment-react")).toHaveCount(0);
    await expect(page.getByTestId("comment-reply")).toHaveCount(0);
    await expect(page.getByTestId("comment-more")).toHaveCount(0);
    const b = (await comment.getByTestId("comment-bubble").boundingBox())!;
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(700);
    await page.mouse.up();
    await expect(page.getByTestId("action-sheet")).toHaveCount(0);
    await context.close();
  });

  test("free co-carers reach the comments from the clip viewer, only when there are some (1.20f)", async ({ browser, baseURL }) => {
    const id = stepUp.id;
    const commented = "00000000-0000-4000-8000-000000009001";
    const empty = "00000000-0000-4000-8000-000000009000";
    const { context, page, state } = await open(browser, baseURL!, { admin: true, journeys: { tier: "free", seed: [{ ...stepUp, clips: 2, visibility: "private" }] } });
    state.comments.push({ comment_id: "00000000-0000-4000-8000-0000000079c2", subject_type: "journey_update", subject_id: commented,
      author_id: "00000000-0000-4000-8000-00000000e002", author_name: "Priya S.", body: "Echo looks so relaxed!", created_at: new Date(Date.now() - 3_600_000).toISOString() });

    // "1 comment" opens the read-only thread; no Go button or report.
    await page.goto(`/flock/journeys/${id}/story?u=${commented}`);
    await expect(page.getByTestId("story-comment")).toContainText("1 comment");
    await expect(page.getByTestId("go-bird")).toHaveCount(0);
    await expect(page.getByTestId("story-report")).toHaveCount(0);
    await page.getByTestId("story-comment").click();
    await expect(page).toHaveURL(new RegExp(`/flock/comments/journey_update/${commented}\\?j=${id}$`));
    await expect(page.locator("[data-comment='00000000-0000-4000-8000-0000000079c2']")).toContainText("Echo looks so relaxed!");
    await expect(page.getByTestId("comment-composer")).toHaveCount(0);

    // An update nobody has commented on shows no comment link at all.
    await page.goto(`/flock/journeys/${id}/story?u=${empty}`);
    await expect(page.getByTestId("story-clip")).toHaveAttribute("data-update", empty);
    await expect(page.getByTestId("story-comment")).toHaveCount(0);
    expect(state.calls.filter((c) => ["flock_comment_create", "flock_react", "flock_report", "flock_block"].includes(c.fn))).toEqual([]);
    await context.close();
  });

  test("Diet conversion: a heads-up at the amber trend; a weight pause lifts only after confirming the vet call", async ({ browser, baseURL }) => {
    const diet = { id: "00000000-0000-4000-8000-0000000074a2", birdName: "Willow", slug: "diet-conversion", done: 1 };
    let o = await open(browser, baseURL!, { admin: true, journeys: { seed: [diet], weight: { level: "notice", start: 400, now: 389 } } });
    await o.page.goto(`/flock/journeys/00000000-0000-4000-8000-0000000074a2`);
    await expect(o.page.getByTestId("weight-line")).toHaveText("Starting weight 400 g · 3-day average 389 g");
    await expect(o.page.getByTestId("weight-notice")).toHaveText("Willow's weight is down a little from the start. Keep weighing every day, and go slower if it keeps dropping.");
    await expect(o.page.getByTestId("post-update")).toBeVisible();
    await o.context.close();

    o = await open(browser, baseURL!, { admin: true, journeys: { seed: [{ ...diet, status: "paused", pausedReason: "weight_drop" }], weight: { level: "pause", start: 400, now: 378 } } });
    await o.page.goto(`/flock/journeys/00000000-0000-4000-8000-0000000074a2`);
    const paused = o.page.getByTestId("weight-paused");
    await expect(paused).toContainText("Willow's weight has dropped. Put the usual food back and call your avian vet before going further.");
    await expect(o.page.getByTestId("post-update")).toHaveCount(0);
    const resume = paused.getByRole("button", { name: "Resume the journey" });
    await expect(resume).toBeDisabled();
    await paused.getByTestId("vet-confirm").check();
    await resume.click();
    await expect.poll(() => o.journeys.calls.some((c) => c.fn === "journey_resume_after_vet")).toBe(true);
    await expect(o.page.getByTestId("post-update")).toBeVisible();
    await o.context.close();
  });

  test("Diet conversion's weight card: the 3-day average line, a reading left out, a re-weigh, missed days, and a quick drop", async ({ browser, baseURL }) => {
    const id = "00000000-0000-4000-8000-0000000074a2";
    const diet = { id, birdName: "Willow", slug: "diet-conversion", done: 2, vetCheck: "talked" as const };
    let o = await open(browser, baseURL!, { admin: true, journeys: { seed: [diet], weight: { level: "none", start: 400, now: 398, avg: 399,
      excluded: [{ grams: 371, daysAgo: 3, reason: "other_time" }] } } });
    await o.page.goto(`/flock/journeys/${id}`);
    const card = o.page.getByTestId("weight-card");
    await expect(card.getByTestId("weight-line")).toHaveText("Starting weight 400 g · 3-day average 399 g");
    await expect(card.getByTestId("weight-avg-line")).toBeVisible();
    await expect(card.locator("[data-counted='false']")).toHaveCount(1);
    await expect(card.getByTestId("weight-not-counted")).toContainText("371 g · Not counted: weighed at a different time than usual.");
    await expect(card.getByTestId("weight-recheck")).toHaveCount(0);
    await expect(card.getByTestId("weigh-today")).toHaveCount(0);
    await o.context.close();

    // A sudden drop waiting for the re-weigh, and no weigh-in for a few days.
    o = await open(browser, baseURL!, { admin: true, journeys: { seed: [diet], weight: { level: "none", start: 400, now: 360, avg: 400, recheck: true, missed: true },
      weighReminders: [{ journey_id: id, bird_id: "00000000-0000-4000-8000-0000000071b9", bird_name: "Willow", days_since_weigh: 3 }] } });
    await o.page.goto(`/flock/journeys/${id}`);
    const recheck = o.page.getByTestId("weight-recheck");
    await expect(recheck).toContainText("That's a big change from last time. Weigh Willow again to double-check?");
    await expect(o.page.getByTestId("weight-chart").locator("[data-counted='false']")).toHaveCount(1);
    await expect(recheck.getByRole("link", { name: "Weigh Willow again" })).toHaveAttribute("href", /\/birds\/.+\/weight\?log=true$/);
    await expect(o.page.getByTestId("weight-card").getByTestId("weigh-today")).toContainText("Weigh Willow today so we can keep an eye on things during the switch.");
    await o.page.goto("/flock");
    await expect(o.page.getByTestId("weigh-today")).toContainText("Weigh Willow today so we can keep an eye on things during the switch.");
    await expect(o.page.getByTestId("weigh-today").getByRole("link", { name: "Log a weight" })).toHaveAttribute("href", "/birds/00000000-0000-4000-8000-0000000071b9/weight?log=true");
    await o.context.close();

    // The re-weigh confirmed it: paused, with the quick-drop message.
    o = await open(browser, baseURL!, { admin: true, journeys: { seed: [{ ...diet, status: "paused", pausedReason: "weight_drop" }], weight: { level: "pause", start: 400, now: 362, avg: 374, pauseKind: "sudden" } } });
    await o.page.goto(`/flock/journeys/${id}`);
    await expect(o.page.getByTestId("weight-paused")).toContainText("Willow's weight dropped quickly. Put the usual food back and call your avian vet today.");
    await expect(o.page.getByTestId("weight-recheck")).toHaveCount(0);
    await o.context.close();
  });
});

test.describe("journeys: pages, the Journeys tab, following and Today (admin, phone)", () => {
  const mine = { id: "00000000-0000-4000-8000-0000000074a1", birdName: "Echo", slug: "step-up", done: 3, clips: 4, followers: 6 };
  const kiwi = { id: "00000000-0000-4000-8000-0000000074a3", birdName: "Kiwi", slug: "recall", done: 5, clips: 3, owner: "Alex R.", region: "Great Lakes", followers: 2 };
  const mango = { id: "00000000-0000-4000-8000-0000000074a4", birdName: "Mango", slug: "spin", done: 2, clips: 2, owner: "Cy T.", region: "Texas" };

  test("your journey: header, the skill folded away, no steps, clip grid with tags, learned it, and the menu", async ({ browser, baseURL }) => {
    const { context, page, journeys } = await open(browser, baseURL!, { admin: true, journeys: { seed: [mine] } });
    await page.goto(`/flock/journeys/00000000-0000-4000-8000-0000000074a1`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Echo · Step up");
    await expect(page.getByText("Day 17 · 6 following")).toBeVisible();
    await expect(page.getByTestId("journey-progress")).toHaveCount(0);
    await expect(page.getByTestId("progress-bar")).toHaveCount(0);
    // The description and safety notes fold away under the header.
    const about = page.getByTestId("skill-about");
    await expect(about.getByTestId("skill-description")).toBeHidden();
    await about.locator("summary").click();
    await expect(about.getByTestId("skill-description")).toContainText("Your bird steps onto your hand calmly and by choice, without biting.");
    await expect(about.getByTestId("safety-notes")).toContainText("Stop at the first sign of stress.");
    await expect(page.getByTestId("post-update")).toBeVisible();
    await expect(page.getByRole("button", { name: "Day one vs. now" })).toBeVisible();
    await expect(page.getByTestId("learned-it")).toHaveText("Echo learned it!");
    const grid = page.getByTestId("clip-grid");
    await expect(grid.locator("[data-tile]")).toHaveCount(4);
    await expect(grid.locator("[data-tag='big_moment']")).toHaveText(/Big moment/);
    await expect(grid.locator("[data-tag='milestone']")).toHaveCount(0);
    await expect(grid.locator("[data-tag='question']")).toHaveText(/Question/);
    await expect(grid.locator("[data-tag='day_one']")).toHaveText(/Day one/);
    await expect(page.getByTestId("follow")).toHaveCount(0);

    await page.getByTestId("journey-menu-button").click();
    const menu = page.getByTestId("journey-menu");
    await expect(menu.locator("[data-menu]")).toHaveText([
      "Pause this journeyKeeps everything. Drops out of the callout until you resume.",
      "We're happy where we areEnds it gently. No badge, no judgment.",
      "Change who sees itCommunity or just me",
      "Delete journeyRemoves the journey and its clips",
    ]);
    await menu.locator("[data-menu='pause']").click();
    await expect.poll(() => journeys.calls.find((c) => c.fn === "journey_set_status")?.args).toMatchObject({ p_status: "paused" });
    await expect(page.getByTestId("paused-note")).toHaveText("This journey is paused.");
    await page.getByTestId("journey-menu-button").click();
    await expect(page.getByTestId("journey-menu").locator("[data-menu='resume']")).toBeVisible();
    await page.getByTestId("journey-menu").locator("[data-menu='who']").click();
    await page.getByTestId("menu-visibility").getByRole("radio", { name: "Just me" }).click();
    await expect.poll(() => journeys.calls.find((c) => c.fn === "journey_set_visibility")?.args).toMatchObject({ p_visibility: "private" });
    await page.getByTestId("journey-menu-button").click();
    await page.getByTestId("journey-menu").locator("[data-menu='delete']").click();
    await expect(page.getByTestId("delete-confirm")).toContainText("This removes the journey and its 4 clips for good. It can't be undone.");
    await page.getByRole("button", { name: "Keep it" }).click();
    await expect(page.getByTestId("journey-menu")).toBeVisible();
    // We're happy where we are: ends it through journey_finish.
    await page.getByTestId("journey-menu").locator("[data-menu='happy']").click();
    await expect.poll(() => journeys.calls.find((c) => c.fn === "journey_finish")?.args).toEqual({ p_journey_id: "00000000-0000-4000-8000-0000000074a1", p_how: "happy_where_we_are" });
    await context.close();
  });

  test("someone else's community journey: Follow (members), no menu, no posting", async ({ browser, baseURL }) => {
    const { context, page, journeys } = await open(browser, baseURL!, { admin: true, journeys: { seed: [kiwi] } });
    await page.goto(`/flock/journeys/00000000-0000-4000-8000-0000000074a3`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Kiwi · Recall");
    await expect(page.getByTestId("journey-menu-button")).toHaveCount(0);
    await expect(page.getByTestId("post-update")).toHaveCount(0);
    await expect(page.getByTestId("learned-it")).toHaveCount(0);
    const follow = page.getByTestId("follow");
    await expect(follow).toHaveText("Follow");
    await follow.click();
    await expect(follow).toHaveText("Following");
    expect(journeys.calls.find((c) => c.fn === "journey_follow")!.args).toMatchObject({ p_journey_id: "00000000-0000-4000-8000-0000000074a3", p_follow: true });
    await context.close();
  });

  test("the Journeys tab: your journeys first, then From the Flock with big cards, and the chips change what's shown", async ({ browser, baseURL }) => {
    const done = { id: "00000000-0000-4000-8000-0000000074a5", birdName: "Max", slug: "wave", done: 0, status: "finished" };
    const { context, page, journeys } = await open(browser, baseURL!, { admin: true, journeys: { seed: [mine, done, kiwi, { ...mango, following: true }] } });
    await page.goto("/flock/journeys");
    // Your journeys: active ones first, then finished; never other members'.
    const yours = page.getByTestId("your-journeys");
    await expect(yours.getByRole("heading")).toHaveText("Your journeys");
    await expect(yours.locator("[data-your-journey]")).toHaveCount(2);
    await expect(yours.locator("[data-your-journey]").first()).toHaveAttribute("data-status", "active");
    await expect(yours.locator("[data-your-journey]").first()).toContainText("Echo · Step up");
    await expect(yours.locator(`[data-your-journey='${done.id}']`)).toContainText(/Learned it · \d+ days?/);
    await expect(page.getByTestId("start-journey")).toHaveText("Start something new");
    const flock = page.getByTestId("from-the-flock");
    await expect(flock.getByRole("heading", { name: "From the Flock" })).toBeVisible();
    const cards = flock.getByTestId("journey-cards").locator("[data-journey-card]");
    await expect(cards).toHaveCount(2);
    await expect(page.locator("[data-journey-card='00000000-0000-4000-8000-0000000074a3']")).toContainText("Kiwi · Recall");
    await expect(page.locator("[data-journey-card='00000000-0000-4000-8000-0000000074a3']")).toContainText("Day 17 · Alex R. · 2 following");
    await expect(page.locator("[data-journey-card='00000000-0000-4000-8000-0000000074a3']")).not.toContainText(" of 7");
    await page.getByTestId("journeys-chips").getByRole("button", { name: "Tricks" }).click();
    await expect(cards).toHaveCount(1);
    await expect(cards.first()).toContainText("Mango · Spin");
    await page.getByTestId("journeys-chips").getByRole("button", { name: "Following" }).click();
    await expect(cards).toHaveCount(1);
    await page.getByTestId("journeys-chips").getByRole("button", { name: "Basics" }).click();
    await expect(cards).toHaveCount(1);
    expect(journeys.calls.filter((c) => c.fn === "journey_feed").map((c) => c.args.p_filter)).toEqual(expect.arrayContaining(["for_you", "tricks", "following", "basics"]));
    await cards.first().click();
    await expect(page).toHaveURL(/\/flock\/journeys\/0000/);
    await context.close();
  });

  // CD6 (mockup Journeys.dc.html): in a desktop window the band holds the
  // description and Start a journey; Your journeys sit two across with their
  // own Post an update; From the Flock is a grid (three across at 1280px and
  // wider, two below) with a Following / Everyone switch in place of chips.
  test("the Journeys tab on desktop: the band, Your journeys two across, and the grid with Following / Everyone", async ({ browser, baseURL }) => {
    const done = { id: "00000000-0000-4000-8000-0000000074a5", birdName: "Max", slug: "wave", done: 0, status: "finished" };
    const { context, page, journeys } = await open(browser, baseURL!, { admin: true, size: "desktop-wide", journeys: { seed: [mine, done, kiwi, { ...mango, following: true }] } });
    await page.goto("/flock/journeys");
    await expect(page.getByTestId("journeys-desktop")).toBeVisible();
    // The band: title, description, and Start a journey level with them.
    const header = page.locator("header").first();
    await expect(header.getByRole("heading", { level: 1 })).toHaveText("Journeys");
    await expect(header.getByTestId("journeys-desk-line")).toContainText("What members are teaching their birds, and how they're doing it.");
    const start = header.getByTestId("journeys-desk-start");
    await expect(start).toHaveText("Start a journey");
    await expect(start).toHaveAttribute("href", "/flock/journeys/start");
    await expect(start).toHaveCSS("background-color", "rgb(205, 234, 176)");
    // The phone's buttons and chips aren't drawn.
    await expect(page.getByTestId("start-journey")).toHaveCount(0);
    await expect(page.getByTestId("post-update-any")).toHaveCount(0);
    await expect(page.getByTestId("journeys-chips")).toHaveCount(0);

    // Your journeys: two across; Post an update on the active one only.
    const yours = page.getByTestId("your-journeys");
    await expect(yours.getByRole("heading")).toHaveText("Your journeys");
    const tiles = yours.locator("[data-your-journey]");
    await expect(tiles).toHaveCount(2);
    await expect(tiles.first()).toContainText("Echo is learning step up");
    await expect(yours.locator(`[data-your-journey='${done.id}']`)).toContainText("Max · Wave");
    await expect(yours.locator(`[data-your-journey='${done.id}']`)).toContainText(/Learned it · \d+ days?/);
    const a = (await tiles.nth(0).boundingBox())!;
    const b = (await tiles.nth(1).boundingBox())!;
    expect(Math.round(a.y)).toBe(Math.round(b.y));
    expect(b.x).toBeGreaterThan(a.x + a.width);
    await expect(yours.getByTestId("journey-desk-post")).toHaveCount(1);
    await expect(tiles.first().getByTestId("journey-desk-post")).toHaveAttribute("href", `/flock/journeys/${mine.id}/post`);

    // From the Flock: three across, the skill on the cover, whose it is.
    const flock = page.getByTestId("from-the-flock");
    await expect(flock.getByRole("heading", { name: "From the Flock" })).toBeVisible();
    const grid = flock.getByTestId("journey-cards");
    const cards = grid.locator("[data-journey-card]");
    await expect(cards).toHaveCount(2);
    const columns = () => grid.evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(" ").length);
    expect(await columns()).toBe(3);
    const kiwiCard = page.locator(`[data-journey-card='${kiwi.id}']`);
    await expect(kiwiCard.getByTestId("journey-card-skill")).toHaveText("Recall");
    await expect(kiwiCard).toContainText("Kiwi is learning recall");
    await expect(kiwiCard.getByTestId("journey-card-line")).toHaveText("Alex R. · Day 17");
    // The content column: 1000px at 1440, beside the 260px sidebar.
    const body = (await page.getByTestId("journeys-desktop").boundingBox())!;
    expect(Math.round(body.width)).toBe(1000);

    // Everyone is lit by default; Following reads journey_feed('following').
    const show = page.getByTestId("journeys-show");
    await expect(show).toHaveAttribute("aria-label", "Filter journeys");
    await expect(show.locator("[data-show='everyone']")).toHaveAttribute("aria-pressed", "true");
    await show.locator("[data-show='following']").click();
    await expect(page).toHaveURL(/filter=following/);
    await expect(show.locator("[data-show='following']")).toHaveAttribute("aria-pressed", "true");
    await expect(cards).toHaveCount(1);
    await expect(cards.first()).toContainText("Mango is learning spin");
    await show.locator("[data-show='everyone']").click();
    await expect(page).not.toHaveURL(/filter=/);
    await expect(cards).toHaveCount(2);
    expect(journeys.calls.filter((c) => c.fn === "journey_feed").map((c) => c.args.p_filter)).toEqual(expect.arrayContaining(["for_you", "following"]));

    // Narrower (the column, 1024–1279px): the same page, two across.
    await page.setViewportSize({ width: 1100, height: 800 });
    await expect.poll(columns).toBe(2);
    await expect(header.getByTestId("journeys-desk-start")).toBeVisible();
    await context.close();
  });

  test("the Journeys tab on the Duo is the phone page", async ({ browser, baseURL }) => {
    const { context, page } = await open(browser, baseURL!, { admin: true, size: "duo", journeys: { seed: [mine, kiwi] } });
    await page.goto("/flock/journeys");
    await expect(page.getByTestId("start-journey")).toHaveText("Start something new");
    await expect(page.getByTestId("journeys-chips")).toBeVisible();
    await expect(page.getByTestId("journeys-desktop")).toHaveCount(0);
    await expect(page.getByTestId("journeys-desk-line")).toHaveCount(0);
    await context.close();
  });

  test("Feed: the Journeys row (Your journey, followed, community fill), big-moment and learned-it cards with reactions, and the story viewer", async ({ browser, baseURL }) => {
    const finished = { id: "00000000-0000-4000-8000-0000000074a6", birdName: "Sunny", slug: "wave", done: 0, owner: "Priya S.", status: "finished", following: true };
    const pip = { id: "00000000-0000-4000-8000-0000000074a7", birdName: "Pip", slug: "wave", done: 0, clips: 1, owner: "Jo L." };
    const { context, page, journeys } = await open(browser, baseURL!, { admin: true, journeys: { seed: [mine, { ...kiwi, following: true }, { ...mango, following: true }, finished, pip] } });
    await page.goto("/flock");
    // CR4: "Journeys" with See all; Your journey first, then journeys you
    // follow, then community journeys; your own never show as a circle.
    const row = page.getByTestId("feed-journeys");
    await expect(row.getByRole("heading", { name: "Journeys" })).toBeVisible();
    await expect(row.getByTestId("feed-journeys-all")).toHaveText("See all");
    await expect(row.getByTestId("feed-journeys-all")).toHaveAttribute("href", "/flock/journeys");
    await expect(row.getByTestId("your-journey").getByTestId("circle-label")).toHaveText("Your journey");
    await expect(row.locator("[data-story]")).toHaveCount(4);
    await expect(row.locator("[data-story] [data-testid='circle-label']")).toHaveText(["Kiwi", "Mango", "Sunny", "Pip"]);
    await expect(row.locator(`[data-story='${pip.id}']`)).toHaveAttribute("data-source", "community");
    await expect(row.locator(`[data-story='${mine.id}']`)).toHaveCount(0);
    // A ring for an unseen clip; a plain one with nothing new.
    await expect(row.locator("[data-story='00000000-0000-4000-8000-0000000074a3']")).toHaveAttribute("data-unseen", "true");
    await expect(row.locator(`[data-story='${finished.id}']`)).toHaveAttribute("data-unseen", "false");
    expect(journeys.calls.some((c) => c.fn === "journey_story_row")).toBe(true);
    expect(journeys.calls.some((c) => c.fn === "journey_milestone_cards")).toBe(false);
    // The old "Journeys you follow" rings are gone.
    await expect(page.getByTestId("follow-rings")).toHaveCount(0);
    // Your journey, with one open: the "Post an update for…" sheet.
    await row.getByTestId("your-journey").click();
    const which = page.getByTestId("which-journey");
    await expect(which.locator("[data-journey]")).toHaveCount(1);
    await expect(which.locator(`[data-journey='${mine.id}']`)).toContainText("Echo · Step up");
    await page.keyboard.press("Escape");
    await expect(which).toHaveCount(0);
    const learned = page.locator(`[data-moment-card='${finished.id}']`);
    await expect(learned).toHaveAttribute("data-kind", "learned");
    await expect(learned.getByTestId("moment-pill")).toHaveText("Learned it · Sunny's wave");
    await expect(learned).toContainText("Sunny learned wave!");
    const card = page.locator("[data-moment-card='00000000-0000-4000-8000-000000009002']");
    await expect(card).toHaveAttribute("data-kind", "big_moment");
    await expect(card).toContainText("Alex R. · Great Lakes · 2h");
    await expect(card.getByTestId("moment-pill")).toHaveText("Big moment · Kiwi's recall");
    await expect(card.locator("[data-reaction]")).toHaveText(["Great job · 12", "Been there · 4", "Rooting for you", "Love this"]);
    await card.locator("[data-reaction='been_there']").click();
    await expect(card.locator("[data-reaction='been_there']")).toHaveText("Been there · 5");
    expect(journeys.calls.find((c) => c.fn === "journey_react")!.args).toMatchObject({ p_subject_type: "journey_update", p_subject_id: "00000000-0000-4000-8000-000000009002", p_kind: "been_there", p_on: true });

    await expect(card.getByTestId("card-comments")).toHaveText("Comment");
    await expect(card.getByTestId("card-who-reacted")).toHaveText("Who reacted");
    await row.locator("[data-story='00000000-0000-4000-8000-0000000074a3']").click();
    await expect(page).toHaveURL(/\/flock\/journeys\/00000000-0000-4000-8000-0000000074a3\/story\?queue=following/);
    await expect(page.getByTestId("story-title")).toHaveText("Kiwi · Recall");
    // Opening the stories clears the ring.
    await expect.poll(() => journeys.calls.some((c) => c.fn === "journey_story_mark_seen" && c.args.p_journey_id === "00000000-0000-4000-8000-0000000074a3")).toBe(true);
    await expect(page.getByTestId("story-line")).toContainText("Alex R.");
    await expect(page.locator("[data-flock-tab]")).toHaveCount(0);
    await expect(page.getByTestId("story-comment")).toHaveText("Say something to Alex");
    await page.getByTestId("go-bird").click();
    await expect(page.getByTestId("go-bird")).toHaveText("Cheered");
    const cheer = journeys.calls.filter((c) => c.fn === "journey_react").at(-1)!;
    expect(cheer.args).toMatchObject({ p_subject_type: "journey_update", p_kind: "great_job", p_on: true });
    // Through Kiwi's clips, then on to the next bird.
    for (let k = 0; k < 3; k++) await page.getByTestId("story-next").click();
    await expect(page).toHaveURL(new RegExp(`/flock/journeys/00000000-0000-4000-8000-0000000074a4/story`));
    await expect(page.getByTestId("story-title")).toHaveText("Mango · Spin");
    await context.close();
  });

  test("Feed: Your journey with nothing open starts one; a community circle opens its stories", async ({ browser, baseURL }) => {
    const { context, page } = await open(browser, baseURL!, { admin: true, journeys: { seed: [mango] } });
    await page.goto("/flock");
    const row = page.getByTestId("feed-journeys");
    await expect(row.locator("[data-story]")).toHaveCount(1);
    await row.locator("[data-story='00000000-0000-4000-8000-0000000074a4']").click();
    await expect(page).toHaveURL(/\/flock\/journeys\/00000000-0000-4000-8000-0000000074a4\/story$/);
    await page.goto("/flock");
    await page.getByTestId("your-journey").click();
    await expect(page).toHaveURL(/\/flock\/journeys\/start/);
    await context.close();
  });

  test("Add something (CR6): Weigh & check goes to care's /check, Post carries the Feed's space, and the journey row follows your open journeys", async ({ browser, baseURL }) => {
    const spin = { id: "00000000-0000-4000-8000-0000000074a2", birdName: "Willow", slug: "spin", done: 0 };
    // One open journey: straight to its update; the Feed's space goes to New post.
    let o = await open(browser, baseURL!, { admin: true, journeys: { seed: [mine, { ...mango, following: true }] } });
    await o.page.goto("/flock?space=good");
    await o.page.getByRole("button", { name: "Add something" }).click();
    let sheet = o.page.getByRole("dialog", { name: "Add something" });
    await expect(sheet.getByRole("link")).toHaveCount(3);
    await expect(sheet.getByTestId("add-check")).toContainText("Weigh & check your flock");
    await expect(sheet.getByTestId("add-check")).toContainText("Opens your daily check for all your birds");
    await expect(sheet.getByTestId("add-check")).toHaveAttribute("href", "/check");
    await expect(sheet.getByTestId("add-post")).toContainText("Post to the community");
    await expect(sheet.getByTestId("add-post")).toContainText("Share a win, ask a question, or say hello");
    await expect(sheet.getByTestId("add-post")).toHaveAttribute("href", "/flock/post/new?space=good");
    const journey = sheet.getByTestId("add-journey");
    await expect(journey).toContainText("Post a journey update");
    // Only your own open journeys (Mango is someone else's).
    await expect(journey.getByTestId("add-row-line")).toHaveText("Echo · Step up");
    await expect(journey).toHaveAttribute("href", `/flock/journeys/${mine.id}/post`);
    // Weigh & check leaves the Community and stays in care.
    await sheet.getByTestId("add-check").click();
    await expect(o.page).toHaveURL(/\/check(\?|$)/);
    expect(await o.page.evaluate(() => localStorage.getItem("kya_mode"))).toBe("care");
    // On the whole Feed (no space), New post opens with nothing preselected.
    await o.page.goto("/flock");
    await o.page.getByRole("button", { name: "Add something" }).click();
    await expect(o.page.getByRole("dialog", { name: "Add something" }).getByTestId("add-post")).toHaveAttribute("href", "/flock/post/new");
    await o.context.close();

    // Several: the row opens one choice per journey, each to its update.
    o = await open(browser, baseURL!, { admin: true, journeys: { seed: [mine, spin] } });
    await o.page.goto("/flock/library");
    await o.page.getByRole("button", { name: "Add something" }).click();
    sheet = o.page.getByRole("dialog", { name: "Add something" });
    const row = sheet.getByTestId("add-journey");
    await expect(row.getByTestId("add-row-line")).toContainText("Echo · Step up");
    await expect(row.getByTestId("add-row-line")).toContainText("Willow · Spin");
    await expect(row).toHaveAttribute("aria-expanded", "false");
    await row.click();
    await expect(row).toHaveAttribute("aria-expanded", "true");
    const choices = sheet.getByTestId("add-journey-choices").locator("[data-journey]");
    await expect(choices).toHaveCount(2);
    await sheet.locator(`[data-journey='${spin.id}']`).click();
    await expect(o.page).toHaveURL(new RegExp(`/flock/journeys/${spin.id}/post`));
    await o.context.close();

    // None open: "Start a journey".
    o = await open(browser, baseURL!, { admin: true, journeys: { seed: [mango] } });
    await o.page.goto("/flock/journeys");
    await o.page.getByRole("button", { name: "Add something" }).click();
    sheet = o.page.getByRole("dialog", { name: "Add something" });
    await expect(sheet.getByTestId("add-journey")).toHaveText("Start a journey");
    await sheet.getByTestId("add-journey").click();
    await expect(o.page).toHaveURL(/\/flock\/journeys\/start/);
    await o.context.close();
  });

  test("comments on a big-moment card: the journey in the header, the comment saved on the update", async ({ browser, baseURL }) => {
    const { context, page, state } = await open(browser, baseURL!, { admin: true, journeys: { seed: [{ ...kiwi, following: true }] } });
    await page.goto("/flock");
    const card = page.locator("[data-moment-card='00000000-0000-4000-8000-000000009002']");
    await card.getByTestId("card-comments").click();
    await expect(page).toHaveURL(/\/flock\/comments\/journey_update\/00000000-0000-4000-8000-000000009002\?/);
    await expect(page.getByTestId("thread-line")).toHaveText("Kiwi · Recall · Alex R.");
    await expect(page.getByTestId("no-comments")).toBeVisible();
    await expect(page.getByTestId("comment-box")).toBeFocused();
    await page.getByTestId("comment-box").fill("Rooting for Kiwi!");
    await page.getByTestId("comment-send").click();
    expect(state.calls.find((c) => c.fn === "flock_comment_create")!.args).toMatchObject({
      p_subject_type: "journey_update", p_subject_id: "00000000-0000-4000-8000-000000009002", p_reply_to: null, p_body: "Rooting for Kiwi!" });
    await expect(page.locator("[data-comment]")).toContainText("Rooting for Kiwi!");
    await context.close();
  });

  test("Day one vs. now: two clips, Play both, Pick clips, and a factual summary", async ({ browser, baseURL }) => {
    const { context, page } = await open(browser, baseURL!, { admin: true, journeys: { seed: [mine] } });
    await page.goto(`/flock/journeys/00000000-0000-4000-8000-0000000074a1`);
    await page.getByRole("button", { name: "Day one vs. now" }).click();
    await expect(page).toHaveURL(/\/compare/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Day one vs. now");
    await expect(page.getByTestId("compare-a")).toHaveAttribute("data-update", /9000$/);
    await expect(page.getByTestId("compare-b")).toHaveAttribute("data-update", /9003$/);
    await expect(page.getByTestId("compare-summary")).toHaveText("16 days, 4 sessions, 1 big moment.");
    await expect(page.getByTestId("play-both")).toBeVisible();
    await page.getByTestId("pick").click();
    await page.getByTestId("pick-sheet").locator("[data-pick$='9001']").click();
    await expect(page.getByTestId("compare-a")).toHaveAttribute("data-update", /9001$/);
    await context.close();
  });
});

test.describe("journeys: finisher tips (admin, phone)", () => {
  const tips = { "step-up": ["Practice right before a meal you were already serving.", "Keep your hand still and let them choose."] };

  test("setup shows one tip at a time, newest first, with Next tip and the count; no names", async ({ browser, baseURL }) => {
    const { context, page } = await open(browser, baseURL!, { admin: true, journeys: { finisherTips: tips } });
    await page.goto("/flock/journeys/start");
    await page.getByTestId("pick-bird").locator("[data-bird]", { hasText: "Echo" }).click();
    await page.locator("[data-template='step-up']").click();
    const card = page.getByTestId("finisher-tips");
    await expect(card.getByRole("heading")).toHaveText("From members who've done Step up");
    await expect(card.getByTestId("finisher-tip-text")).toHaveText("\u201cPractice right before a meal you were already serving.\u201d");
    await expect(card).toContainText("Shared by 2 members who finished");
    await card.getByTestId("next-tip").click();
    await expect(card.getByTestId("finisher-tip-text")).toHaveText("\u201cKeep your hand still and let them choose.\u201d");
    await card.getByTestId("next-tip").click();
    await expect(card.getByTestId("finisher-tip-text")).toHaveText("\u201cPractice right before a meal you were already serving.\u201d");
    // A template with no tips yet shows nothing.
    await page.goto(page.url().replace("template=step-up", "template=recall"));
    await expect(page.getByTestId("journey-setup")).toBeVisible();
    await expect(page.getByTestId("finisher-tips")).toHaveCount(0);
    await context.close();
  });

  test("on your active journey too; free accounts see nothing, not even a lock", async ({ browser, baseURL }) => {
    const seed = [{ id: "00000000-0000-4000-8000-0000000074a1", birdName: "Echo", slug: "step-up", done: 2 }];
    let o = await open(browser, baseURL!, { admin: true, journeys: { seed, finisherTips: tips } });
    await o.page.goto(`/flock/journeys/00000000-0000-4000-8000-0000000074a1`);
    await expect(o.page.getByTestId("finisher-tips")).toContainText("From members who've done Step up");
    await o.context.close();
    o = await open(browser, baseURL!, { admin: true, journeys: { tier: "free", seed, finisherTips: tips } });
    await o.page.goto(`/flock/journeys/00000000-0000-4000-8000-0000000074a1`);
    await expect(o.page.getByTestId("journey-page")).toBeVisible();
    await expect(o.page.getByTestId("finisher-tips")).toHaveCount(0);
    await o.context.close();
  });
});

test.describe("journeys: what a free account sees", () => {
  test("every skill can be started; How others did it opens the Flock sheet with no price; only Just me; one custom journey at a time", async ({ browser, baseURL }) => {
    const { context, page, journeys } = await open(browser, baseURL!, { admin: true, journeys: { tier: "free", openCustom: 1, finisherTips: { wave: ["Reward the first lift."] } } });
    await page.goto("/flock/journeys/start");
    await page.getByTestId("pick-bird").locator("[data-bird]", { hasText: "Buzz" }).click();
    // No locks, no Flock-only group: a trick opens its page like any other skill.
    await expect(page.locator("[data-locked]")).toHaveCount(0);
    await expect(page.getByTestId("template-list").getByRole("heading", { name: "Tricks" })).toBeVisible();
    await page.locator("[data-template='wave']").click();
    await expect(page).toHaveURL(/\/flock\/journeys\/setup\?.*template=wave/);
    await expect(page.getByTestId("flock-only-sheet")).toHaveCount(0);
    // Community content never shows: no tips, no other journeys, just one row that explains the Flock.
    await expect(page.getByTestId("how-others")).toHaveCount(0);
    await expect(page.getByTestId("finisher-tips")).toHaveCount(0);
    await page.getByTestId("how-others-locked").click();
    const sheet = page.getByTestId("flock-only-sheet");
    await expect(page.getByText("Part of the Flock", { exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: "See how others did it" })).toBeVisible();
    await expect(sheet).toContainText("In the Flock, members share their journeys and what helped them, so you can see how other birds learned wave.");
    await expect(sheet).toContainText("The Flock is The Kya Project's community, where you'll find your local chapter, a library of guides and recordings, and other members' journeys.");
    await expect(sheet).toContainText("Every new membership starts with a free trial, and nothing is due today.");
    await expect(sheet.getByRole("button", { name: "Join the Flock" })).toBeVisible();
    await expect(sheet).not.toContainText("$");
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("visibility").locator("[role='radio']")).toHaveText(["Just me"]);
    await expect(page.getByText("Sharing journeys with the community comes with Flock membership.")).toBeVisible();
    await page.getByRole("button", { name: "Start Buzz's journey" }).click();
    await expect.poll(() => journeys.starts.length).toBe(1);
    expect(journeys.starts[0]).toMatchObject({ p_template_slug: "wave", p_visibility: "private" });
    expect(journeys.calls.some((c) => c.fn === "journey_skill_journeys" || c.fn === "journey_finisher_tips_for")).toBe(false);

    await page.goto("/flock/journeys/start");
    await page.getByTestId("pick-bird").locator("[data-bird]", { hasText: "Buzz" }).click();
    // No "Skills from the Flock" for a free account (1.20c), and no call for them.
    await expect(page.getByTestId("write-own")).toBeVisible();
    await expect(page.getByTestId("from-flock-skills")).toHaveCount(0);
    expect(journeys.calls.some((c) => c.fn === "journey_member_skills")).toBe(false);
    await page.getByTestId("write-own").click();
    await expect(page.getByTestId("custom-limit-sheet")).toHaveText(
      "Free accounts can have one custom journey going at a time. Flock members can start as many as they like.Got it");
    await page.getByRole("button", { name: "Got it" }).click();
    // The Journeys tab: no From the Flock for a free account.
    await page.goto("/flock/journeys");
    await expect(page.getByTestId("start-journey")).toBeVisible();
    await expect(page.getByTestId("from-the-flock")).toHaveCount(0);
    await context.close();
  });
});

test("everyone else: every /flock URL sends them Home and no Community code loads", async ({ browser, baseURL }) => {
  for (const size of ["phone", "duo"] as const) {
    const { context, page, flockChunks } = await open(browser, baseURL!, { admin: false, size });
    // The gate (flock_enabled) is the only Community call a non-admin ever makes.
    const calls: string[] = [];
    context.on("request", (r) => { const m = r.url().match(/\/rpc\/((?:flock|journey)_\w+)/); if (m && m[1] !== "flock_enabled") calls.push(m[1]); });
    // Nor the library's table or files.
    context.on("request", (r) => { if (/\/rest\/v1\/library_resources\b|\/storage\/v1\/object\/(?:sign\/)?flock-library\//.test(r.url())) calls.push(r.url()); });
    for (const path of ["/flock", "/flock/journeys", "/flock/journeys/start", "/flock/journeys/setup?bird=x&template=step-up", "/flock/journeys/known?bird=x", "/flock/journeys/00000000-0000-4000-8000-0000000074a1/post", "/flock/journeys/00000000-0000-4000-8000-0000000074a1/finished", "/flock/journeys/00000000-0000-4000-8000-0000000074a1/story", "/flock/journeys/00000000-0000-4000-8000-0000000074a1/compare", "/flock/chapter", "/flock/library", "/flock/spaces", "/flock/learn", "/flock?space=good",
      "/flock/post/new", "/flock/post/00000000-0000-4000-8000-0000000079a1", "/flock/you/notifications", "/admin/review", "/flock/idea", "/admin/ideas", "/flock/chapter?tab=events", "/flock/events/new",
      "/flock/chapter?tab=resources", "/flock/places", "/flock/places?region=texas",
      "/flock/library/00000000-0000-4000-8000-0000000090a1", "/flock/library?type=guides&subject=foraging&q=cups", "/admin/library", "/admin/library/new",
      "/admin/library/00000000-0000-4000-8000-0000000090a1",
      "/flock/votes/00000000-0000-4000-8000-0000000095a1", "/admin/votes", "/admin/votes/new", "/admin/votes/00000000-0000-4000-8000-0000000095a1",
      "/flock/events/00000000-0000-4000-8000-0000000083a1", "/flock/rescue", "/flock/rescue?code=BIRDSANDBEAKS", "/admin/rescues"]) {
      await page.goto(path);
      await expect(page, `${size} ${path}`).toHaveURL(/\/dashboard/);
    }
    await expect(page.locator("[data-flock-tab]")).toHaveCount(0);
    await expect(page.locator("[data-coach='owner-tab-flock']")).toHaveCount(0);
    expect(flockChunks, `${size}: Community code downloaded`).toEqual([]);
    expect(calls, `${size}: Community calls made`).toEqual([]);
    await context.close();
  }
});

test.describe("share a moment with the community (CR10, care side)", () => {
  const MOMENT = "00000000-0000-4000-8000-00000000d1aa";
  const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };

  test("an admin with a shown bird: the switch, off by default; the vet card; on, the saved moment posts to Flock talk", async ({ browser, baseURL }) => {
    const { context, page, state } = await open(browser, baseURL!, { admin: true });
    state.shown.set(ECHO_ID, true);
    const inserts: string[] = [];
    await context.route(`${MOCK}/rest/v1/moments**`, async (route) => {
      if (route.request().method() !== "POST") return route.fallback();
      inserts.push(route.request().postData() ?? "");
      return route.fulfill({ status: 201, contentType: "application/json", headers: cors, body: JSON.stringify({ id: MOMENT }) });
    });
    const shares: string[] = [];
    await context.route("**/_serverFn/**", async (route) => {
      const body = route.request().postData() ?? "";
      if (!body.includes("momentId")) return route.continue();
      shares.push(body);
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ result: { postId: "p1", status: "live" } }) });
    });
    await page.goto(`/birds/${ECHO_ID}/moments`);
    await page.getByRole("button", { name: "Add a milestone" }).click();
    const box = page.getByTestId("moment-share");
    const sw = page.getByTestId("moment-share-switch");
    await expect(box).toContainText("Also share with the community");
    await expect(box).toContainText("Posts to the community Feed");
    await expect(sw).toHaveAttribute("aria-checked", "false");

    // Off: the moment saves exactly as before and nothing is shared.
    await page.locator("#milestone-title").fill("New rope perch");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByText("Milestone added.")).toBeVisible();
    expect(inserts).toHaveLength(1);
    expect(shares).toHaveLength(0);

    // On, with words the vet nudge knows: the card first, then "Post anyway".
    await page.getByRole("button", { name: "Add a milestone" }).click();
    await sw.click();
    await expect(sw).toHaveAttribute("aria-checked", "true");
    await page.locator("#milestone-title").fill("Fluffed up all day");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByTestId("vet-nudge")).toBeVisible();
    expect(inserts).toHaveLength(1);
    await page.getByTestId("post-anyway").click();
    await expect(page.getByText("Shared with the community.")).toBeVisible();
    expect(inserts).toHaveLength(2);
    expect(shares).toHaveLength(1);
    expect(shares[0]).toContain(MOMENT);
    expect(shares[0]).toMatch(/Echo(?:'|\\u0027|\\x27)s Fluffed up all day/);

    // A failed share leaves the moment saved and says so.
    await context.unroute("**/_serverFn/**");
    await context.route("**/_serverFn/**", async (route) => {
      const body = route.request().postData() ?? "";
      if (!body.includes("momentId")) return route.continue();
      return route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ error: "nope" }) });
    });
    await page.getByRole("button", { name: "Add a milestone" }).click();
    await sw.click();
    await page.locator("#milestone-title").fill("First flight");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByText("Your moment is saved. We couldn't share it with the community.")).toBeVisible();
    expect(inserts).toHaveLength(3);
    await context.close();
  });

  test("everyone else: the sheet is unchanged, and no Community code or call", async ({ browser, baseURL }) => {
    const { context, page, flockChunks } = await open(browser, baseURL!, { admin: false });
    const calls: string[] = [];
    context.on("request", (r) => {
      const m = r.url().match(/\/rpc\/((?:flock|journey)_\w+)/);
      if (m && m[1] !== "flock_enabled") calls.push(m[1]);
      if (/\/rest\/v1\/flock_|MomentShareSwitch/.test(r.url())) calls.push(r.url());
    });
    await page.goto(`/birds/${ECHO_ID}/moments`);
    await page.getByRole("button", { name: "Add a milestone" }).click();
    await expect(page.locator("#milestone-title")).toBeVisible();
    await expect(page.getByRole("button", { name: "Save", exact: true })).toBeVisible();
    await expect(page.getByTestId("moment-share")).toHaveCount(0);
    expect(flockChunks, "Community code downloaded").toEqual([]);
    expect(calls, "Community calls made").toEqual([]);
    await context.close();
  });
});

test.describe("the delete account screen (care side)", () => {
  const paid = (source: string, status = "active") => ({ source, status, plan: "monthly", current_period_end: new Date(Date.now() + 20 * 86_400_000).toISOString() });

  test("a member billed by Apple or Google is told to cancel there; a web member and an ended one see no note", async ({ browser, baseURL }) => {
    const { context, page } = await open(browser, baseURL!, { admin: false, membersOpen: true });
    let rows: unknown[] = [];
    let reads = 0;
    await context.route(`${MOCK}/rest/v1/entitlements**`, (route) => {
      reads++;
      return route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(rows) });
    });
    const note = page.getByTestId("store-membership-note");
    const openSheet = async (next: unknown[]) => {
      rows = next;
      reads = 0;
      await page.goto("/account");
      await page.getByRole("button", { name: "Delete account" }).click();
      await expect(page.getByText("Type DELETE to confirm")).toBeVisible();
      await expect.poll(() => reads).toBeGreaterThan(0);
    };
    await openSheet([paid("apple")]);
    await expect(note).toHaveText("Your Flock membership is billed through Apple. Deleting your account doesn't cancel it. Cancel it in your iPhone's Settings, under your name, then Subscriptions.");
    await openSheet([paid("google", "trialing")]);
    await expect(note).toHaveText("Your Flock membership is billed through Google Play. Deleting your account doesn't cancel it. Cancel it in Google Play, under Payments and subscriptions.");
    for (const none of [[], [paid("stripe")], [paid("apple", "canceled")]]) {
      await openSheet(none);
      await page.waitForTimeout(300);
      await expect(note).toHaveCount(0);
    }
    await context.close();
  });

  test("everyone else: the screen is unchanged, and nothing about memberships is read or loaded", async ({ browser, baseURL }) => {
    const { context, page, flockChunks } = await open(browser, baseURL!, { admin: false });
    const calls: string[] = [];
    context.on("request", (r) => { if (/\/rest\/v1\/(entitlements|billing_)|StoreMembershipDeleteNote|storeBilling/.test(r.url())) calls.push(r.url()); });
    await page.goto("/account");
    await page.getByRole("button", { name: "Delete account" }).click();
    await expect(page.getByText("Type DELETE to confirm")).toBeVisible();
    await page.waitForLoadState("networkidle").catch(() => {});
    await expect(page.getByTestId("store-membership-note")).toHaveCount(0);
    expect(flockChunks, "Community code downloaded").toEqual([]);
    expect(calls, "membership reads or code").toEqual([]);
    await context.close();
  });
});

test.describe("posts, comments and reactions (admin, phone)", () => {
  const ALEX = "00000000-0000-4000-8000-00000000e001";
  const PRIYA = "00000000-0000-4000-8000-00000000e002";
  const POST = "00000000-0000-4000-8000-0000000079a1";
  const PRIYA_C = "00000000-0000-4000-8000-0000000079c1";
  const seed = (state: FlockState) => {
    state.posts.push({ post_id: POST, author_id: ALEX, author_name: "Alex R.", space: "learn", title: "Recall treats", body: "What treat works best for recall?",
      status: "live", created_at: new Date(Date.now() - 3 * 3_600_000).toISOString(), great_job: 2, been_there: 1, mine: [] });
    state.comments.push({ comment_id: PRIYA_C, subject_type: "post", subject_id: POST, author_id: PRIYA, author_name: "Priya S.",
      body: "Mango ignores almonds.", created_at: new Date(Date.now() - 60 * 60_000).toISOString(), great_job: 3, mine: [] });
  };
  const created = (state: FlockState, fn: string) => state.calls.filter((c) => c.fn === fn);

  test("write a post: Post to chips, title, text, the GPS note; Do good waits for review", async ({ browser, baseURL }) => {
    const { context, page, state } = await open(browser, baseURL!, { admin: true });
    await page.goto("/flock/post/new");
    await expect(page).toHaveURL(/\/flock\/post\/new$/);
    await expect(page.locator("[data-flock-tab]")).toHaveCount(0);
    const chips = page.getByTestId("post-to").getByRole("button");
    await expect(chips.locator("[data-tile-name]")).toHaveText(["Flock talk", "Start here", "Do good", "Great Lakes chapter"]);
    await expect(chips).toContainText(["Questions, small wins, and everyday life with your birds", "Say hello and ask your first questions", "Rescue, conservation, and ways to help", "Members near you"]);
    await expect(chips.first()).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("composer-post")).toBeDisabled();
    await expect(page.getByTestId("writing-card").getByTestId("add-photos")).toBeVisible();
    await expect(page.getByTestId("gps-note")).toHaveText("Photos lose their location data when you post.");
    await page.getByTestId("post-title").fill("Pegboard foraging");
    await page.getByTestId("post-body-input").fill("Thinking of building one for Echo out of a pegboard. Would love to see yours before I start.");
    await page.getByTestId("composer-post").click();
    await expect(page).toHaveURL(/\/flock\?space=learn$/);
    await expect(page.locator("[data-post]").first()).toContainText("Pegboard foraging");
    expect(created(state, "flock_post_create")[0].args).toMatchObject({ p_space: "learn", p_title: "Pegboard foraging", p_photo_paths: [], p_bird_id: null, p_vet_nudged: false });

    await page.goto("/flock/post/new?space=good");
    await expect(page.getByTestId("post-to").locator("[data-space='good']")).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("review-hint")).toContainText("We review Do good posts before they go live");
    await expect(page.getByTestId("composer-post")).toHaveText("Send for review");
    await page.getByTestId("post-body-input").fill("Our local rescue took in 12 birds this month and is low on pellets.");
    await page.getByTestId("composer-post").click();
    await expect(page).toHaveURL(/\/flock\?space=good$/);
    await expect(page.locator("[data-post]").first().getByTestId("post-status")).toHaveText("Waiting for review");
    // Nothing to react to or comment on until it's live.
    await expect(page.locator("[data-post]").first().getByTestId("react-button")).toHaveCount(0);
    await context.close();
  });

  test("new post: attach a shown bird, its box with Remove, and the bird sent with the post", async ({ browser, baseURL }) => {
    const { context, page, state } = await open(browser, baseURL!, { admin: true });
    const BIRD = "00000000-0000-4000-8000-0000000072b1";
    await context.route(`${MOCK}/rest/v1/birds**`, (route) => route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" },
      body: JSON.stringify([{ id: BIRD, name: "Buzz", species: "Budgie", photo_url: null }]) }));
    state.shown.set(BIRD, true);
    await page.goto("/flock/post/new");
    const card = page.getByTestId("writing-card");
    await expect(card.getByTestId("attach-bird")).toHaveCount(0);
    await card.getByTestId("attach-bird-open").click();
    await page.locator(`[data-bird='${BIRD}']`).click();
    await expect(card.getByTestId("attach-bird")).toContainText("Buzz");
    await card.getByTestId("attach-bird-remove").click();
    await expect(card.getByTestId("attach-bird")).toHaveCount(0);
    await card.getByTestId("attach-bird-open").click();
    await page.locator(`[data-bird='${BIRD}']`).click();
    // "Save to [bird]'s moments too" (CR8): your own bird, checked by default.
    const saves: string[] = [];
    let failSave = false;
    await context.route("**/_serverFn/**", async (route) => {
      const body = route.request().postData() ?? "";
      if (!(body.includes("postId") && !body.includes("postIds") && body.includes("day"))) return route.continue();
      saves.push(body);
      if (failSave) return route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ error: "nope" }) });
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ result: { momentId: "m1", already: false } }) });
    });
    await expect(card.getByTestId("save-to-moments")).toHaveText("Save to Buzz's moments too");
    await expect(card.getByTestId("save-to-moments-input")).toBeChecked();
    await page.getByTestId("post-body-input").fill("He walked right on the scale by himself this morning.");
    await page.getByTestId("composer-post").click();
    await expect(page).toHaveURL(/\/flock\?space=learn$/);
    expect(created(state, "flock_post_create")[0].args).toMatchObject({ p_space: "learn", p_bird_id: BIRD });
    expect(saves).toHaveLength(1);

    // Unchecked: the post goes up and nothing is saved to moments.
    await page.goto("/flock/post/new");
    await card.getByTestId("attach-bird-open").click();
    await page.locator(`[data-bird='${BIRD}']`).click();
    await card.getByTestId("save-to-moments-input").uncheck();
    await page.getByTestId("post-body-input").fill("Second weigh-in of the week.");
    await page.getByTestId("composer-post").click();
    await expect(page).toHaveURL(/\/flock\?space=learn$/);
    expect(saves).toHaveLength(1);

    // A failed save leaves the post up and says so.
    failSave = true;
    await page.goto("/flock/post/new");
    await card.getByTestId("attach-bird-open").click();
    await page.locator(`[data-bird='${BIRD}']`).click();
    await page.getByTestId("post-body-input").fill("Third weigh-in of the week.");
    await page.getByTestId("composer-post").click();
    await expect(page).toHaveURL(/\/flock\?space=learn$/);
    await expect(page.getByText("Your post is up. We couldn't save it to Buzz's moments.")).toBeVisible();
    expect(created(state, "flock_post_create")).toHaveLength(3);
    await context.close();
  });

  // Links to our own sites (src/lib/memberLinks.ts). The website is a stand-in: nothing real is reached.
  // Each link starts its own line, so the preview shows both whatever the font.
  const BODY = "https://www.thekyaproject.com/blog, our guide.\napp.thekyaproject.com/flock/library.\nNot ours: thekyaproject.com.example.com or https://example.com <b>hi</b>";
  const seedLinks = async (context: BrowserContext, state: FlockState) => {
    seed(state);
    state.posts[0].body = BODY;
    state.comments[0].body = "Thanks! I started at thekyaproject.com. My chapter is at app.thekyaproject.com/flock/chapter, but not example.com. Gifts: app.thekyaproject.com/gift";
    await context.route(/^https:\/\/(www\.)?thekyaproject\.com\//, (route) => route.fulfill({ status: 200, contentType: "text/html", body: "<title>Website</title>" }));
  };
  for (const size of ["phone", "desktop-wide"] as const) {
    test(`links to our own sites (${size}): tappable in the preview, the post and comments; everything else is plain text`, async ({ browser, baseURL }) => {
      const { context, page, state } = await open(browser, baseURL!, { admin: true, size });
      await seedLinks(context, state);
      const shot = async (name: string) => { if (process.env.LINK_SHOTS) await page.screenshot({ path: `${process.env.LINK_SHOTS}/${size}-${name}.png` }); };
      const tap = (l: Locator) => (size === "phone" ? l.tap() : l.click());
      const post = page.locator(`[data-post='${POST}']`);
      const inPost = post.getByTestId("member-link");

      // The Feed's preview: each link opens itself, never the post.
      await page.goto("/flock");
      await expect(inPost).toHaveCount(2);
      await expect(post.getByRole("link", { name: "https://www.thekyaproject.com/blog (opens in a new tab)", exact: true })).toBeVisible();
      await expect(post.getByRole("link", { name: "app.thekyaproject.com/flock/library", exact: true })).toBeVisible();
      await expect(post.locator("b", { hasText: /^hi$/ })).toHaveCount(0);
      expect((await inPost.first().boundingBox())!.height).toBeGreaterThanOrEqual(24);
      await inPost.first().scrollIntoViewIfNeeded();
      await shot("feed");
      const opened = context.waitForEvent("page");
      await tap(inPost.first());
      const site = await opened;
      await expect(site).toHaveURL("https://thekyaproject.com/blog");
      await site.close();
      await expect(page).toHaveURL(/\/flock$/);
      await tap(inPost.nth(1));
      await expect(page).toHaveURL(/\/flock\/library$/);
      await page.goBack();
      await expect(page).toHaveURL(/\/flock$/);
      // Anywhere else still opens the post.
      await post.getByTestId("post-body").getByText("Recall treats").click();
      await expect(page).toHaveURL(new RegExp(`/flock/post/${POST}`));

      // The post and its comments.
      await expect(inPost).toHaveCount(2);
      await expect(inPost.first()).toHaveAttribute("href", "https://thekyaproject.com/blog");
      const comment = page.locator(`[data-comment='${PRIYA_C}']`);
      await expect(comment.getByTestId("member-link")).toHaveCount(3);
      // On the web, a payment page is an ordinary app link.
      await expect(comment.getByTestId("member-link").nth(2)).toHaveAttribute("href", "/gift");
      await expect(comment.getByTestId("member-link").nth(2)).not.toHaveAttribute("target", "_blank");
      await expect(comment.getByTestId("member-link").first()).toHaveText("thekyaproject.com (opens in a new tab)");
      await comment.scrollIntoViewIfNeeded();
      await shot("post");
      await tap(comment.getByTestId("member-link").nth(1));
      await expect(page).toHaveURL(/\/flock\/chapter$/);
      expect(context.pages()).toHaveLength(1);
      await context.close();
    });
  }

  test("links to our own sites: one below the preview's last line, reached with Tab, still opens itself when tapped", async ({ browser, baseURL }) => {
    const { context, page, state } = await open(browser, baseURL!, { admin: true, size: "desktop-wide" });
    await seedLinks(context, state);
    state.posts[0].body = "thekyaproject.com/blog\n\n\n\n\napp.thekyaproject.com/flock/library";
    await page.goto("/flock");
    const post = page.locator(`[data-post='${POST}']`);
    const links = post.getByTestId("member-link");
    const scrolled = () => post.getByTestId("post-body").locator("p").evaluate((p) => p.scrollTop);
    // Tab shows the hidden link, and moving on puts the preview back.
    await links.first().focus();
    await page.keyboard.press("Tab");
    await expect(links.nth(1)).toBeFocused();
    expect(await scrolled()).toBeGreaterThan(0);
    await page.keyboard.press("Tab");
    expect(await scrolled()).toBe(0);
    // A click that moves focus from one link to the other never shifts the text under it.
    await links.first().focus();
    await links.nth(1).click();
    await expect(page).toHaveURL(/\/flock\/library$/);
    await context.close();
  });

  test("From the spaces (CR5): compact cards with the space and time, 3 lines, Great job and Comment; a tap opens the post", async ({ browser, baseURL }) => {
    const { context, page, state } = await open(browser, baseURL!, { admin: true });
    seed(state);
    await page.goto("/flock");
    await expect(page.getByRole("heading", { level: 2, name: "From the spaces" })).toBeVisible();
    const post = page.locator(`[data-post='${POST}']`);
    await expect(post).toHaveAttribute("data-compact", "true");
    await expect(post.getByTestId("post-meta")).toHaveText("Flock talk · 3h");
    await expect(post.getByRole("heading", { level: 3 })).toHaveText("Recall treats");
    await expect(post.getByTestId("post-body").locator("p")).toHaveClass(/line-clamp-3/);
    await expect(post.getByTestId("react-button")).toHaveText("Great job");
    await expect(post.getByTestId("comment-button")).toHaveText("Comment");
    await expect(post.getByTestId("post-thumb")).toHaveCount(0);
    // A space has its name as the title instead of the heading.
    await page.goto("/flock?space=learn");
    await expect(page.locator(`[data-post='${POST}']`)).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name: "From the spaces" })).toHaveCount(0);
    await page.locator(`[data-post='${POST}']`).getByTestId("post-body").click();
    await expect(page).toHaveURL(new RegExp(`/flock/post/${POST}$`));
    await expect(page.locator(`[data-post='${POST}']`)).not.toHaveAttribute("data-compact");
    await context.close();
  });

  test("the vet nudge: warning signs bring up the red card, and posting is never blocked", async ({ browser, baseURL }) => {
    const { context, page, state } = await open(browser, baseURL!, { admin: true });
    await page.goto("/flock/post/new");
    await page.getByTestId("post-body-input").fill("Echo has been fluffed up all day, sleeping a lot since yesterday and isn\u2019t eating much. Should I worry?");
    await page.getByTestId("composer-post").click();
    const card = page.getByTestId("vet-nudge");
    await expect(card.getByRole("heading")).toHaveText("This sounds like something for your avian vet");
    await expect(card).toContainText("Birds hide illness, so it's worth calling today rather than waiting on replies.");
    await expect(page.getByTestId("find-vet")).toHaveAttribute("href", "https://www.aav.org/page/FindAVet2");
    await expect(page.getByTestId("find-vet")).toHaveAttribute("target", "_blank");
    expect(created(state, "flock_post_create")).toHaveLength(0);
    await page.getByTestId("post-anyway").click();
    await expect(page).toHaveURL(/\/flock\?space=learn$/);
    expect(created(state, "flock_post_create")[0].args).toMatchObject({ p_vet_nudged: true });
    await context.close();
  });

  test("an everyday post brings up no vet card", async ({ browser, baseURL }) => {
    const { context, page, state } = await open(browser, baseURL!, { admin: true });
    await page.goto("/flock/post/new");
    await page.getByTestId("post-body-input").fill("Is avocado safe for parrots? Smoky loves his bath, all fluffed up. That's a burning question.");
    await page.getByTestId("composer-post").click();
    await expect(page).toHaveURL(/\/flock\?space=learn$/);
    expect(created(state, "flock_post_create")[0].args).toMatchObject({ p_vet_nudged: false });
    await context.close();
  });

  test("the urgent vet card: an emergency phrase wins over a today one, and posting is still never blocked", async ({ browser, baseURL }) => {
    const { context, page, state } = await open(browser, baseURL!, { admin: true });
    await page.goto("/flock/post/new");
    // Today and urgent both match: urgent wins.
    await page.getByTestId("post-body-input").fill("Echo has been fluffed up all day and I think he breathed the Teflon fumes.");
    await page.getByTestId("composer-post").click();
    const card = page.getByTestId("vet-nudge");
    await expect(card).toHaveAttribute("data-tier", "urgent");
    await expect(card.getByRole("heading")).toHaveText("This could be an emergency");
    await expect(card).toContainText("Call your avian vet or an emergency vet now. Please don't wait for replies here.");
    await expect(card.getByTestId("find-vet")).toHaveText("Find an emergency vet");
    await expect(card.getByTestId("find-vet")).toHaveAttribute("href", "https://www.aav.org/page/FindAVet2");
    expect(created(state, "flock_post_create")).toHaveLength(0);
    // Editing the text puts the card away; a today phrase alone brings back the today card.
    await page.getByTestId("post-body-input").fill("Echo has been fluffed up all day.");
    await expect(card).toHaveCount(0);
    await page.getByTestId("composer-post").click();
    await expect(page.getByTestId("vet-nudge")).toHaveAttribute("data-tier", "today");
    await expect(page.getByTestId("vet-nudge").getByRole("heading")).toHaveText("This sounds like something for your avian vet");
    // Urgent again, then post anyway.
    await page.getByTestId("post-body-input").fill("Kiwi ate chocolate and keeps vomiting.");
    await page.getByTestId("composer-post").click();
    await expect(page.getByTestId("vet-nudge")).toHaveAttribute("data-tier", "urgent");
    await page.getByTestId("post-anyway").click();
    await expect(page).toHaveURL(/\/flock\?space=learn$/);
    expect(created(state, "flock_post_create")[0].args).toMatchObject({ p_vet_nudged: true });
    await context.close();
  });

  test("comments: the box is focused, replying names the person, press and hold menus", async ({ browser, baseURL }) => {
    const { context, page, state } = await open(browser, baseURL!, { admin: true });
    seed(state);
    await page.goto("/flock");
    const post = page.locator(`[data-post='${POST}']`);
    await expect(post.getByTestId("comment-count")).toHaveText("1 comment");
    await post.getByTestId("comment-button").click();
    await expect(page).toHaveURL(new RegExp(`/flock/post/${POST}\\?focus=1$`));
    await expect(page.locator("[data-flock-tab]")).toHaveCount(0);
    const box = page.getByTestId("comment-box");
    await expect(box).toBeFocused();
    await expect(box).toHaveAttribute("placeholder", "Add a comment for Alex");

    // Reply: "Replying to Priya S.", her name added, nested under her comment.
    await page.locator(`[data-comment='${PRIYA_C}']`).getByTestId("comment-reply").click();
    await expect(page.getByTestId("replying-to")).toHaveText("Replying to Priya S.");
    await expect(box).toHaveValue("@Priya ");
    await box.fill("@Priya walnut, in tiny pieces.");
    await page.getByTestId("comment-send").click();
    expect(created(state, "flock_comment_create")[0].args).toMatchObject({ p_subject_type: "post", p_subject_id: POST, p_reply_to: PRIYA_C, p_body: "@Priya walnut, in tiny pieces." });
    const mine = page.locator("[data-comment][data-reply='true']");
    await expect(mine).toContainText("Brittany K. (you)");
    await expect(page.getByTestId("replying-to")).toHaveCount(0);

    // Press and hold your own: Edit / Delete / Cancel.
    const bubble = mine.getByTestId("comment-bubble");
    const b = (await bubble.boundingBox())!;
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(700);
    await page.mouse.up();
    const sheet = page.getByTestId("options-sheet");
    await expect(sheet.getByRole("button")).toHaveText(["Edit", "Delete", "Cancel"]);
    await sheet.locator("[data-action='edit']").click();
    await expect(page.getByTestId("replying-to")).toHaveText("Editing your comment");
    await box.fill("@Priya walnut, in very tiny pieces.");
    await page.getByTestId("comment-send").click();
    expect(created(state, "flock_comment_edit")[0].args).toMatchObject({ p_body: "@Priya walnut, in very tiny pieces." });

    // Someone else's: Flag / Block / Cancel (mockup 04).
    await page.locator(`[data-comment='${PRIYA_C}']`).getByTestId("comment-more").click();
    await expect(page.getByTestId("options-sheet").locator("[data-action]")).toHaveText([/^Flag this comment/, /^Block Priya S\./, "Cancel"]);
    await page.getByTestId("options-sheet").locator("[data-action='cancel']").click();
    await expect(page.getByTestId("options-sheet")).toHaveCount(0);
    await context.close();
  });

  test("reactions: Great job on a tap, all four on a hold, and who reacted with regions", async ({ browser, baseURL }) => {
    const { context, page, state } = await open(browser, baseURL!, { admin: true });
    seed(state);
    await page.goto("/flock");
    const post = page.locator(`[data-post='${POST}']`);
    await post.getByTestId("react-button").click();
    expect(created(state, "flock_react")[0].args).toMatchObject({ p_subject_type: "post", p_subject_id: POST, p_kind: "great_job", p_on: true });
    await expect(post.getByTestId("react-button")).toHaveAttribute("aria-pressed", "true");
    await post.getByTestId("react-button").click({ button: "right" });
    await expect(page.getByTestId("reaction-picker").getByRole("button")).toHaveText(["Great job", "Been there", "Rooting for you", "Love this"]);
    await page.getByTestId("reaction-picker").locator("[data-pick='love_this']").click();
    await expect(post.getByTestId("react-button")).toHaveText("Love this");

    await post.getByTestId("reaction-summary").click();
    await expect(page).toHaveURL(new RegExp(`/flock/reactions/post/${POST}$`));
    const chips = page.getByTestId("reaction-chips").getByRole("button");
    await expect(chips).toHaveText(["All 3", "Great job 2", "Been there 1"]);
    await expect(page.locator("[data-reactor]")).toHaveCount(3);
    await chips.filter({ hasText: "Been there 1" }).click();
    await expect(page.locator("[data-reactor]")).toHaveCount(1);
    await expect(page.locator("[data-reactor]")).toContainText("Sam T.");
    await expect(page.locator("[data-reactor]")).toContainText("Been there · Great Lakes");
    await context.close();
  });

  test("your own post: press and hold for Edit / Delete; the hourly limit is a kind message", async ({ browser, baseURL }) => {
    const { context, page, state } = await open(browser, baseURL!, { admin: true });
    seed(state);
    await page.goto("/flock/post/new");
    await page.getByTestId("post-body-input").fill("Hello, Flock!");
    await page.getByTestId("composer-post").click();
    await expect(page).toHaveURL(/\/flock\?space=learn$/);
    const mine = page.locator("[data-post]").filter({ hasText: "Hello, Flock!" });
    await mine.getByTestId("post-more").click();
    await expect(page.getByTestId("options-sheet").getByRole("button")).toHaveText(["Pin to the top of Flock talk", "Edit", "Delete", "Cancel"]);
    await page.getByTestId("options-sheet").locator("[data-action='edit']").click();
    await expect(page).toHaveURL(/\/flock\/post\/[0-9a-f-]+\/edit$/);
    await expect(page.getByTestId("post-body-input")).toHaveValue("Hello, Flock!");
    await page.getByTestId("post-body-input").fill("Hello, Flock! Echo says hi.");
    await page.getByTestId("composer-post").click();
    expect(created(state, "flock_post_edit")[0].args).toMatchObject({ p_body: "Hello, Flock! Echo says hi." });
    // Someone else's post: Flag / Block / Cancel.
    await page.goto("/flock");
    await page.locator(`[data-post='${POST}']`).getByTestId("post-more").click();
    await expect(page.getByTestId("options-sheet").locator("[data-action]")).toHaveText(["Pin to the top of Flock talk", /^Flag this post/, /^Block Alex R\./, "Cancel"]);
    await page.getByTestId("options-sheet").locator("[data-action='cancel']").click();

    state.rateLimit = "posts";
    await page.goto("/flock/post/new");
    await page.getByTestId("post-body-input").fill("One more thing");
    await page.getByTestId("composer-post").click();
    await expect(page.getByTestId("composer-error")).toHaveText("You've shared a lot this hour. Take a breather and post again a little later.");
    await expect(page.getByTestId("post-body-input")).toHaveValue("One more thing");
    await context.close();
  });

  test("the chapter's Posts list its posts and post to the chapter", async ({ browser, baseURL }) => {
    const { context, page, state } = await open(browser, baseURL!, { admin: true });
    state.posts.push({ post_id: "00000000-0000-4000-8000-0000000079b1", author_id: ALEX, author_name: "Alex R.", space: "chapter", body: "Picnic in Fort Wayne on Saturday?",
      status: "live", created_at: new Date(Date.now() - 86_400_000).toISOString() });
    await page.goto("/flock/chapter");
    await expect(page.getByTestId("chapter-posts")).toContainText("Picnic in Fort Wayne on Saturday?");
    await expect(page.getByTestId("compose-prompt")).toContainText("Post to the Great Lakes chapter");
    await page.getByTestId("compose-prompt").click();
    await expect(page.getByTestId("post-to").locator("[data-space='chapter']")).toHaveAttribute("aria-pressed", "true");
    await context.close();
  });
});

test.describe("reporting, the review queue and notifications (admin, phone)", () => {
  const ALEX = "00000000-0000-4000-8000-00000000e001";
  const POST = "00000000-0000-4000-8000-0000000079a1";
  const COMMENT = "00000000-0000-4000-8000-0000000079c1";
  const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();
  const seedPost = (state: FlockState) => {
    state.posts.push({ post_id: POST, author_id: ALEX, author_name: "Alex R.", space: "learn", body: "Just clip his wings, problem solved.", status: "live", created_at: hoursAgo(2) });
    state.comments.push({ comment_id: COMMENT, subject_type: "post", subject_id: POST, author_id: ALEX, author_name: "Alex R.", body: "Works every time.", created_at: hoursAgo(1) });
  };

  test("flag a post or a comment: options, a reason and an optional note, then the thank-you (mockups 04–06)", async ({ browser, baseURL }) => {
    const { context, page, state } = await open(browser, baseURL!, { admin: true });
    seedPost(state);
    await page.goto("/flock");
    await page.locator(`[data-post='${POST}']`).getByTestId("post-more").click();
    const options = page.getByTestId("options-sheet");
    await expect(options.locator("[data-action='flag']")).toHaveText("Flag this postThe Kya team reviews it privately. Alex R. won't know who flagged it.");
    await expect(options.locator("[data-action='block']")).toHaveText("Block Alex R.You won't see each other's posts, comments, or journeys. You can undo this in Settings.");
    await options.locator("[data-action='flag']").click();
    const sheet = page.getByTestId("flag-sheet");
    await expect(page.getByRole("heading", { name: "What's going on?" })).toBeVisible();
    await expect(page.getByText("The Kya team reviews every flag. Alex R. won't know who flagged it.")).toBeVisible();
    await expect(sheet.getByRole("radio")).toHaveText([
      "Harmful or unkindHarassment, hateful content, or harm to an animal.",
      "Goes against Kya care standardsLike a seed-only diet, clipping, a cage that looks too small, or punishment-based training.",
      "Spam or sellingAds, affiliate links, or selling or trading birds.",
      "Something elseTell us a little in the note below.",
    ]);
    // Send stays greyed out until a reason is picked.
    await expect(page.getByTestId("flag-send")).toBeDisabled();
    await sheet.locator("[data-reason='care_standards']").click();
    await expect(sheet.locator("[data-reason='care_standards']")).toHaveAttribute("aria-checked", "true");
    await expect(page.getByTestId("flag-note")).toHaveAttribute("placeholder", "For example, I think this cage may be too small for a macaw.");
    await page.getByTestId("flag-note").fill("Clipping isn't a behavior fix.");
    await page.getByTestId("flag-send").click();
    const sent = page.getByTestId("flag-sent");
    await expect(sent).toContainText("Thanks for looking out");
    await expect(sent).toContainText("we'll reach out to Alex R. privately, so you won't see a public reply.");
    await expect(page.getByTestId("flag-sent-next")).toHaveText("You can keep scrolling. There's nothing else you need to do.");
    expect(state.calls.find((c) => c.fn === "flock_report")!.args).toMatchObject({ p_subject_type: "post", p_subject_id: POST, p_reason: "care_standards", p_note: "Clipping isn't a behavior fix." });
    await page.getByTestId("flag-done").click();
    await expect(sent).toHaveCount(0);

    // A comment, flagged as harmful: the 24-hour line, and "Done" off the feed.
    await page.goto(`/flock/post/${POST}`);
    await page.locator(`[data-comment='${COMMENT}']`).getByTestId("comment-more").click();
    await page.getByTestId("options-sheet").locator("[data-action='flag']").click();
    await page.getByTestId("flag-sheet").locator("[data-reason='harmful']").click();
    await page.getByTestId("flag-send").click();
    await expect(page.getByTestId("flag-sent-next")).toHaveText("Flags like this one are reviewed within 24 hours.");
    await expect(page.getByTestId("flag-done")).toHaveText("Done");
    expect(state.calls.filter((c) => c.fn === "flock_report").at(-1)!.args).toMatchObject({ p_subject_type: "comment", p_subject_id: COMMENT, p_reason: "harmful", p_note: null });
    await context.close();
  });

  test("the feed's thank-you goes back to the Feed", async ({ browser, baseURL }) => {
    const { context, page, state } = await open(browser, baseURL!, { admin: true });
    seedPost(state);
    await page.goto("/flock");
    await page.locator(`[data-post='${POST}']`).getByTestId("post-more").click();
    await page.getByTestId("options-sheet").locator("[data-action='flag']").click();
    await page.getByTestId("flag-sheet").locator("[data-reason='spam']").click();
    await page.getByTestId("flag-send").click();
    await expect(page.getByTestId("flag-done")).toHaveText("Back to the Feed");
    await context.close();
  });

  test("block from a post and from a comment, and unblock from Blocked members", async ({ browser, baseURL }) => {
    const { context, page, state } = await open(browser, baseURL!, { admin: true });
    seedPost(state);
    const PRIYA = "00000000-0000-4000-8000-00000000e002";
    const PRIYA_POST = "00000000-0000-4000-8000-0000000079a2";
    const PRIYA_COMMENT = "00000000-0000-4000-8000-0000000079c2";
    state.posts.push({ post_id: PRIYA_POST, author_id: PRIYA, author_name: "Priya S.", space: "learn", body: "Our first foraging box!", status: "live", created_at: hoursAgo(3) });
    state.comments.push({ comment_id: PRIYA_COMMENT, subject_type: "post", subject_id: POST, author_id: PRIYA, author_name: "Priya S.", body: "Please don't.", created_at: hoursAgo(0.5) });

    // Block from a post's menu: a calm confirmation, and the post is gone.
    await page.goto("/flock");
    await page.locator(`[data-post='${POST}']`).getByTestId("post-more").click();
    await page.getByTestId("options-sheet").locator("[data-action='block']").click();
    await expect(page.getByRole("heading", { name: "Block Alex R.?" })).toBeVisible();
    await expect(page.getByText("They won't be told.")).toBeVisible();
    await page.getByTestId("confirm-delete").click();
    await expect.poll(() => state.calls.find((c) => c.fn === "flock_block")?.args).toMatchObject({ p_user_id: ALEX, p_on: true });
    await expect(page.locator(`[data-post='${POST}']`)).toHaveCount(0);
    await expect(page.locator(`[data-post='${PRIYA_POST}']`)).toBeVisible();

    // Block from a comment's options.
    state.blocks = [];
    await page.goto(`/flock/post/${POST}`);
    await page.locator(`[data-comment='${PRIYA_COMMENT}']`).getByTestId("comment-more").click();
    await page.getByTestId("options-sheet").locator("[data-action='block']").click();
    await expect(page.getByRole("heading", { name: "Block Priya S.?" })).toBeVisible();
    await page.getByTestId("confirm-delete").click();
    await expect.poll(() => state.calls.filter((c) => c.fn === "flock_block").at(-1)?.args).toMatchObject({ p_user_id: PRIYA, p_on: true });
    await expect(page.locator(`[data-comment='${PRIYA_COMMENT}']`)).toHaveCount(0);

    // Flock settings, Blocked members: the list, and Unblock.
    await page.goto("/flock/you");
    await page.getByText("Blocked members").click();
    await expect(page).toHaveURL(/\/flock\/you\/blocked$/);
    await expect(page.getByTestId("blocked-list").locator("li")).toHaveText([/Priya S\./]);
    await page.getByTestId("unblock").click();
    await expect(page.getByRole("heading", { name: "Unblock Priya S.?" })).toBeVisible();
    await page.getByTestId("confirm-delete").click();
    await expect.poll(() => state.calls.filter((c) => c.fn === "flock_block").at(-1)?.args).toMatchObject({ p_user_id: PRIYA, p_on: false });
    await expect(page.getByText("No one is blocked")).toBeVisible();
    await context.close();
  });

  test("notifications: Today and Earlier, grouped cheers, filters, unread dots, push and email coming", async ({ browser, baseURL }) => {
    const { context, page, state } = await open(browser, baseURL!, { admin: true });
    const base = { ids: ["n"], others: 0, detail: null, note: null, post_id: null, post_title: null, post_space: null, journey_id: null, bird_name: null, skill: null, milestone_title: null, region_name: null, unread: true };
    state.notifications.push(
      { ...base, ids: ["n1"], kind: "reply", actor_name: "Priya S.", subject_type: "comment", subject_id: "c1", detail: "reply", post_id: POST, created_at: new Date(Date.now() - 60_000).toISOString() },
      { ...base, ids: ["n2"], kind: "cheer", actor_name: "Sam T.", others: 11, subject_type: "journey_milestone", subject_id: "m1", detail: "great_job", journey_id: "00000000-0000-4000-8000-0000000074a1", bird_name: "Echo", skill: "Step up", milestone_title: "Steps up with both feet.", created_at: new Date(Date.now() - 2 * 60_000).toISOString() },
      { ...base, ids: ["n3"], kind: "review", actor_name: null, subject_type: "post", subject_id: "p9", detail: "approved", post_id: "00000000-0000-4000-8000-0000000079f9", created_at: new Date(Date.now() - 3 * 60_000).toISOString(), unread: false },
      { ...base, ids: ["n4"], kind: "clip", actor_name: "Alex R.", subject_type: "journey_update", subject_id: "00000000-0000-4000-8000-0000000079e1", journey_id: "00000000-0000-4000-8000-0000000074a3", bird_name: "Kiwi", created_at: hoursAgo(30) },
      { ...base, ids: ["n5"], kind: "chapter", actor_name: "Dana M.", subject_type: "post", subject_id: "p8", post_id: "00000000-0000-4000-8000-0000000079f8", region_name: "Great Lakes", created_at: hoursAgo(50) },
    );
    await page.goto("/flock/you/notifications");
    const chips = page.getByTestId("notif-chips").getByRole("button");
    await expect(chips).toHaveText(["All", "Replies", "Cheers", "My chapter"]);
    const today = page.getByTestId("notif-today");
    await expect(today.locator("[data-notification]")).toHaveText([
      /Priya S\. replied to your comment/,
      /12 people cheered Echo's milestone: steps up with both feet/,
      /Your Do good post is live\. Thanks for sharing it\./,
    ]);
    await expect(page.getByTestId("notif-earlier").locator("[data-notification]")).toHaveText([
      /Kiwi posted a new clip in a journey you follow/,
      /Great Lakes: Dana M\. posted in your chapter/,
    ]);
    await expect(page.getByTestId("unread-dot")).toHaveCount(4);
    await expect(page.getByTestId("notif-settings")).toContainText("Push notifications and email for the Community are coming.");
    await expect.poll(() => state.calls.some((c) => c.fn === "flock_notifications_mark_read")).toBe(true);

    await chips.filter({ hasText: "Cheers" }).click();
    await expect(page).toHaveURL(/filter=cheers/);
    await expect(page.locator("[data-notification]")).toHaveCount(1);
    await chips.filter({ hasText: "All" }).click();
    await page.locator("[data-notification='reply']").click();
    await expect(page).toHaveURL(new RegExp(`/flock/post/${POST}$`));
    await context.close();
  });

  test("the review queue: Do good approve / ask for changes / decline; reports remove / message / keep", async ({ browser, baseURL }) => {
    const { context, page, state } = await open(browser, baseURL!, { admin: true });
    const item = { author_id: ALEX, author_region: "Great Lakes", title: null, photo_count: 0, report_count: 0, reasons: [], notes: [], hidden: false, removed: false, messaged_at: null, journey_id: null };
    state.queue.push(
      { ...item, item_type: "good", subject_type: "post", subject_id: "00000000-0000-4000-8000-0000000079d1", post_id: "00000000-0000-4000-8000-0000000079d1", author_name: "Jordan L.", title: "Help Midwest Avian Rescue replace its aviary roof", body: "They need $4,000 by December.", created_at: hoursAgo(3) },
      { ...item, item_type: "good", subject_type: "post", subject_id: "00000000-0000-4000-8000-0000000079d2", post_id: "00000000-0000-4000-8000-0000000079d2", author_name: "Priya S.", body: "Fosters needed in Ann Arbor.", created_at: hoursAgo(5) },
      { ...item, item_type: "report", subject_type: "comment", subject_id: "00000000-0000-4000-8000-0000000079d3", post_id: POST, author_name: "Alex R.", body: "Just clip his wings, problem solved", report_count: 2, reasons: ["unsafe"], notes: ["Clipping isn't a fix."], hidden: false, created_at: hoursAgo(1) },
    );
    seedPost(state);
    // Reached from Flock settings (reviewers only), with the waiting count.
    await page.goto("/flock/you");
    const entry = page.getByTestId("you-review-queue");
    await expect(entry).toContainText("Admin · 3 waiting");
    await entry.getByRole("button", { name: /Review queue/ }).click();
    await expect(page).toHaveURL(/\/admin\/review$/);
    await expect(page.getByRole("heading", { level: 1, name: "Review queue" })).toBeVisible();
    await expect(page.getByTestId("queue-chips").getByRole("button")).toHaveText(["All 3", "Do good 2", "Events 0", "Places 0", "Rescues 0", "Reports 1"]);
    const roof = page.locator("[data-subject='00000000-0000-4000-8000-0000000079d1']");
    await expect(roof).toContainText("Help Midwest Avian Rescue replace its aviary roof");
    // Each item names its author, space and date.
    await expect(roof.getByTestId("queue-item-label")).toHaveText("Do good");
    await expect(roof).toContainText("Jordan L. · Great Lakes · 3h");
    const reported = page.locator("[data-subject='00000000-0000-4000-8000-0000000079d3']");
    await expect(reported.getByTestId("queue-item-label")).toHaveText("Report · comment · Flock talk");
    await expect(reported).toContainText("Reported by 2 members · 1h");
    expect(state.calls.find((c) => c.fn === "flock_review_post_spaces")!.args).toMatchObject({ p_post_ids: [POST] });
    await roof.locator("[data-act='approve']").click();
    expect(state.calls.find((c) => c.fn === "flock_review_post")!.args).toMatchObject({ p_post_id: "00000000-0000-4000-8000-0000000079d1", p_decision: "approve" });
    await expect(page.getByTestId("queue-chips").getByRole("button")).toHaveText(["All 2", "Do good 1", "Events 0", "Places 0", "Rescues 0", "Reports 1"]);

    await page.locator("[data-subject='00000000-0000-4000-8000-0000000079d2'] [data-act='changes']").click();
    const send = page.getByRole("button", { name: "Send to the author" });
    await expect(send).toBeDisabled();
    await page.getByTestId("review-note-input").fill("Add the rescue's name and a link to its wish list.");
    await send.click();
    expect(state.calls.filter((c) => c.fn === "flock_review_post").at(-1)!.args).toMatchObject({ p_decision: "changes", p_note: "Add the rescue's name and a link to its wish list." });

    const rep = page.locator("[data-subject='00000000-0000-4000-8000-0000000079d3']");
    await expect(rep).toContainText("Reported by 2 members");
    await expect(rep).toContainText("“Just clip his wings, problem solved”");
    await expect(rep.getByTestId("report-reasons")).toContainText("Unsafe advice for birds");
    await rep.locator("[data-act='message']").click();
    await page.getByTestId("review-note-input").fill("Please explain why, or edit it.");
    await page.getByRole("button", { name: "Send message" }).click();
    expect(state.calls.filter((c) => c.fn === "flock_resolve_report").at(-1)!.args).toMatchObject({ p_subject_type: "comment", p_action: "message", p_note: "Please explain why, or edit it." });
    await rep.locator("[data-act='keep']").click();
    expect(state.calls.filter((c) => c.fn === "flock_resolve_report").at(-1)!.args).toMatchObject({ p_action: "keep" });
    await expect(page.getByTestId("queue-empty")).toHaveText("Nothing waiting. Nice.");
    await context.close();
  });

  test("removing something: a reason has to be chosen, and the person is told it", async ({ browser, baseURL }) => {
    const { context, page, state } = await open(browser, baseURL!, { admin: true });
    const report = (id: string) => ({ author_id: ALEX, author_region: "Great Lakes", title: null, photo_count: 0, report_count: 1, reasons: ["spam"], notes: [], hidden: false, removed: false, messaged_at: null, journey_id: null,
      item_type: "report", subject_type: "comment", subject_id: id, post_id: POST, author_name: "Alex R.", body: "Buy my cages", created_at: hoursAgo(1) });
    const [one, two] = ["00000000-0000-4000-8000-0000000079e1", "00000000-0000-4000-8000-0000000079e2"];
    state.queue.push(report(one), report(two));
    await page.goto("/admin/review");
    await page.locator(`[data-subject='${one}'] [data-act='remove']`).click();
    const reasons = page.getByTestId("remove-reasons");
    await expect(reasons).toContainText("Why are you removing it? We'll tell them.");
    await expect(reasons.getByRole("radio")).toHaveCount(4);
    const remove = page.getByRole("dialog").getByRole("button", { name: "Remove" });
    await expect(remove, "nothing goes without a reason").toBeDisabled();
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/r1-phone-remove-reasons.png`, scale: "css" });
    await reasons.getByText("Spam or selling").click();
    await remove.click();
    await expect.poll(() => state.calls.filter((c) => c.fn === "flock_remove_reported").at(-1)?.args).toEqual({ p_subject_type: "comment", p_subject_id: one, p_reason: "spam", p_note: null });
    await page.locator(`[data-subject='${two}'] [data-act='remove']`).click();
    await expect(reasons.getByRole("radio", { checked: true }), "starts empty each time").toHaveCount(0);
    await reasons.getByText("Something else").click();
    await expect(remove, "something else needs words").toBeDisabled();
    await page.getByTestId("review-note-input").fill("It names another member.");
    await remove.click();
    await expect.poll(() => state.calls.filter((c) => c.fn === "flock_remove_reported").at(-1)?.args).toMatchObject({ p_reason: "other", p_note: "It names another member." });

    const note = { others: 0, actor_name: null, subject_type: "comment", subject_id: one, unread: true, journey_id: null, post_id: null, created_at: new Date().toISOString() };
    state.notifications.push({ ...note, ids: ["x1"], kind: "notice", detail: "removed:spam", note: null }, { ...note, ids: ["x2"], kind: "notice", detail: "removed:other", note: "It names another member." }, { ...note, ids: ["x3"], kind: "notice", detail: "removed", note: "From before reasons." });
    await page.goto("/flock/you/notifications");
    await expect(page.locator("[data-notification='notice']")).toHaveText([
      /We removed something you posted\. Reason: Spam or selling\./, /We removed something you posted\. Reason: Something else\. It names another member\./, /We removed something you posted\. From before reasons\./,
    ]);
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/r2-phone-told-why.png`, scale: "css" });
    await context.close();
  });
});

test.describe("today's idea and We tried it (admin, phone)", () => {
  const IDEA = { idea_id: "00000000-0000-4000-8000-0000000082a1", shown_on: "2026-11-08", title: "Wrap a treat in a paper cup", category: "enrichment",
    body: "Fold a plain paper cup around a favorite treat and hand it over.", has_photo: false, is_reused: false,
    my_outcome: null, my_bird_id: null, my_has_photo: false, tried: null, loved_pct: null, top_species: null, photo_count: 0 };

  test("Try today on the Feed, How did [bird] do?, and the tally only from five answers", async ({ browser, baseURL }) => {
    const { context, page, state } = await open(browser, baseURL!, { admin: true });
    state.idea = { ...IDEA };
    await page.goto("/flock");
    // CR4: the amber Try today card, right after the Journeys row.
    const card = page.getByTestId("try-today");
    await expect(card).toContainText("Try today");
    await expect(card).toContainText("Wrap a treat in a paper cup");
    await expect(page.locator("[data-testid='feed-journeys'] + [data-testid='try-today']")).toHaveCount(1);
    await expect(card.getByTestId("tried-it")).toHaveText("Tried it");
    // A space shows only its posts: no Journeys row, no Try today.
    await page.goto("/flock?space=learn");
    await expect(page.getByRole("heading", { level: 1, name: "Flock talk" })).toBeVisible();
    await expect(page.getByTestId("try-today")).toHaveCount(0);
    await expect(page.getByTestId("feed-journeys")).toHaveCount(0);
    await page.goto("/flock");
    await page.getByTestId("try-today").getByTestId("tried-it").click();
    await expect(page).toHaveURL(/\/flock\/idea$/);
    const how = page.getByTestId("how-did");
    await expect(how.getByRole("heading")).toHaveText(/^How did \w+ do\?$/);
    await expect(how.getByRole("radio")).toHaveText(["Loved it", "Curious", /^Not for (him|her|them)$/]);
    await expect(page.getByRole("button", { name: "Share how it went" })).toBeDisabled();
    await how.locator("[data-outcome='loved']").click();
    await page.getByRole("button", { name: "Share how it went" }).click();
    expect(state.calls.find((c) => c.fn === "flock_idea_try")!.args).toMatchObject({ p_idea_id: IDEA.idea_id, p_outcome: "loved", p_photo_path: null });
    await expect(page.getByTestId("my-answer")).toContainText("Loved it");
    await expect(page.getByTestId("tally-soon")).toHaveText("Once five birds have tried it, you'll see how everyone did.");

    Object.assign(state.idea!, { tried: 38, loved_pct: 71, top_species: ["Sun conure", "Caique"] });
    await page.reload();
    const tally = page.getByTestId("idea-tally");
    await expect(tally.getByRole("heading")).toHaveText("38 birds tried it today");
    await expect(tally).toContainText("71% loved it.");
    await expect(tally).toContainText("Most popular with sun conures and caiques.");
    await page.goto("/flock");
    await expect(page.getByTestId("tried-it")).toHaveText("See how everyone did");
    await context.close();
  });

  test("no idea today: no card on Today", async ({ browser, baseURL }) => {
    const { context, page } = await open(browser, baseURL!, { admin: true });
    await page.goto("/flock");
    await expect(page.getByRole("heading", { level: 1, name: "Feed" })).toBeVisible();
    await expect(page.getByTestId("flock-empty")).toBeVisible();
    await expect(page.getByTestId("try-today")).toHaveCount(0);
    await context.close();
  });

  test("admin schedule: two weeks, drafts vs ready, empty days flagged, reorder, New idea", async ({ browser, baseURL }) => {
    const { context, page, state } = await open(browser, baseURL!, { admin: true });
    const day = (n: number) => new Date(Date.UTC(2026, 10, 22 + n)).toISOString().slice(0, 10);
    const row = (n: number, x: Record<string, any>) => ({ day: day(n), idea_id: null, title: null, category: null, body: null, status: null, is_favorite: null, has_photo: null, reused_idea_id: null, reused_title: null, ...x });
    state.schedule = Array.from({ length: 14 }, (_, n) => row(n, n === 6
      ? { reused_idea_id: "00000000-0000-4000-8000-0000000082b9", reused_title: "Muffin tin foraging" }
      : { idea_id: `00000000-0000-4000-8000-0000000082${String(10 + n)}`, title: `Idea ${n + 1}`, category: n % 2 ? "training" : "enrichment", body: "A few lines.", status: n < 4 ? "ready" : "draft", is_favorite: n === 0, has_photo: false }));
    await page.goto("/admin/ideas");
    await expect(page.getByRole("heading", { level: 1, name: "Today's ideas" })).toBeVisible();
    const days = page.getByTestId("idea-days").locator("[data-day]");
    await expect(days).toHaveCount(14);
    await expect(days.nth(0).getByTestId("idea-status")).toHaveText("Ready");
    await expect(days.nth(4).getByTestId("idea-status")).toHaveText("Draft");
    await expect(days.nth(6)).toHaveAttribute("data-state", "empty");
    await expect(days.nth(6)).toContainText("Empty · needs one");
    await expect(days.nth(6)).toContainText("Reuses a favorite: Muffin tin foraging");
    await days.nth(1).getByRole("button", { name: "Move later" }).click();
    expect(state.calls.find((c) => c.fn === "admin_swap_idea_days")!.args).toEqual({ p_a: day(1), p_b: day(2) });

    await page.getByTestId("new-idea").click();
    const sheet = page.getByTestId("idea-sheet");
    await sheet.getByTestId("idea-title").fill("Five-minute target session");
    await sheet.locator("[data-category='training']").click();
    await sheet.getByTestId("idea-body").fill("Reward each touch of the stick.");
    await sheet.getByTestId("idea-day").fill(day(6));
    await sheet.locator("[data-status='ready']").click();
    await sheet.getByRole("button", { name: "Save idea" }).click();
    expect(state.calls.find((c) => c.fn === "admin_save_idea")!.args).toMatchObject({
      p_id: null, p_title: "Five-minute target session", p_category: "training", p_body: "Reward each touch of the stick.", p_status: "ready", p_is_favorite: false, p_scheduled_on: day(6) });
    await context.close();
  });
});

test.describe("chapter events (admin, phone)", () => {
  const at = (days: number, hour: number) => { const d = new Date(); d.setDate(d.getDate() + days); d.setHours(hour, 0, 0, 0); return d.toISOString(); };
  const base = { host_id: "00000000-0000-4000-8000-00000000f002", kind: "meetup", ends_at: null, mode: "in_person", place_name: null, status: "live", spot_limit: null, going: 0, maybe: 0, my_answer: null, has_photo: false, is_mine: false };
  const MEET = "00000000-0000-4000-8000-0000000083a1";
  const ONLINE = "00000000-0000-4000-8000-0000000083a2";
  const VOL = "00000000-0000-4000-8000-0000000083a3";
  const seed = (state: FlockState) => {
    state.events.push(
      { ...base, event_id: MEET, title: "Fall flock meetup", starts_at: at(3, 13), ends_at: at(3, 15), place_name: "Ann Arbor District Library", address: "343 S Fifth Ave, Ann Arbor",
        description: "Humans only this time.", going: 14, host_name: "Priya S.", host_is_lead: true,
        goers: [{ user_id: "u1", name: "Priya S.", photo_path: null }, { user_id: "u2", name: "Alex R.", photo_path: null }] },
      { ...base, event_id: ONLINE, title: "Foraging toy build night", starts_at: at(6, 19), mode: "online", going: 9, online_url: "https://meet.example.com/foraging", host_name: "Sam T." },
      { ...base, event_id: VOL, kind: "volunteer", title: "Holiday volunteer day", starts_at: at(20, 10), place_name: "Midwest Avian Rescue", going: 10, spot_limit: 10 },
      { ...base, event_id: "00000000-0000-4000-8000-0000000083a4", title: "Harvest picnic", starts_at: at(-25, 12), place_name: "Gallup Park", going: 22 },
    );
  };

  test("the Events tab: Coming up and Past, Online and Do good tags, going and spots", async ({ browser, baseURL }) => {
    const { context, page, state } = await open(browser, baseURL!, { admin: true });
    seed(state);
    await page.goto("/flock/chapter?tab=events");
    const up = page.getByTestId("events-upcoming");
    await expect(up.getByRole("heading")).toHaveText("Coming up");
    await expect(up.locator("[data-event]")).toHaveCount(3);
    await expect(up.locator(`[data-event='${MEET}']`)).toContainText("Fall flock meetup");
    await expect(up.locator(`[data-event='${MEET}']`)).toContainText("Ann Arbor District Library");
    await expect(up.locator(`[data-event='${MEET}'] [data-testid='event-count']`)).toHaveText("14 going");
    await expect(up.locator(`[data-event='${ONLINE}']`)).toContainText("Online");
    await expect(up.locator(`[data-event='${VOL}']`)).toContainText("Do good");
    await expect(up.locator(`[data-event='${VOL}'] [data-testid='event-count']`)).toHaveText("10 of 10 spots");
    await expect(page.getByTestId("events-past").locator("[data-event]")).toContainText("22 went");
    await expect(page.getByTestId("suggest-event")).toHaveText("Suggest an event");
    await context.close();
  });

  test("an in-person event: when, where, the safety note, who's going, the host; I'm going adds a calendar file", async ({ browser, baseURL }) => {
    const { context, page, state } = await open(browser, baseURL!, { admin: true });
    seed(state);
    await page.goto(`/flock/events/${MEET}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Fall flock meetup");
    await expect(page.getByTestId("event-where")).toContainText("Ann Arbor District Library");
    await expect(page.getByTestId("event-where")).toContainText("343 S Fifth Ave, Ann Arbor");
    await expect(page.getByTestId("safety-note")).toHaveText("Please meet in public places, and leave birds at home unless the host says they're welcome.");
    await expect(page.getByTestId("event-goers")).toContainText("Priya, Alex, and 12 others going");
    await expect(page.getByTestId("event-host")).toHaveText("Hosted by Priya S., chapter lead");
    await expect(page.getByTestId("rsvp")).toContainText("Adds it to your calendar and sends a reminder the day before.");
    await page.locator("[data-answer='going']").click();
    expect(state.calls.find((c) => c.fn === "flock_event_rsvp")!.args).toEqual({ p_event_id: MEET, p_answer: "going" });
    await expect(page.locator("[data-answer='going']")).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("reminder-line")).toHaveText("We'll remind you the day before.");
    const [download] = await Promise.all([page.waitForEvent("download"), page.getByTestId("add-to-calendar").click()]);
    expect(download.suggestedFilename()).toMatch(/\.ics$/);
    const ics = (await import("node:fs")).readFileSync((await download.path())!, "utf8");
    expect(ics).toContain("SUMMARY:Fall flock meetup");
    expect(ics).toContain("LOCATION:Ann Arbor District Library\\, 343 S Fifth Ave\\, Ann Arbor");
    await context.close();
  });

  test("an online event's link appears only once you're going; a full volunteer day says so", async ({ browser, baseURL }) => {
    const { context, page, state } = await open(browser, baseURL!, { admin: true });
    seed(state);
    await page.goto(`/flock/events/${ONLINE}`);
    await expect(page.getByTestId("event-link-hidden")).toHaveText("The link appears once you say you're going.");
    await expect(page.getByTestId("safety-note")).toHaveCount(0);
    await page.locator("[data-answer='going']").click();
    await expect(page.getByTestId("event-link")).toHaveAttribute("href", "https://meet.example.com/foraging");
    // Whoever set it up deleted their account: it stays, and someone takes over.
    const ev = state.events.find((e) => e.event_id === ONLINE)!;
    Object.assign(ev, { can_manage: true, host_id: null, host_name: null, online_url: null });
    await page.goto(`/flock/events/${ONLINE}`);
    await expect(page.getByTestId("event-needs-host")).toContainText("This event needs a host. The person who set it up has left. Once you're the host, add a new meeting link.");
    await expect(page.getByTestId("event-link-hidden")).toHaveText("The link will be added soon.");
    await expect(page.getByTestId("event-goers"), "nobody to name").toHaveText(/^\d+ going$/);
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/h1-phone-needs-host.png`, scale: "css", fullPage: true });
    await page.getByTestId("take-host").click();
    expect(state.calls.find((c) => c.fn === "flock_event_take_host")!.args).toEqual({ p_event_id: ONLINE });
    Object.assign(ev, { can_manage: false });
    await page.goto(`/flock/events/${ONLINE}`);
    await expect(page.getByTestId("rsvp")).toBeVisible();
    await expect(page.getByTestId("event-needs-host"), "only a lead or an admin").toHaveCount(0);
    await page.goto(`/flock/events/${VOL}`);
    await expect(page.getByTestId("event-full")).toHaveText("This one's full");
    await expect(page.locator("[data-answer]")).toHaveCount(0);
    await context.close();
  });

  test("suggest an event: online only until 15 members, then Send for review", async ({ browser, baseURL }) => {
    const { context, page, state } = await open(browser, baseURL!, { admin: true });
    await page.goto("/flock/chapter?tab=events");
    await page.getByTestId("suggest-event").click();
    await expect(page).toHaveURL(/\/flock\/events\/new$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Suggest an event");
    await expect(page.locator("[data-mode='in_person']")).toBeDisabled();
    await expect(page.locator("[data-mode='online']")).toHaveAttribute("aria-checked", "true");
    await expect(page.getByTestId("in-person-locked")).toHaveText("In-person meetups open once Great Lakes has 15 members. Online get-togethers are welcome anytime.");
    await expect(page.getByTestId("event-form")).toContainText("Your chapter lead looks it over before it goes up. Usually within a day.");
    await page.getByTestId("event-title").fill("Foraging toy build night");
    const when = new Date(); when.setDate(when.getDate() + 12); when.setHours(19, 0, 0, 0);
    const p = (n: number) => String(n).padStart(2, "0");
    await page.getByTestId("event-when-input").fill(`${when.getFullYear()}-${p(when.getMonth() + 1)}-${p(when.getDate())}T19:00`);
    await page.getByTestId("event-about").fill("We each bring paper, boxes, and a few treats.");
    await page.getByRole("button", { name: "Send for review" }).click();
    expect(state.calls.find((c) => c.fn === "flock_event_suggest")!.args).toMatchObject({
      p_id: null, p_kind: "meetup", p_title: "Foraging toy build night", p_mode: "online", p_i_host: true, p_starts_at: when.toISOString() });
    await expect(page).toHaveURL(/\/flock\/events\/00000000-0000-4000-8000-0000000083ff$/);

    // Once the chapter is big enough, in person opens and the safety note shows on the form.
    state.eventRules = { ...state.eventRules, member_count: 15, in_person_open: true };
    await page.goto("/flock/events/new");
    await page.locator("[data-mode='in_person']").click();
    await expect(page.getByTestId("event-form")).toContainText("Please meet in public places, and leave birds at home unless the host says they're welcome.");
    await expect(page.getByTestId("in-person-locked")).toHaveCount(0);
    await context.close();
  });

  test("the review queue has Events: approve or ask for changes", async ({ browser, baseURL }) => {
    const { context, page, state } = await open(browser, baseURL!, { admin: true });
    const item = { author_id: "u2", author_region: "Great Lakes", photo_count: 0, report_count: 0, reasons: [], notes: [], hidden: false, removed: false, messaged_at: null,
      post_id: null, journey_id: null, event_mode: "online", event_place: null, event_kind: "meetup", created_at: new Date().toISOString() };
    state.queue.push(
      { ...item, item_type: "event", subject_type: "event", subject_id: "00000000-0000-4000-8000-0000000083b1", author_name: "Alex R.", title: "Bird photo night", body: "Share your best shots.", event_starts_at: new Date(Date.now() + 8 * 86_400_000).toISOString() },
      { ...item, item_type: "event", subject_type: "event", subject_id: "00000000-0000-4000-8000-0000000083b2", author_name: "Sam T.", title: "Picnic", body: null, event_mode: "in_person", event_place: "Fort Wayne park", event_starts_at: new Date(Date.now() + 9 * 86_400_000).toISOString() },
    );
    await page.goto("/admin/review");
    await expect(page.getByTestId("queue-chips").getByRole("button")).toHaveText(["All 2", "Do good 0", "Events 2", "Places 0", "Rescues 0", "Reports 0"]);
    const photo = page.locator("[data-subject='00000000-0000-4000-8000-0000000083b1']");
    await expect(photo).toContainText("Event suggestion");
    await expect(photo.getByTestId("queue-event-when")).toContainText("Online");
    await photo.locator("[data-act='approve']").click();
    expect(state.calls.find((c) => c.fn === "flock_review_event")!.args).toMatchObject({ p_event_id: "00000000-0000-4000-8000-0000000083b1", p_decision: "approve" });
    await page.locator("[data-subject='00000000-0000-4000-8000-0000000083b2'] [data-act='changes']").click();
    await page.getByTestId("review-note-input").fill("Which part of the park?");
    await page.getByRole("button", { name: "Send to the author" }).click();
    expect(state.calls.filter((c) => c.fn === "flock_review_event").at(-1)!.args).toMatchObject({ p_decision: "changes", p_note: "Which part of the park?" });
    await expect(page.getByTestId("queue-empty")).toBeVisible();
    await context.close();
  });
});

test.describe("chapter members and leads (admin, phone)", () => {
  const PRIYA = "00000000-0000-4000-8000-00000000f001";
  const ALEX = "00000000-0000-4000-8000-00000000f002";
  const roster = [
    { user_id: PRIYA, display_name: "Priya S.", photo_path: null, is_founder: false, is_lead: true, birds: [{ name: "Mango", species: "Blue and gold macaw" }] },
    { user_id: ALEX, display_name: "Alex R.", photo_path: null, is_founder: false, is_lead: false, birds: [{ name: "Kiwi", species: "Green-cheeked conure" }] },
    { user_id: "00000000-0000-4000-8000-00000000f003", display_name: "Brittany K.", photo_path: null, is_founder: true, is_lead: false,
      birds: [{ name: "Echo", species: "Sun conure" }, { name: "Kya", species: "Hyacinth macaw" }] },
    { user_id: "00000000-0000-4000-8000-00000000f004", display_name: "Jordan L.", photo_path: null, is_founder: false, is_lead: false, birds: [{ name: "Rio", species: "Congo grey" }] },
  ];

  test("the Members tab: search by name or species, species chips, badges, the footer", async ({ browser, baseURL }) => {
    const { context, page, state } = await open(browser, baseURL!, { admin: true });
    state.roster = roster;
    await page.goto("/flock/chapter?tab=members");
    const tabs = page.getByRole("tablist", { name: "Chapter sections" }).getByRole("tab");
    await expect(tabs).toHaveText(["Posts", "Events", "Resources", "Members"]);
    const rows = page.getByTestId("chapter-members").locator("[data-member]");
    await expect(rows).toHaveCount(4);
    await expect(rows.first()).toContainText("Priya S.");
    await expect(rows.first()).toContainText("Mango, Blue and gold macaw");
    await expect(rows.first().getByTestId("lead-badge")).toHaveText("Chapter lead");
    await expect(page.locator(`[data-member='00000000-0000-4000-8000-00000000f003']`)).toContainText("Echo and Kya");
    await expect(page.locator(`[data-member='00000000-0000-4000-8000-00000000f003']`)).toContainText("Founding member");
    await expect(page.getByTestId("members-chips").getByRole("button")).toHaveText(["Everyone", "Conures", "Macaws", "Greys"]);
    await page.getByTestId("members-chips").locator("[data-chip='greys']").click();
    await expect(rows).toHaveCount(1);
    await expect(rows).toContainText("Jordan L.");
    await page.getByTestId("members-chips").locator("[data-chip='everyone']").click();
    await page.getByTestId("members-search").fill("kiwi");
    await expect(rows).toHaveCount(1);
    await expect(rows).toContainText("Alex R.");
    await page.getByTestId("members-search").fill("macaw");
    await expect(rows).toHaveCount(2);
    await expect(page.getByTestId("members-footer")).toHaveText("Only first names and birds show here. Members choose what else to share.");
    await context.close();
  });

  test("the Resources tab: directory cards in three groups, Suggest a place, and the review", async ({ browser, baseURL }) => {
    const { context, page, state } = await open(browser, baseURL!, { admin: true });
    state.places = [
      { place_id: "00000000-0000-4000-8000-0000000086a1", region_slug: "great-lakes", kind: "vet", name: "Lakeshore Bird & Exotic Clinic", area: "Fort Wayne, IN",
        phone: "(260) 555-0100", website: "https://lakeshorebirds.example.com", note: "Sees macaws and greys. Open Saturdays.", position: 1, updated_at: "2026-11-22T15:00:00Z" },
      { place_id: "00000000-0000-4000-8000-0000000086a2", region_slug: "great-lakes", kind: "rescue", name: "Birds and Beaks", area: "Indiana",
        phone: null, website: null, note: "Adoptions, fostering, and great advice.", position: 1, updated_at: "2026-11-02T15:00:00Z" },
    ];
    await page.goto("/flock/chapter?tab=resources");
    await expect(page.getByTestId("places-disclaimer")).toHaveText("Places members in your chapter recommend. These are community picks, not endorsements.");
    await expect(page.locator("[data-place-group] h2")).toHaveText(["Avian vets", "Rescues", "Shops and services"]);
    const vet = page.locator("[data-place='00000000-0000-4000-8000-0000000086a1']");
    await expect(vet).toContainText("Fort Wayne, IN");
    await expect(vet.getByTestId("place-call")).toHaveAttribute("href", "tel:2605550100");
    await expect(vet.getByTestId("place-website")).toHaveAttribute("href", "https://lakeshorebirds.example.com/");
    // A directory, not a post: nothing to react to, comment on or open.
    await expect(vet.getByRole("button")).toHaveCount(0);
    await expect(page.locator("[data-place='00000000-0000-4000-8000-0000000086a2'] [data-testid='place-call']")).toHaveCount(0);
    await expect(page.locator("[data-place-group='shop'] [data-testid='place-group-empty']")).toBeVisible();
    await expect(page.getByTestId("places-manage")).toHaveCount(0);

    await page.getByTestId("suggest-place").click();
    const sheet = page.getByTestId("suggest-place-sheet");
    await sheet.locator("[data-kind='shop']").click();
    await sheet.getByTestId("place-name").fill("Feather & Perch");
    await sheet.getByTestId("place-area").fill("Ann Arbor, MI");
    await sheet.getByTestId("place-note").fill("Great toys and they know their birds.");
    await sheet.getByRole("button", { name: "Send suggestion" }).click();
    await expect(page.getByTestId("place-sent")).toBeVisible();
    expect(state.calls.find((c) => c.fn === "flock_place_suggest")?.args).toMatchObject({ p_kind: "shop", p_name: "Feather & Perch", p_area: "Ann Arbor, MI" });
    // Not shown until it's approved.
    await expect(page.locator("[data-place-group='shop'] [data-place]")).toHaveCount(0);

    // The chapter's managers see it waiting and approve it in the review queue.
    state.placeManage = true;
    await page.goto("/admin/review?filter=places");
    await expect(page.getByTestId("queue-chips").getByRole("button")).toHaveText(["All 1", "Do good 0", "Events 0", "Places 1", "Rescues 0", "Reports 0"]);
    const item = page.locator("[data-queue-item='place']");
    await expect(item.getByTestId("queue-item-label")).toHaveText("Place suggestion · Shop or service · Great Lakes chapter");
    await expect(item).toContainText("Feather & Perch");
    await item.locator("[data-act='approve']").click();
    await expect(page.getByTestId("queue-empty")).toBeVisible();
    expect(state.calls.find((c) => c.fn === "flock_place_review")?.args).toMatchObject({ p_decision: "approve" });

    await page.goto("/flock/chapter?tab=resources");
    await expect(page.locator("[data-place-group='shop'] [data-place]")).toContainText("Feather & Perch");
    await page.getByTestId("places-manage-link").click();
    await expect(page).toHaveURL(/\/flock\/places/);
    const rows = page.getByTestId("manage-places").locator("[data-manage-place]");
    await expect(rows).toHaveCount(3);
    await expect(rows.first().getByTestId("place-updated")).toHaveText(/^Updated Nov 22/);
    await expect(rows.first().locator("[data-act='up']")).toBeDisabled();
    await rows.first().locator("[data-act='edit']").click();
    const form = page.getByTestId("place-form");
    await form.getByTestId("place-website-input").fill("mailto:vet@example.com");
    await expect(form.getByRole("button", { name: "Save changes" })).toBeDisabled();
    await form.getByTestId("place-website-input").fill("lakeshorebirds.example.com");
    await form.getByRole("button", { name: "Save changes" }).click();
    await expect(form).toHaveCount(0);
    expect(state.calls.find((c) => c.fn === "flock_place_save")?.args).toMatchObject({ p_region: "great-lakes", p_kind: "vet", p_website: "lakeshorebirds.example.com" });
    await context.close();
  });

  test("admins make or remove a chapter lead from the member's page", async ({ browser, baseURL }) => {
    const { context, page, state } = await open(browser, baseURL!, { admin: true });
    state.roster = roster;
    state.leadOf = { [PRIYA]: "great-lakes" };
    await page.goto(`/flock/members/${ALEX}`);
    await expect(page.getByTestId("member-lead-badge")).toHaveCount(0);
    await expect(page.getByTestId("lead-toggle")).toHaveText("Make chapter lead of Great Lakes");
    await page.getByTestId("lead-toggle").click();
    await page.getByTestId("confirm-delete").click();
    expect(state.calls.find((c) => c.fn === "admin_set_chapter_lead")!.args).toEqual({ p_user_id: ALEX, p_on: true });
    await page.goto(`/flock/members/${PRIYA}`);
    await expect(page.getByTestId("member-lead-badge")).toHaveText("Chapter lead");
    await expect(page.getByTestId("lead-toggle")).toHaveText("Remove as chapter lead");
    await page.getByTestId("lead-toggle").click();
    await expect(page.getByRole("dialog")).toContainText("They stop reviewing and editing Great Lakes events right away");
    await page.getByTestId("confirm-delete").click();
    expect(state.calls.filter((c) => c.fn === "admin_set_chapter_lead").at(-1)!.args).toEqual({ p_user_id: PRIYA, p_on: false });
    await context.close();
  });
});

test.describe("do good voting (admin, phone)", () => {
  const OPEN = "00000000-0000-4000-8000-0000000095a1";
  const CLOSED = "00000000-0000-4000-8000-0000000095a2";
  const choice = (id: string, name: string, extra: Record<string, unknown> = {}) =>
    ({ choice_id: id, name, blurb: null, photo_path: null, percent: null, share: null, from_votes: null, votes: null, top: false, ...extra });
  const SHARED = "00000000-0000-4000-8000-0000000095a3";
  const votes = () => [
    { vote_id: OPEN, question: "Where should this quarter's donation go?", description: "20% of every membership goes to rescue and conservation partners.",
      audience: "members", state: "open", closes_at: new Date(Date.now() + 9 * 86_400_000).toISOString(), voters: 31, my_choice: null, announcement: null,
      choices: [choice("00000000-0000-4000-8000-0000000096a1", "The Macaw Society", { blurb: "Protects wild macaw nests in Tambopata, Peru.", votes: 16 }),
        choice("00000000-0000-4000-8000-0000000096a2", "Birds and Beaks Rescue", { votes: 10 }), choice("00000000-0000-4000-8000-0000000096a3", "Armonía", { votes: 5 })] },
    { vote_id: SHARED, question: "Where should last quarter's donation go?", description: null, audience: "members", state: "closed", closes_at: new Date(Date.now() - 86_400_000).toISOString(),
      voters: 64, my_choice: null, announcement: "Thank you for voting. The donation goes out this month.",
      choices: [choice("00000000-0000-4000-8000-0000000096c1", "Partner rescue A", { percent: 33, share: 33, from_votes: 23, votes: 21 }),
        choice("00000000-0000-4000-8000-0000000096c2", "Conservation project B", { percent: 48, share: 44, from_votes: 34, votes: 31 }),
        choice("00000000-0000-4000-8000-0000000096c3", "Partner rescue C", { percent: 19, share: 23, from_votes: 13, votes: 12 })] },
    { vote_id: CLOSED, question: "Which expert Q&A first?", description: null, audience: "founders", state: "closed", closes_at: new Date(Date.now() - 2 * 86_400_000).toISOString(),
      voters: 2, my_choice: null, announcement: "Thank you for voting. The vet Q&A comes first.",
      choices: [choice("00000000-0000-4000-8000-0000000096b1", "Avian vet Q&A", { percent: 100, votes: 2, top: true }), choice("00000000-0000-4000-8000-0000000096b2", "Behaviorist Q&A", { percent: 0, votes: 0 })] },
  ];

  test("an open vote on Today and Do good, one final vote, and shared results after it closes", async ({ browser, baseURL }) => {
    const { context, page, state } = await open(browser, baseURL!, { admin: true });
    state.votes = votes();
    // Today: open votes only.
    await page.goto("/flock");
    await expect(page.getByTestId("vote-card")).toHaveCount(1);
    const card = page.locator(`[data-vote='${OPEN}']`);
    await expect(card).toContainText(/^Vote open · closes /);
    await expect(card.getByTestId("vote-count")).toHaveText("31 members have voted");
    await expect(page.getByTestId("manage-votes")).toHaveCount(0);
    // Do good: the open vote first, then the closed ones, pointing to results.
    await page.goto("/flock?space=good");
    await expect(page.getByTestId("vote-card")).toHaveCount(3);
    await expect(page.getByTestId("vote-card").first()).toHaveAttribute("data-vote", OPEN);
    await expect(page.locator(`[data-vote='${SHARED}']`).getByTestId("vote-outcome")).toHaveText("Every partner gets at least 10%. Your votes decided the rest.");
    const closed = page.locator(`[data-vote='${CLOSED}']`);
    await expect(closed.getByTestId("vote-outcome")).toHaveText("Founders chose Avian vet Q&A.");
    await expect(closed.getByTestId("vote-founders")).toHaveText("Founders");
    await expect(page.getByTestId("manage-votes")).toBeVisible();

    // Choosing: the note, nothing picked yet, then one choice and the final line.
    await card.getByTestId("vote-now").click();
    await expect(page).toHaveURL(new RegExp(`/flock/votes/${OPEN}`));
    await expect(page.getByTestId("vote-note")).toHaveText("Every partner gets at least 10%. Your vote decides how the rest is shared. You can vote once.");
    await expect(page.getByRole("button", { name: "Pick one to vote" })).toBeDisabled();
    await expect(page.getByTestId("vote-results-card")).toHaveCount(0);
    await page.getByRole("radio", { name: /Armonía/ }).click();
    await expect(page.getByTestId("vote-final")).toHaveText("Your vote is final once you tap the button.");
    await page.getByRole("button", { name: "Vote for Armonía" }).click();

    // After voting: the thank-you with the partner, and no way to change it.
    await expect(page.getByRole("heading", { name: "Thanks for voting" })).toBeVisible();
    await expect(page.getByTestId("vote-saved")).toContainText("Armonía");
    await expect(page.getByTestId("vote-count")).toHaveText("32 members have voted so far.");
    await expect(page.getByText("Every partner gets at least 10%, and the votes share out the rest.")).toBeVisible();
    await expect(page.getByRole("radio")).toHaveCount(0);
    await expect(page.getByTestId("vote-page").getByText(/change/i)).toHaveCount(0);
    expect(state.calls.find((c) => c.fn === "flock_vote_cast")?.args).toEqual({ p_vote_id: OPEN, p_choice_id: "00000000-0000-4000-8000-0000000096a3" });
    // Admins see the counts while it's open.
    await expect(page.getByTestId("vote-admin-counts")).toContainText("Counts (admins only) · 32 votes");
    await page.getByTestId("vote-back-good").click();
    await expect(page.locator(`[data-vote='${OPEN}']`).getByTestId("vote-now")).toHaveText("See your vote");

    // A closed donation vote: the ring, partners by share, the two-part line and the note.
    await page.goto(`/flock/votes/${SHARED}`);
    await expect(page.getByTestId("vote-page")).toHaveAttribute("data-state", "closed");
    await expect(page.getByRole("heading", { name: "How this quarter's donation is handled" })).toBeVisible();
    await expect(page.getByTestId("vote-ring").getByRole("img")).toHaveAttribute("aria-label", "Donation shares: Conservation project B 44%, Partner rescue A 33%, Partner rescue C 23%");
    await expect(page.getByTestId("vote-share")).toHaveText(["44%", "33%", "23%"]);
    const top = page.locator("[data-result='00000000-0000-4000-8000-0000000096c2']");
    await expect(top).toContainText("48% of the votes");
    await expect(top).toContainText("10% guaranteed + 34% from votes");
    await expect(page.getByTestId("vote-announcement")).toContainText("A note from Brittany");
    await expect(page.getByRole("radio")).toHaveCount(0);

    // A founders-only vote with two voters: results show, with no donation wording.
    await page.goto(`/flock/votes/${CLOSED}`);
    await expect(page.getByTestId("vote-top")).toHaveText("Avian vet Q&A");
    await expect(page.locator("[data-result='00000000-0000-4000-8000-0000000096b2']")).toContainText("0%");
    await expect(page.getByTestId("vote-announcement")).toContainText("Thank you for voting. The vet Q&A comes first.");
    await expect(page.getByTestId("vote-page").getByText(/guaranteed|donation/i)).toHaveCount(0);

    // The admin's closed view: the shares to use.
    await page.goto(`/admin/votes/${SHARED}`);
    await expect(page.getByTestId("vote-admin-shares")).toContainText("Use these shares when you send the donation.");
    await expect(page.getByTestId("vote-admin-counts")).toContainText("Counts (admins only) · 64 votes");

    // The admin list.
    await page.goto("/admin/votes");
    await expect(page.getByTestId("admin-votes-list").locator("[data-vote]")).toHaveCount(3);
    await expect(page.locator(`[data-vote='${OPEN}'] [data-testid='vote-status']`)).toHaveText("Open");
    await context.close();
  });
});

test.describe("badges (admin, phone)", () => {
  const day = "2026-11-20T15:00:00Z";
  const none = (badge: string) => ({ badge, level: 0, earned_at: null, unseen: false, at_launch: false });

  test("history earns one \"Here's what you've already earned\", and Not now puts it away for good", async ({ browser, baseURL }) => {
    const { context, page, state } = await open(browser, baseURL!, { admin: true });
    state.badges = [
      { badge: "first_steps", level: 1, earned_at: day, unseen: true, at_launch: true },
      { badge: "journey_finisher", level: 3, earned_at: day, unseen: true, at_launch: true },
      none("trick_star"), none("good_neighbor"),
      { badge: "voice_of_the_flock", level: 1, earned_at: day, unseen: true, at_launch: true },
      none("challenge_champ"),
    ];
    await page.goto("/flock");
    const dialog = page.getByTestId("badges-launch");
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText("Here's what you've already earned")).toBeVisible();
    await expect(dialog.locator("[data-badge]")).toHaveCount(3);
    await expect(dialog.locator("[data-badge='journey_finisher']")).toContainText("3 journeys");
    await expect(page.getByTestId("badge-earned")).toHaveCount(0);
    await page.getByTestId("badges-launch-later").click();
    await expect(dialog).toHaveCount(0);
    expect(state.calls.filter((c) => c.fn === "flock_badges_seen").at(-1)!.args).toEqual({ p_badges: ["first_steps", "journey_finisher", "voice_of_the_flock"] });
    await page.reload();
    await expect(page.getByRole("heading", { level: 1, name: "Feed" })).toBeVisible();
    await expect(page.getByTestId("badges-launch")).toHaveCount(0);
    await context.close();
  });

  test("a new badge gets its own card on Today, and Got it clears it", async ({ browser, baseURL }) => {
    const { context, page, state } = await open(browser, baseURL!, { admin: true });
    state.badges = [
      { badge: "first_steps", level: 1, earned_at: day, unseen: false, at_launch: true },
      { badge: "journey_finisher", level: 3, earned_at: day, unseen: true, at_launch: false },
      none("trick_star"), none("good_neighbor"), none("voice_of_the_flock"), none("challenge_champ"),
    ];
    await page.goto("/flock");
    const card = page.getByTestId("badge-earned");
    await expect(card).toHaveCount(1);
    await expect(card).toContainText("Badge earned");
    await expect(card).toContainText("Journey finisher · 3 journeys");
    await expect(card).toContainText("You've finished 3 journeys.");
    await expect(page.getByTestId("badges-launch")).toHaveCount(0);
    await card.getByTestId("badge-earned-done").click();
    await expect(page.getByTestId("badge-earned")).toHaveCount(0);
    expect(state.calls.filter((c) => c.fn === "flock_badges_seen").at(-1)!.args).toEqual({ p_badges: ["journey_finisher"] });
    await context.close();
  });

  test("the Badges screen: reached from Flock settings, earned in color, the rest gray with how to earn them", async ({ browser, baseURL }) => {
    const { context, page, state } = await open(browser, baseURL!, { admin: true });
    state.badges = [
      { badge: "first_steps", level: 1, earned_at: day, unseen: false, at_launch: true },
      { badge: "journey_finisher", level: 3, earned_at: day, unseen: true, at_launch: false },
      none("trick_star"), none("good_neighbor"), none("voice_of_the_flock"), none("challenge_champ"),
    ];
    await page.goto("/flock/you");
    await expect(page.getByTestId("you-badges")).toContainText("2 of 6 earned");
    await page.getByTestId("you-badges").getByText("Badges", { exact: true }).click();
    await expect(page).toHaveURL(/\/flock\/you\/badges$/);
    await expect(page.getByText("2 of 6 earned")).toBeVisible();
    const grid = page.getByTestId("badges-grid");
    await expect(grid.locator("[data-badge]")).toHaveCount(6);
    await expect(grid.locator("[data-earned='true']")).toHaveCount(2);
    await expect(grid.locator("[data-badge]")).toHaveText([/First steps/, /Journey finisher/, /Trick star/, /Good neighbor/, /Voice of the Flock/, /Challenge champ/]);
    // Brittany's art: color when earned (at the level reached), gray when not,
    // named for screen readers, and every file really loads.
    await expect(grid.locator("[data-badge='journey_finisher'] img")).toHaveAttribute("src", "/badges/flock/earned/journey-finisher-3-192.png");
    await expect(grid.locator("[data-badge='trick_star'] img")).toHaveAttribute("src", "/badges/flock/unearned/trick-star-192.png");
    await expect(grid.getByRole("img", { name: "Voice of the Flock" })).toBeVisible();
    await expect.poll(() => grid.locator("img").evaluateAll((imgs) => imgs.filter((i) => (i as HTMLImageElement).naturalWidth === 192).length)).toBe(6);
    // The first one not earned yet is picked to start, with how to earn it.
    await expect(page.getByTestId("badge-how")).toHaveText("Trick star: finish any tricks journey.");
    await grid.locator("[data-badge='good_neighbor']").click();
    await expect(page.getByTestId("badge-how")).toContainText("have a Do good post approved");
    await grid.locator("[data-badge='journey_finisher']").click();
    await expect(page.getByTestId("badge-earned-on")).toContainText("3 journeys reached November 20, 2026.");
    await expect(page.getByTestId("badge-earned-on")).toContainText("Next level at 10 journeys.");
    // Opening the screen counts as seeing the new one.
    await expect.poll(() => state.calls.some((c) => c.fn === "flock_badges_seen" && c.args.p_badges === null)).toBe(true);
    await context.close();
  });

  test("a member's profile shows the badges the database returns for it, beside the founder badge", async ({ browser, baseURL }) => {
    const { context, page, state } = await open(browser, baseURL!, { admin: true });
    const ADA = "00000000-0000-4000-8000-00000000f001";
    const CY = "00000000-0000-4000-8000-00000000f002";
    state.roster = [
      { user_id: ADA, display_name: "Ada L.", photo_path: null, is_founder: true, is_lead: false, birds: [] },
      { user_id: CY, display_name: "Cy T.", photo_path: null, is_founder: false, is_lead: false, birds: [] },
    ];
    state.memberBadges = { [ADA]: [{ badge: "first_steps", level: 1 }, { badge: "journey_finisher", level: 10 }] };
    await page.goto(`/flock/members/${ADA}`);
    const pills = page.getByTestId("member-badges").locator("li");
    await expect(pills).toHaveText(["First steps", "Journey finisher · 10 journeys"]);
    await expect(pills.nth(1).getByRole("img", { name: "Journey finisher" })).toHaveAttribute("src", "/badges/flock/earned/journey-finisher-10-64.png");
    await expect(page.getByTestId("member-founder-link")).toBeVisible();
    expect(state.calls.filter((c) => c.fn === "flock_member_badges").at(-1)!.args).toEqual({ p_user_id: ADA });
    // None (hidden, blocked or not earned): no badge row at all.
    await page.goto(`/flock/members/${CY}`);
    await expect(page.getByText("Cy T.").first()).toBeVisible();
    await expect(page.getByTestId("member-badges")).toHaveCount(0);
    await context.close();
  });

  test("Edit profile: \"Show my badges on my profile\" is on until turned off, and saves at once", async ({ browser, baseURL }) => {
    const { context, page, state } = await open(browser, baseURL!, { admin: true });
    await page.goto("/flock/you/edit");
    const toggle = page.getByTestId("badges-toggle");
    await expect(toggle).toHaveAttribute("aria-checked", "true");
    await expect(toggle).toContainText("Show my badges on my profile.");
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-checked", "false");
    expect(state.calls.filter((c) => c.fn === "flock_set_badges_shown").at(-1)!.args).toEqual({ p_shown: false });
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-checked", "true");
    expect(state.calls.filter((c) => c.fn === "flock_set_badges_shown").at(-1)!.args).toEqual({ p_shown: true });
    await context.close();
  });
});

test.describe("the founding members page (admin, phone)", () => {
  test("the page: a thank-you line, opted-in founders in spot order with photo, name, chapter and spot; reached from Flock settings", async ({ browser, baseURL }) => {
    const { context, page, state } = await open(browser, baseURL!, { admin: true });
    state.founders = [
      { display_name: "Ada L.", photo_path: null, chapter_name: "Great Lakes", spot_number: 1 },
      { display_name: "Cleo M.", photo_path: null, chapter_name: "Texas", spot_number: 3 },
    ];
    await page.goto("/flock/you");
    await page.getByText("Founding members", { exact: true }).click();
    await expect(page).toHaveURL(/\/flock\/founders$/);
    await expect(page.getByText("Thank you to the first 50, who helped start the Flock.")).toBeVisible();
    const rows = page.getByTestId("founders-list").locator("li");
    await expect(rows).toHaveCount(2);
    await expect(rows.nth(0)).toContainText("Ada L.");
    await expect(rows.nth(0)).toContainText("Great Lakes");
    await expect(rows.nth(0)).toContainText("#1");
    await expect(rows.nth(1)).toContainText("Cleo M.");
    await expect(rows.nth(1)).toContainText("#3");
    expect(state.calls.some((c) => c.fn === "flock_founders")).toBe(true);
    await context.close();
  });

  test("the empty state: a gentle line when nobody has chosen to appear yet", async ({ browser, baseURL }) => {
    const { context, page } = await open(browser, baseURL!, { admin: true });
    await page.goto("/flock/founders");
    await expect(page.getByText("No one here yet")).toBeVisible();
    await expect(page.getByText("Founding members can choose to appear here.", { exact: false })).toBeVisible();
    await context.close();
  });

  test("links: the founding perk line and a profile's founder badge open the page", async ({ browser, baseURL }) => {
    const { context, page, state } = await open(browser, baseURL!, { admin: true });
    await page.goto("/flock/you/membership");
    await page.getByTestId("membership-founders-link").click();
    await expect(page).toHaveURL(/\/flock\/founders$/);
    const ADA = "00000000-0000-4000-8000-00000000f001";
    state.roster = [{ user_id: ADA, display_name: "Ada L.", photo_path: null, is_founder: true, is_lead: false, birds: [] }];
    await page.goto(`/flock/members/${ADA}`);
    await page.getByTestId("member-founder-link").click();
    await expect(page).toHaveURL(/\/flock\/founders$/);
    await context.close();
  });

  test("a founder's toggle on Edit profile: unchecked until chosen, saved at once, and can be turned off", async ({ browser, baseURL }) => {
    const { context, page, state } = await open(browser, baseURL!, { admin: true });
    await page.goto("/flock/you/edit");
    const toggle = page.getByTestId("founders-toggle");
    await expect(toggle).toHaveAttribute("aria-checked", "false");
    await expect(toggle).toContainText("Show me on the founding members page.");
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-checked", "true");
    expect(state.calls.filter((c) => c.fn === "founding_set_show").at(-1)!.args).toEqual({ p_show: true });
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-checked", "false");
    expect(state.calls.filter((c) => c.fn === "founding_set_show").at(-1)!.args).toEqual({ p_show: false });
    await context.close();
  });

  test("no toggle for someone without a founding spot", async ({ browser, baseURL }) => {
    const { context, page, state } = await open(browser, baseURL!, { admin: true });
    state.foundersShow = null;
    await page.route(`${MOCK}/rest/v1/rpc/flock_my_setup`, (route) => route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" },
      body: JSON.stringify([{ suggested_region: "great-lakes", founding_spot: null, setup_completed_at: new Date().toISOString() }]) }));
    await page.goto("/flock/you/edit");
    await expect(page.getByTestId("edit-name")).toBeVisible();
    await expect(page.getByTestId("founders-toggle")).toHaveCount(0);
    await context.close();
  });

  test("the claim page: \"Show me on the founding members page\" is unchecked by default and goes with the claim", async ({ browser, baseURL }) => {
    const { context, page, state } = await open(browser, baseURL!, { admin: true });
    state.foundersShow = null;  // no claim yet
    const posts: string[] = [];
    await page.route("**/_serverFn/**", (route) => {
      if (route.request().method() !== "POST") return route.fallback();
      posts.push(route.request().postData() ?? "");
      return route.fulfill({ status: 500, body: "stopped by the test" });
    });
    await page.goto("/founding?claim=1");
    const box = page.getByTestId("founding-show-on-page");
    await expect(box).toBeVisible();
    await expect(box).not.toBeChecked();
    // Signed in already, so nothing about creating an account.
    await expect(page.getByText("You'll create a free Kya & Co. account")).toHaveCount(0);
    await page.locator("#founding-region").selectOption("great-lakes");
    await page.getByRole("button", { name: "Confirm my founding spot" }).click();
    await expect.poll(() => posts.length).toBe(1);
    await box.check();
    await page.getByRole("button", { name: "Confirm my founding spot" }).click();
    await expect.poll(() => posts.length).toBe(2);
    expect(posts[0]).toContain("showOnFoundersPage");
    expect(posts[1]).toContain("showOnFoundersPage");
    expect(posts[0]).not.toEqual(posts[1]);
    await context.close();
  });
});

test.describe("welcome, setup, profiles and chapters (admin, phone)", () => {
  test("a bird photo we couldn't clean: its owner is told on the Feed and Edit profile, and can close it on the Feed", async ({ browser, baseURL }) => {
    const { context, page } = await open(browser, baseURL!, { admin: true });
    await context.route("**/_serverFn/**", async (route) => {
      if (!route.request().url().includes(builtFnId("getMyPhotoProblems"))) return route.continue();
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ result: [{ id: "b1", name: "Echo" }] }) });
    });
    await page.goto("/flock");
    const card = page.getByTestId("bird-photo-notice");
    await expect(card).toContainText("Members can't see Echo's photo");
    await expect(card).toContainText("Your photo is safe and still in the care app.");
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/p1-phone-photo-notice-feed.png`, scale: "css" });
    await card.getByRole("button", { name: "Close" }).click();
    await expect(card).toHaveCount(0);
    await page.goto("/flock/you/edit");
    await expect(card, "stays until it's fixed").toContainText("Members can't see Echo's photo");
    await expect(card.getByRole("button")).toHaveCount(0);
    await expect(card.getByRole("link", { name: "Change the photo" })).toHaveAttribute("href", "/birds/b1");
    if (process.env.SHOTS) { await card.scrollIntoViewIfNeeded(); await page.screenshot({ path: `${process.env.SHOTS}/p2-phone-photo-notice-edit.png`, scale: "css" }); }
    await context.close();
  });

  test("bird chips: signed photos show, a bird without one shows its initial, a failed resize falls back; selected and unselected styles", async ({ browser, baseURL }) => {
    for (const path of ["/flock/welcome", "/flock/you/edit"]) {
      const { context, page } = await open(browser, baseURL!, { admin: true, setupDone: path !== "/flock/welcome", storagePhotos: true });
      await page.goto(path);
      const chip = (name: string) => page.locator("[data-bird-chip]", { hasText: name });
      await expect(page.locator("[data-bird-chip]")).toHaveCount(4);
      // Echo and Buzz: the resized photo, loaded and visible.
      for (const name of ["Echo", "Buzz"]) {
        await expect(chip(name).getByTestId("bird-thumb")).toHaveAttribute("data-photo", "loaded");
        const img = chip(name).locator("img");
        await expect(img).toHaveAttribute("src", /\/render\/image\/sign\/bird-photos\//);
        expect(await img.evaluate((e: HTMLImageElement) => e.naturalWidth)).toBeGreaterThan(0);
      }
      // Willow: the resized copy fails, so the original shows.
      await expect(chip("Willow").getByTestId("bird-thumb")).toHaveAttribute("data-photo", "loaded");
      await expect(chip("Willow").locator("img")).toHaveAttribute("src", /\/object\/sign\/bird-photos\//);
      // Max: no photo, so his initial on forest, never an empty circle.
      await expect(chip("Max").getByTestId("bird-thumb")).toHaveAttribute("data-photo", "initial");
      await expect(chip("Max").getByTestId("bird-thumb")).toHaveText("M");
      expect(await chip("Max").getByTestId("bird-thumb").evaluate((e) => getComputedStyle(e).backgroundColor)).toBe("rgb(26, 61, 46)");

      // Selected (the default): pale lime, 2px forest border, bold, a check.
      const style = (name: string) => chip(name).evaluate((e) => {
        const c = getComputedStyle(e);
        return { bg: c.backgroundColor, border: `${c.borderTopWidth} ${c.borderTopColor}`, weight: c.fontWeight, color: c.color, check: !!e.querySelector("svg"), h: e.getBoundingClientRect().height };
      });
      const on = await style("Echo");
      expect(on).toMatchObject({ bg: "rgb(205, 234, 176)", border: "2px rgb(26, 61, 46)", weight: "700", color: "rgb(26, 61, 46)", check: true });
      await chip("Echo").click();
      await expect(chip("Echo")).toHaveAttribute("aria-pressed", "false");
      // Not selected: white, 1px light border, regular, no check, same height.
      const off = await style("Echo");
      expect(off).toMatchObject({ bg: "rgb(255, 255, 255)", border: "1px rgb(201, 211, 200)", weight: "400", color: "rgb(26, 61, 46)", check: false });
      expect(off.h).toBe(on.h);
      await context.close();
    }
  });


  test("welcome shows once: first visit goes to welcome, setup saves, then never again", async ({ browser, baseURL }) => {
    const { context, page, state } = await open(browser, baseURL!, { admin: true, setupDone: false });
    await page.goto("/flock");
    await expect(page).toHaveURL(/\/flock\/welcome$/);
    const welcome = page.getByTestId("flock-welcome");
    await expect(welcome.getByText("Founding member · 7 of 50")).toBeVisible();
    await expect(welcome.getByRole("heading", { level: 1 })).toHaveText("Welcome to the Flock, Brittany");
    await expect(welcome.getByText("This is a place to learn alongside other bird people, share how your birds are doing, and do some good together.")).toBeVisible();
    await expect(page.locator("[data-flock-tab]")).toHaveCount(0);
    // An admin never sees the join step, so the chapter is here for them.
    await expect(page.getByTestId("setup-region")).toHaveText("Great Lakes · IL · IN · MI · OH");
    await expect(page.getByText("Members see your region, never your address.")).toBeVisible();
    await expect(page.getByText("Only their name, species, and photo. Care records stay private.")).toBeVisible();
    const chips = page.locator("[data-bird-chip]");
    expect(await chips.count()).toBeGreaterThan(0);
    for (const c of await chips.all()) await expect(c).toHaveAttribute("aria-pressed", "true");
    const first = chips.first();
    const firstId = await first.getAttribute("data-bird-chip");
    await first.click();
    await expect(first).toHaveAttribute("aria-pressed", "false");

    await page.getByRole("button", { name: "Go to the community" }).click();
    await expect(page).toHaveURL(/\/flock$/);
    await expect(page.getByRole("heading", { level: 1, name: "Feed" })).toBeVisible();
    const saved = state.saves.at(-1)!;
    expect(saved.region_slug).toBe("great-lakes");
    expect(saved.display_name).toBe("Brittany");
    expect(typeof saved.setup_completed_at).toBe("string");
    expect(state.shownSaves.find((r) => r.bird_id === firstId)?.shown).toBe(false);
    expect(state.shownSaves.filter((r) => r.bird_id !== firstId).every((r) => r.shown)).toBe(true);

    // Never again.
    await page.goto("/flock");
    await expect(page.getByRole("heading", { level: 1, name: "Feed" })).toBeVisible();
    await page.waitForTimeout(500);
    await expect(page).toHaveURL(/\/flock$/);
    await page.goto("/flock/library");
    await expect(page).toHaveURL(/\/flock\/library$/);
    await context.close();
  });

  test("changing region moves you to that chapter at once", async ({ browser, baseURL }) => {
    const { context, page } = await open(browser, baseURL!, { admin: true });
    await page.goto("/flock/chapter");
    await expect(page.getByTestId("chapter-line")).toHaveText("Great Lakes · IL · IN · MI · OH");
    await expect(page.getByTestId("chapter-count")).toContainText("2 members");
    await page.getByRole("link", { name: "See members" }).click();
    await expect(page).toHaveURL(/\/flock\/chapter\?tab=members$/);
    await expect(page.getByTestId("chapter-members").getByText("Ada L.")).toBeVisible();
    // The old members screen's address lands on the tab.
    await page.goto("/flock/members");
    await expect(page).toHaveURL(/\/flock\/chapter\?tab=members$/);

    await page.goto("/flock/you");
    await page.getByRole("link", { name: "Edit profile" }).click();
    await expect(page).toHaveURL(/\/flock\/you\/edit$/);
    await page.getByRole("button", { name: "Change" }).click();
    await page.getByTestId("region-list").locator("[data-region='texas']").click();
    await expect(page.getByTestId("edit-region")).toHaveText("Texas · TX");
    await page.getByRole("button", { name: "Save profile" }).click();
    await expect(page).toHaveURL(/\/flock\/you$/);
    await expect(page.getByTestId("you-line")).toHaveText("Texas · Founding member");

    await page.goto("/flock/chapter");
    await expect(page.getByTestId("chapter-line")).toHaveText("Texas · TX");
    await expect(page.getByTestId("chapter-count")).toContainText("3 members · meetups unlock at 15");
    await context.close();
  });

  test("Other region: no chapter yet, and a way to pick one", async ({ browser, baseURL }) => {
    const { context, page } = await open(browser, baseURL!, { admin: true, region: "other" });
    await page.goto("/flock/chapter");
    await expect(page.getByTestId("chapter-line")).toHaveText("No chapter yet");
    await page.getByRole("button", { name: "Choose your region" }).click();
    await expect(page.getByTestId("region-list").locator("[data-region='other']")).toHaveCount(0);
    await page.getByTestId("region-list").locator("[data-region='california']").click();
    await expect(page.getByTestId("chapter-line")).toHaveText("California · CA");
    await context.close();
  });

  test("You and Privacy: what members see, and what they never see", async ({ browser, baseURL }) => {
    const { context, page } = await open(browser, baseURL!, { admin: true });
    // The header's avatar is gone (CR1); the side menu's Settings reaches You in CR2.
    await page.goto("/flock/you");
    await expect(page).toHaveURL(/\/flock\/you$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Brittany K.");
    await expect(page.getByText("Community is separate from care reminders")).toBeVisible();
    await expect(page.getByText("Founding · starts with a free trial, then $15 a month for as long as you stay a member")).toBeVisible();
    await page.getByRole("button", { name: /Privacy/ }).click();
    await expect(page).toHaveURL(/\/flock\/you\/privacy$/);
    const see = page.getByTestId("privacy-see");
    const never = page.getByTestId("privacy-never");
    for (const x of ["Your display name", "Your region (your chapter)", "Your bio", "Your profile photo", "The birds you choose to show: their name, species, and photo"]) {
      await expect(see.getByText(x, { exact: true })).toBeVisible();
    }
    for (const x of ["Your email", "Your address", "Your birds' care records and care plans", "Your sits and sitters", "Health checks and health notes", "Weights"]) {
      await expect(never.getByText(x, { exact: true })).toBeVisible();
    }
    await page.getByRole("link", { name: "Choose which birds members meet" }).click();
    await expect(page).toHaveURL(/\/flock\/you\/edit#birds$/);
    await context.close();
  });
});


/** The id the build gave a server function, for one that takes no input to tell it apart by. */
function builtFnId(name: string): string {
  const dir = ".vercel/output/functions/__server.func/_ssr";
  for (const f of readdirSync(dir)) {
    const id = f.endsWith(".mjs") && new RegExp(`id: "(\\w+)",\\s*name: "${name}"`).exec(readFileSync(`${dir}/${f}`, "utf8"))?.[1];
    if (id) return id;
  }
  throw new Error(`${name} isn't in the build`);
}

/** Answer the app's own server functions for clips and photos (they run on the
 *  test server, which can't reach Cloudflare or Storage): plain JSON
 *  `{ result }`, which the server-function client unwraps as is. */
async function mockMediaFns(context: BrowserContext, answer: {
  clips?: () => unknown[]; photos?: () => Record<string, unknown>;
}) {
  await context.route("**/_serverFn/**", async (route) => {
    const body = route.request().postData() ?? "";
    const reply = (v: unknown) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ result: v }) });
    if (answer.clips && body.includes("journeyId")) return reply(answer.clips());
    if (answer.photos && body.includes("postIds")) return reply(answer.photos());
    return route.continue();
  });
}

/** A data: URL image of a given size (an SVG), for photo frames. */
const svgPhoto = (w: number, h: number) => `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="#5a8c7a"/><circle cx="${w / 2}" cy="${h * 0.15}" r="${w / 6}" fill="#f2c94c"/></svg>`)}`;

test.describe("photos and clips at their own shape, never the player's error (admin, phone)", () => {
  test("a tall photo: 4:5 with its top kept; a wide one at its own shape; tap opens full screen, swipe between photos", async ({ browser, baseURL }) => {
    const { context, page, state } = await open(browser, baseURL!, { admin: true });
    const TALL = "00000000-0000-4000-8000-00000000a0a1";
    const MANY = "00000000-0000-4000-8000-00000000a0a2";
    state.posts.push({ post_id: TALL, author_id: "00000000-0000-4000-8000-00000000f002", author_name: "Alex R.", space: "learn", body: "Echo on the perch", photo_count: 1, status: "live", created_at: new Date(Date.now() - 60_000).toISOString() });
    state.posts.push({ post_id: MANY, author_id: "00000000-0000-4000-8000-00000000f002", author_name: "Alex R.", space: "learn", body: "Two views", photo_count: 2, status: "live", created_at: new Date(Date.now() - 120_000).toISOString() });
    await mockMediaFns(context, { photos: () => ({
      [`post:${TALL}`]: [{ url: svgPhoto(900, 1600), original: svgPhoto(900, 1600), width: 900, height: 1600 }],
      [`post:${MANY}`]: [
        { url: svgPhoto(1200, 900), original: svgPhoto(1200, 900), width: 1200, height: 900 },
        { url: svgPhoto(900, 1200), original: svgPhoto(900, 1200), width: 900, height: 1200 },
      ],
    }) });
    // The Feed's compact cards show the first photo as a square with "+N" (CR5).
    await page.goto("/flock?space=learn");
    await expect(page.locator(`[data-post="${MANY}"]`).getByTestId("post-thumb").locator("img")).toHaveAttribute("src", /^data:image\/svg/);
    await expect(page.locator(`[data-post="${MANY}"]`).getByTestId("post-thumb-more")).toHaveText("+1");
    await expect(page.locator(`[data-post="${TALL}"]`).getByTestId("post-thumb-more")).toHaveCount(0);
    await expect(page.getByTestId("post-photo")).toHaveCount(0);
    // At their own shape on the post's page.
    await page.goto(`/flock/post/${TALL}`);
    const tall = page.locator(`[data-post="${TALL}"]`).getByTestId("post-photo");
    await expect(tall).toHaveAttribute("data-ratio", "0.800");
    await expect(tall).toHaveAttribute("data-cropped", "true");
    await expect(tall.locator("img")).toHaveCSS("object-position", "50% 20%");
    const box = await tall.boundingBox();
    expect(box && Math.abs(box.width / box.height - 0.8) < 0.02).toBeTruthy();
    await page.goto(`/flock/post/${MANY}`);
    const many = page.locator(`[data-post="${MANY}"]`);
    await expect(many.getByTestId("post-photo").first()).toHaveAttribute("data-ratio", "1.333");
    await expect(many.getByTestId("photo-count")).toHaveText("1 of 2");
    // Full screen, then swipe to the second.
    await many.getByTestId("post-photo").first().getByRole("button").click();
    const viewer = page.getByTestId("photo-viewer");
    await expect(viewer).toBeVisible();
    await expect(viewer.getByTestId("photo-viewer-image")).toHaveCount(2);
    await expect(viewer.getByTestId("photo-viewer-count")).toHaveText("1 of 2");
    await viewer.locator("div.snap-x").evaluate((el) => el.scrollTo({ left: el.clientWidth }));
    await expect(viewer.getByTestId("photo-viewer-count")).toHaveText("2 of 2");
    await page.keyboard.press("Escape");
    await expect(viewer).toHaveCount(0);
    await context.close();
  });

  test("a new clip: Getting the clip ready…, asked again until it's ready; one that can't play says so with Try again and records a save error", async ({ browser, baseURL }) => {
    const id = "00000000-0000-4000-8000-0000000074a1";
    let status = "processing";
    let asks = 0;
    const { context, page } = await open(browser, baseURL!, { admin: true, journeys: { seed: [{ id, birdName: "Buzz", slug: "step-up", done: 1, clips: 2 }] } });
    const saveErrors: any[] = [];
    await context.route(`${MOCK}/rest/v1/save_errors**`, async (route) => { saveErrors.push(route.request().postDataJSON()); await route.fulfill({ status: 201, body: "" }); });
    await mockMediaFns(context, { clips: () => {
      asks++;
      return ["00000000-0000-4000-8000-000000009000", "00000000-0000-4000-8000-000000009001"].map((updateId) => ({ updateId, status }));
    } });
    await page.goto(`/flock/journeys/${id}`);
    await expect(page.getByTestId("clip-grid").getByTestId("clip-tile-state").first()).toHaveAttribute("data-phase", "processing");
    await page.getByTestId("clip-grid").locator("[data-tile]").first().click();
    const state = page.getByTestId("clip-state");
    await expect(state).toHaveAttribute("data-phase", "processing");
    await expect(state).toHaveText(/Getting the clip ready…/);
    await expect.poll(() => asks, { timeout: 15_000 }).toBeGreaterThan(2);
    // Cloudflare says it can't be played: our message, never the player's.
    status = "failed";
    await expect(state).toHaveAttribute("data-phase", "failed", { timeout: 15_000 });
    await expect(state).toContainText("We couldn't play this clip. Try again in a moment.");
    await expect(page.getByTestId("clip-iframe")).toHaveCount(0);
    await expect.poll(() => saveErrors.length).toBeGreaterThan(0);
    expect(saveErrors[0]).toMatchObject({ category: "server", target: "journey_clip" });
    expect(JSON.stringify(saveErrors[0])).not.toContain("Buzz");
    const before = asks;
    await state.getByTestId("clip-retry").click();
    await expect.poll(() => asks).toBeGreaterThan(before);
    await context.close();
  });

  test("a ready clip plays through its signed links on the story viewer and Day one vs. now", async ({ browser, baseURL }) => {
    const id = "00000000-0000-4000-8000-0000000074a1";
    const { context, page } = await open(browser, baseURL!, { admin: true, journeys: { seed: [{ id, birdName: "Buzz", slug: "step-up", done: 1, clips: 2 }] } });
    const signed = (n: number) => ({ player: `https://iframe.videodelivery.net/signed-token-${n}`, thumbnail: svgPhoto(270, 480), hls: `https://videodelivery.net/signed-token-${n}/manifest/video.m3u8` });
    await mockMediaFns(context, { clips: () => [0, 1].map((n) => ({ updateId: `00000000-0000-4000-8000-00000000900${n}`, status: "ready", ...signed(n) })) });
    // The player asks for the signed link (HLS in WebKit, the Stream player elsewhere).
    // These test links can't really play, so afterwards our own message shows, never the player's.
    const asked = page.waitForRequest(/signed-token-1/);
    await page.goto(`/flock/journeys/${id}/story?u=00000000-0000-4000-8000-000000009001`);
    await asked;
    await expect(page.locator("iframe[src*='videodelivery'], video[src*='videodelivery']").or(page.getByTestId("clip-state"))).toHaveCount(1);
    const both = Promise.all([page.waitForRequest(/signed-token-0/), page.waitForRequest(/signed-token-1/)]);
    await page.goto(`/flock/journeys/${id}/compare`);
    await both;
    await context.close();
  });

  test("on Android, which says it can play HLS and then can't, clips use Cloudflare's player and never a <video>", async ({ browser, baseURL }) => {
    const id = "00000000-0000-4000-8000-0000000074a1";
    const { context, page } = await open(browser, baseURL!, { admin: true, journeys: { seed: [{ id, birdName: "Buzz", slug: "step-up", done: 1, clips: 2 }] } });
    await context.addInitScript(() => {
      Object.defineProperty(navigator, "userAgent", { get: () => "Mozilla/5.0 (Linux; Android 15; Pixel 7; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/124.0.0.0 Mobile Safari/537.36" });
      HTMLMediaElement.prototype.canPlayType = () => "maybe";
    });
    const signed = (n: number) => ({ player: `https://iframe.videodelivery.net/signed-token-${n}`, thumbnail: svgPhoto(270, 480), hls: `https://videodelivery.net/signed-token-${n}/manifest/video.m3u8` });
    await mockMediaFns(context, { clips: () => [0, 1].map((n) => ({ updateId: `00000000-0000-4000-8000-00000000900${n}`, status: "ready", ...signed(n) })) });
    await context.route("https://iframe.videodelivery.net/**", (route) => route.fulfill({ contentType: "text/html", body: "<!doctype html><title>player</title>" }));
    await page.goto(`/flock/journeys/${id}/story?u=00000000-0000-4000-8000-000000009001`);
    await expect(page.getByTestId("clip-iframe")).toHaveAttribute("src", /signed-token-1/);
    await expect(page.locator("video")).toHaveCount(0);
    await page.goto(`/flock/journeys/${id}/compare`);
    await expect(page.getByTestId("compare-a").locator("iframe")).toHaveAttribute("src", /signed-token-0/);
    await expect(page.getByTestId("compare-b").locator("iframe")).toHaveAttribute("src", /signed-token-1/);
    await expect(page.locator("video")).toHaveCount(0);
    await expect(page.getByTestId("slow")).toHaveCount(0);
    await page.getByTestId("play-both").click();
    await expect(page.getByTestId("compare-a").locator("iframe")).toHaveAttribute("src", /autoplay=true/);
    await context.close();
  });
});

// ---- Share cards (backlog 1.7) --------------------------------------------------------------

test.describe("share cards (admin, phone)", () => {
  const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
  const size = (page: Page) => page.getByTestId("card-preview").evaluate((img: HTMLImageElement) => `${img.naturalWidth}x${img.naturalHeight}`);

  test("a big moment: post and story sizes, the bird's name on by default, Share downloads the PNG on the web", async ({ browser, baseURL }) => {
    const id = "00000000-0000-4000-8000-0000000074a1";
    const { context, page } = await open(browser, baseURL!, { admin: true, journeys: { seed: [{ id, birdName: "Echo", slug: "step-up", done: 0, clips: 2 }] } });
    // The newest seeded update is the big moment.
    await page.goto(`/flock/journeys/${id}/card?kind=moment&u=00000000-0000-4000-8000-000000009001`);
    const card = page.getByTestId("share-card");
    await expect(card).toHaveAttribute("data-kind", "moment");
    await expect(card).toHaveAttribute("data-size", "post");
    await expect(page.locator("[data-flock-tab]")).toHaveCount(0);
    await expect(page.getByTestId("card-preview")).toHaveAttribute("src", /^blob:/);
    await expect.poll(() => size(page)).toBe("1080x1350");
    await expect(page.getByTestId("card-preview")).toHaveAttribute("alt", "A big moment for Echo!");
    await page.getByTestId("card-size-story").click();
    await expect.poll(() => size(page)).toBe("1080x1920");
    await expect(page.getByRole("switch", { name: "Show Echo's name" })).toHaveAttribute("aria-checked", "true");
    await expect(page.getByText("On the web, this downloads the image so you can post it.")).toBeVisible();
    // Without a share sheet for files, Save is "Save image" and downloads the PNG.
    await expect(page.getByTestId("card-save")).toHaveText("Save image");
    let download = page.waitForEvent("download");
    await page.getByTestId("card-save").click();
    expect((await download).suggestedFilename()).toBe("echo-step-up-story.png");
    await expect(page.getByText("The card is in your downloads, ready to post.")).toBeVisible();
    download = page.waitForEvent("download");
    await page.getByTestId("card-share").click();
    expect((await download).suggestedFilename()).toBe("echo-step-up-story.png");
    // The bird's name off: the card and the file name leave it out.
    await page.getByRole("switch", { name: "Show Echo's name" }).click();
    await expect(page.getByTestId("card-preview")).toHaveAttribute("alt", "A big moment!");
    download = page.waitForEvent("download");
    await page.getByTestId("card-share").click();
    expect((await download).suggestedFilename()).toBe("step-up-story.png");
    // An update that isn't a big moment has no card.
    await page.goto(`/flock/journeys/${id}/card?kind=moment&u=00000000-0000-4000-8000-000000009000`);
    await expect(page.getByTestId("card-unavailable")).toBeVisible();
    await context.close();
  });

  test("on an iPhone, Save to Photos and Share hand the share sheet the PNG alone, so Save Image shows", async ({ browser, baseURL }) => {
    const id = "00000000-0000-4000-8000-0000000074a4";
    const { context, page } = await open(browser, baseURL!, { admin: true, journeys: { seed: [{ id, birdName: "Echo", slug: "step-up", done: 0, clips: 2 }] } });
    await context.addInitScript(() => {
      const w = window as unknown as { __shared: unknown[] };
      w.__shared = [];
      Object.defineProperty(navigator, "userAgent", { get: () => "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1" });
      Object.defineProperty(navigator, "canShare", { value: (d: ShareData) => !!d.files?.length });
      Object.defineProperty(navigator, "share", {
        value: async (d: ShareData) => {
          w.__shared.push({ keys: Object.keys(d).sort(), files: (d.files ?? []).map((f) => ({ name: f.name, type: f.type, size: f.size })) });
        },
      });
    });
    await page.goto(`/flock/journeys/${id}/card?kind=moment&u=00000000-0000-4000-8000-000000009001`);
    await expect(page.getByTestId("card-preview")).toHaveAttribute("src", /^blob:/);
    await expect(page.getByTestId("card-save")).toHaveText("Save to Photos");
    await expect(page.getByTestId("card-hint")).toHaveText("Tap Save Image in the menu that opens to add the card to your Photos.");
    await page.getByTestId("card-save").click();
    await page.getByTestId("card-share").click();
    const shared = await page.evaluate(() => (window as unknown as { __shared: { keys: string[]; files: { name: string; type: string; size: number }[] }[] }).__shared);
    expect(shared).toHaveLength(2);
    for (const s of shared) {
      // No title, text or url alongside the file: those make iOS treat it as a document.
      expect(s.keys).toEqual(["files"]);
      expect(s.files).toHaveLength(1);
      expect(s.files[0]).toMatchObject({ name: "echo-step-up-post.png", type: "image/png" });
      expect(s.files[0].size).toBeGreaterThan(0);
    }
    await context.close();
  });

  test("in the iOS app before 1.3.0 (no photo permission, so no Save Image), only Share shows; 1.3.0 shows both", async ({ browser, baseURL }) => {
    const id = "00000000-0000-4000-8000-0000000074a5";
    for (const hasMedia of [false, true]) {
      const { context, page } = await open(browser, baseURL!, { admin: true, journeys: { seed: [{ id, birdName: "Echo", slug: "step-up", done: 0, clips: 2 }] } });
      await context.addInitScript((media: boolean) => {
        const w = window as unknown as { __shared: unknown[]; Capacitor?: unknown };
        w.__shared = [];
        Object.defineProperty(navigator, "userAgent", { get: () => "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 KyaApp" });
        Object.defineProperty(navigator, "canShare", { value: (d: ShareData) => !!d.files?.length });
        Object.defineProperty(navigator, "share", { value: async (d: ShareData) => { w.__shared.push(Object.keys(d)); } });
        // Only what the share card reads: platform and which plugins this build has.
        // @capacitor/core fills these in on window.Capacitor when it loads, so the stub ignores writes to them.
        const fixed: Record<string, unknown> = { isNativePlatform: () => true, getPlatform: () => "ios", isPluginAvailable: (n: string) => media && n === "Media" };
        const cap = {};
        for (const [k, v] of Object.entries(fixed)) Object.defineProperty(cap, k, { get: () => v, set: () => {}, enumerable: true });
        Object.defineProperty(window, "Capacitor", { get: () => cap, set: () => {}, configurable: true });
      }, hasMedia);
      await page.goto(`/flock/journeys/${id}/card?kind=moment&u=00000000-0000-4000-8000-000000009001`);
      await expect(page.getByTestId("card-preview")).toHaveAttribute("src", /^blob:/);
      await expect(page.getByTestId("card-share")).toHaveText("Share");
      if (!hasMedia) {
        await expect(page.getByTestId("card-save")).toHaveCount(0);
        await expect(page.getByTestId("card-hint")).toHaveCount(0);
        await page.getByTestId("card-share").click();
        await expect.poll(() => page.evaluate(() => (window as unknown as { __shared: string[][] }).__shared)).toEqual([["files"]]);
      } else {
        await expect(page.getByTestId("card-save")).toHaveText("Save to Photos");
      }
      await context.close();
    }
  });

  // Share card customization, PR 1: change the card's picture.
  const MOMENT = "00000000-0000-4000-8000-000000009001";
  const mediaItems = () => [
    { key: "journal:j-new", kind: "photo", source: "journal", at: "2026-11-28T10:00:00Z", thumb: svgPhoto(300, 300), skill: null },
    { key: `journey:${MOMENT}`, kind: "clip", source: "journey", at: "2026-11-27T10:00:00Z", thumb: svgPhoto(270, 480), skill: "Step up" },
    { key: "care_plan:clip_step_up_path", kind: "clip", source: "care_plan", at: "2026-08-01T10:00:00Z", thumb: null, skill: null },
    { key: "profile:photo", kind: "photo", source: "profile", at: "2025-01-01T10:00:00Z", thumb: svgPhoto(300, 300), skill: null },
  ];
  const mockCardMedia = async (context: BrowserContext, items: () => unknown[], stills: string[]) => {
    await context.route("**/_serverFn/**", async (route) => {
      const body = route.request().postData() ?? "";
      if (!body.includes("shareCardBirdId")) return route.fallback();
      if (body.includes("shareCardItem")) {
        stills.push(/(journey|journal|care_plan|profile|moment|anchor|attachment):[A-Za-z0-9_-]+/.exec(body)?.[0] ?? "?");
        return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ result: { url: PNG } }) });
      }
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ result: items() }) });
    });
  };

  test("change the picture: starts with the big moment's own clip, picks from the record or the camera roll", async ({ browser, baseURL }) => {
    const id = "00000000-0000-4000-8000-0000000074a6";
    const { context, page } = await open(browser, baseURL!, { admin: true, journeys: { seed: [{ id, birdName: "Echo", slug: "step-up", done: 0, clips: 2 }] } });
    const stills: string[] = [];
    await mockCardMedia(context, mediaItems, stills);
    await page.goto(`/flock/journeys/${id}/card?kind=moment&u=${MOMENT}`);
    const row = page.getByTestId("card-image-row");
    // The moment's own clip, although a journal photo is newer.
    await expect(row).toContainText("Echo's clip");
    await expect(row).toContainText("Step up ·");
    await expect.poll(() => stills).toEqual([`journey:${MOMENT}`]);
    await expect(page.getByTestId("card-preview")).toHaveAttribute("src", /^blob:/);
    // The sheet: newest first, labels, the camera roll.
    await page.getByTestId("card-image-change").click();
    const sheet = page.getByTestId("card-image-sheet");
    await expect(page.getByRole("dialog")).toContainText("Choose a photo or clip");
    await expect(sheet).toContainText("Echo's photos and clips, newest first");
    await expect(page.getByTestId("card-image-item")).toHaveCount(4);
    await expect(page.getByTestId("card-image-item").first()).toHaveAttribute("data-key", "journal:j-new");
    for (const label of ["Journal", "Care plan", "Profile"]) await expect(sheet.getByText(label, { exact: true })).toBeVisible();
    await expect(page.getByTestId("card-image-item").nth(1)).toHaveAttribute("aria-pressed", "true");
    await page.locator('[data-key="journal:j-new"]').click();
    await expect(sheet).toHaveCount(0);
    await expect(row).toContainText("Echo's photo");
    await expect(row).toContainText("Journal ·");
    await expect.poll(() => stills).toEqual([`journey:${MOMENT}`, "journal:j-new"]);
    // The camera roll: the file stays on the phone (no server call for it).
    await page.getByTestId("card-image-change").click();
    await page.getByTestId("card-image-file").setInputFiles({ name: "kiwi.png", mimeType: "image/png", buffer: Buffer.from(PNG.split(",")[1], "base64") });
    await expect(row).toContainText("Camera roll");
    expect(stills).toHaveLength(2);
    await expect(page.getByTestId("card-preview")).toHaveAttribute("src", /^blob:/);
    await context.close();
  });

  test("adjust framing: drag and zoom, Post and Story each keep their own, Reset, and a new picture starts fresh", async ({ browser, baseURL }) => {
    const id = "00000000-0000-4000-8000-0000000074a8";
    const { context, page } = await open(browser, baseURL!, { admin: true, journeys: { seed: [{ id, birdName: "Echo", slug: "step-up", done: 0, clips: 2 }] } });
    const stills: string[] = [];
    // A 1200x800 still, so there's room to move it.
    const wide = `data:image/svg+xml;utf8,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800"><rect width="100%" height="100%" fill="#5a8c7a"/><circle cx="300" cy="400" r="120" fill="#f2c94c"/></svg>')}`;
    await context.route("**/_serverFn/**", async (route) => {
      const body = route.request().postData() ?? "";
      if (!body.includes("shareCardBirdId")) return route.fallback();
      if (body.includes("shareCardItem")) { stills.push("x"); return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ result: { url: wide } }) }); }
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ result: mediaItems() }) });
    });
    await page.goto(`/flock/journeys/${id}/card?kind=moment&u=${MOMENT}`);
    const preview = page.getByTestId("card-preview");
    await expect(preview).toHaveAttribute("src", /^blob:/);
    const first = await preview.getAttribute("src");
    await expect(page.getByTestId("card-framing-open")).toContainText("Move and zoom so Echo isn't cut off");
    await page.getByTestId("card-framing-open").click();
    const screen = page.getByTestId("card-framing");
    await expect(screen).toContainText("Adjust framing");
    await expect(screen).toContainText("Drag to move, pinch to zoom");
    const frameEl = page.getByTestId("framing-frame");
    await expect(frameEl).toHaveAttribute("data-zoom", "1.00");
    // Zoom with the slider, then drag left: the picture moves right of centre's view.
    await page.getByTestId("framing-zoom").fill("2");
    await expect(frameEl).toHaveAttribute("data-zoom", "2.00");
    const box = (await frameEl.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 - 60, box.y + box.height / 2, { steps: 6 });
    await page.mouse.up();
    const x = Number(await frameEl.getAttribute("data-x"));
    expect(x).toBeGreaterThan(0);
    // Story has its own framing, untouched.
    await page.getByTestId("framing-size-story").click();
    await expect(frameEl).toHaveAttribute("data-zoom", "1.00");
    await page.getByTestId("framing-size-post").click();
    await expect(frameEl).toHaveAttribute("data-zoom", "2.00");
    // Done: back to the card, redrawn with the new framing.
    await page.getByTestId("framing-done").click();
    await expect(screen).toHaveCount(0);
    await expect(page.getByTestId("share-card")).toHaveAttribute("data-size", "post");
    await expect.poll(() => preview.getAttribute("src")).not.toBe(first);
    // Reset puts the default back.
    await page.getByTestId("card-framing-open").click();
    await page.getByTestId("framing-reset").click();
    await expect(frameEl).toHaveAttribute("data-zoom", "1.00");
    await expect(frameEl).toHaveAttribute("data-y", "-0.30");
    await page.getByTestId("framing-zoom").fill("3");
    await page.getByTestId("framing-done").click();
    // A different picture starts with the default framing again.
    await page.getByTestId("card-image-change").click();
    await page.locator('[data-key="profile:photo"]').click();
    await page.getByTestId("card-framing-open").click();
    await expect(frameEl).toHaveAttribute("data-zoom", "1.00");
    await context.close();
  });

  // Share card customization, PR 4: edit the card's words.
  test("edit the card's words: up to 60 characters, an empty field shows the card's own title, Reset", async ({ browser, baseURL }) => {
    const id = "00000000-0000-4000-8000-0000000074ab";
    const { context, page } = await open(browser, baseURL!, { admin: true, journeys: { seed: [{ id, birdName: "Echo", slug: "step-up", done: 0, clips: 2 }] } });
    await mockCardMedia(context, mediaItems, []);
    await page.goto(`/flock/journeys/${id}/card?kind=moment&u=${MOMENT}`);
    const preview = page.getByTestId("card-preview");
    const input = page.getByTestId("card-title-input");
    // The field starts with the card's own words, and there's nothing to reset.
    await expect(page.getByTestId("card-words")).toContainText("Card title");
    await expect(input).toHaveValue("A big moment for Echo!");
    await expect(preview).toHaveAttribute("alt", "A big moment for Echo!");
    await expect(page.getByTestId("card-title-reset")).toHaveCount(0);
    await expect(page.getByTestId("card-title-count")).toHaveText("22 of 60");
    // Their own words go on the card.
    const first = await preview.getAttribute("src");
    await input.fill("Echo finally stepped up for Dad!");
    await expect(preview).toHaveAttribute("alt", "Echo finally stepped up for Dad!");
    await expect.poll(() => preview.getAttribute("src")).not.toBe(first);
    await expect(page.getByTestId("card-title-count")).toHaveText("32 of 60");
    // The bird's-name switch changes only the card's own title, never theirs.
    await page.getByTestId("card-show-bird").getByRole("switch").click();
    await expect(input).toHaveValue("Echo finally stepped up for Dad!");
    await page.getByTestId("card-show-bird").getByRole("switch").click();
    // 60 at most, and one very long word still draws.
    await input.fill("x".repeat(75));
    await expect(input).toHaveValue("x".repeat(60));
    await expect(page.getByTestId("card-title-count")).toHaveText("60 of 60");
    await expect(preview).toHaveAttribute("alt", "x".repeat(60));
    // Cleared: the card shows its own title again; Reset fills the field back in.
    await input.fill("");
    await expect(preview).toHaveAttribute("alt", "A big moment for Echo!");
    await page.getByTestId("card-title-reset").click();
    await expect(input).toHaveValue("A big moment for Echo!");
    await expect(page.getByTestId("card-title-reset")).toHaveCount(0);
    // Story size keeps the same words.
    await input.fill("Step up day");
    await page.getByTestId("card-size-story").click();
    await expect(preview).toHaveAttribute("alt", "Step up day");
    await context.close();
  });

  test("save as a video @video: a camera-roll clip and a clip from the record make MP4s with the card around them", async ({ browser, baseURL }) => {
    const id = "00000000-0000-4000-8000-0000000074a9";
    const { context, page } = await open(browser, baseURL!, { admin: true, journeys: { seed: [{ id, birdName: "Echo", slug: "step-up", done: 0, clips: 2 }] } });
    const clipBytes = readFileSync("e2e/fixtures/card-clip.mp4");
    let clipAsks = 0;
    // Like Cloudflare: answers byte ranges (206), with CORS.
    await context.route("https://videodelivery.net/test-token/downloads/default.mp4", (route) => {
      const cors = { "access-control-allow-origin": "*", "access-control-expose-headers": "content-range, content-length, accept-ranges", "accept-ranges": "bytes" };
      const range = /bytes=(\d+)-(\d*)/.exec(route.request().headers()["range"] ?? "");
      if (!range) return route.fulfill({ status: 200, contentType: "video/mp4", body: clipBytes, headers: cors });
      const start = Number(range[1]);
      const end = range[2] ? Math.min(Number(range[2]), clipBytes.length - 1) : clipBytes.length - 1;
      return route.fulfill({ status: 206, contentType: "video/mp4", body: clipBytes.subarray(start, end + 1),
        headers: { ...cors, "content-range": `bytes ${start}-${end}/${clipBytes.length}` } });
    });
    await context.route("**/_serverFn/**", async (route) => {
      const body = route.request().postData() ?? "";
      if (!body.includes("shareCardBirdId")) return route.fallback();
      if (body.includes("shareCardClip")) {
        clipAsks++;
        const result = clipAsks === 1 ? { status: "preparing", percent: 40 } : { status: "ready", url: "https://videodelivery.net/test-token/downloads/default.mp4" };
        return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ result }) });
      }
      if (body.includes("shareCardItem")) return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ result: { url: PNG } }) });
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ result: mediaItems() }) });
    });
    // Catch what goes to the share sheet (WebKit here acts like an iPhone, so Save opens it).
    await context.addInitScript(() => {
      const w = window as unknown as { __shared: { name: string; type: string; size: number; head: string }[] };
      w.__shared = [];
      Object.defineProperty(navigator, "canShare", { value: (d: ShareData) => !!d.files?.length });
      Object.defineProperty(navigator, "share", {
        value: async (d: ShareData) => {
          for (const f of d.files ?? []) {
            const head = new TextDecoder().decode(new Uint8Array(await f.slice(4, 8).arrayBuffer()));
            w.__shared.push({ name: f.name, type: f.type, size: f.size, head });
          }
        },
      });
    });
    const shared = () => page.evaluate(() => (window as unknown as { __shared: { name: string; type: string; size: number; head: string }[] }).__shared);
    await page.goto(`/flock/journeys/${id}/card?kind=moment&u=${MOMENT}`);
    await expect(page.getByTestId("card-preview")).toHaveAttribute("src", /^blob:/);
    const canEncode = await page.evaluate(async () => typeof VideoEncoder !== "undefined"
      && (await VideoEncoder.isConfigSupported({ codec: "avc1.42001f", width: 540, height: 960, bitrate: 1e6, framerate: 30 })).supported === true);
    test.skip(!canEncode, "This browser can't encode H.264 (WebCodecs), so a phone like it would save the card as a picture.");

    // The moment's own clip: Video is on, Cloudflare's MP4 is "preparing" first, then ready.
    await expect(page.getByTestId("card-format")).toBeVisible();
    await expect(page.getByTestId("card-format-video")).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("card-video-limit")).toHaveText("Videos use up to 30 seconds of the clip.", { timeout: 15_000 });
    expect(clipAsks).toBeGreaterThanOrEqual(2);
    await expect(page.getByTestId("card-video-badge")).toContainText("▶ 0:03");
    await page.getByTestId("card-save").click();
    await expect(page.getByTestId("card-video-making")).toBeVisible();
    await expect.poll(shared, { timeout: 60_000 }).toHaveLength(1);
    const [mp4] = await shared();
    expect(mp4).toMatchObject({ name: "echo-step-up-post.mp4", type: "video/mp4", head: "ftyp" });
    expect(mp4.size).toBeGreaterThan(20_000);
    await expect(page.getByTestId("card-video-ready")).toHaveText("Your video is ready.");
    // A second tap hands over the same video at once (no new export).
    await page.getByTestId("card-share").click();
    await expect.poll(shared).toHaveLength(2);
    await expect(page.getByTestId("card-video-making")).toHaveCount(0);

    // Picture still works for a clip.
    await page.getByTestId("card-format-picture").click();
    await page.getByTestId("card-save").click();
    await expect.poll(shared).toHaveLength(3);
    expect((await shared())[2]).toMatchObject({ name: "echo-step-up-post.png", type: "image/png" });

    // A camera-roll clip, Story size, sound switch off.
    await page.getByTestId("card-image-change").click();
    await page.getByTestId("card-image-file").setInputFiles("e2e/fixtures/card-clip.mp4");
    await expect(page.getByTestId("card-image-row")).toContainText("Camera roll");
    await page.getByTestId("card-size-story").click();
    await expect(page.getByTestId("card-format-video")).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByTestId("card-video-limit")).toBeVisible({ timeout: 15_000 });
    await page.getByTestId("card-share").click();
    await expect.poll(shared, { timeout: 60_000 }).toHaveLength(4);
    expect((await shared())[3]).toMatchObject({ name: "echo-step-up-story.mp4", type: "video/mp4", head: "ftyp" });
    await context.close();
  });

  // The clip's link or the clip itself can fail to load. It used to say "Getting
  // the clip ready…" for good, or "Try again" with nothing to tap. Not every
  // Chromium reads or makes H.264, so the clip is a WebM and the phone only
  // claims it can encode: enough for everything up to making the video.
  const flakyClip = async (context: BrowserContext, answer: (ask: number) => "drop" | "ready" | "unavailable", clip: (ask: number) => number = () => 200) => {
    const bytes = readFileSync("e2e/fixtures/card-clip.webm");
    const n = { asks: 0, reads: 0 };
    await context.addInitScript(() => {
      const VE = (window as unknown as { VideoEncoder?: { isConfigSupported: unknown } }).VideoEncoder;
      if (VE) VE.isConfigSupported = async (c: unknown) => ({ supported: true, config: c });
    });
    await context.route("https://videodelivery.net/**/downloads/default.mp4", (route) => {
      const status = clip(++n.reads);
      const cors = { "access-control-allow-origin": "*", "access-control-expose-headers": "content-range, content-length, accept-ranges", "accept-ranges": "bytes" };
      if (status !== 200) return route.fulfill({ status, body: "", headers: cors });
      const range = /bytes=(\d+)-(\d*)/.exec(route.request().headers()["range"] ?? "");
      const start = range ? Number(range[1]) : 0;
      const end = range?.[2] ? Math.min(Number(range[2]), bytes.length - 1) : bytes.length - 1;
      return route.fulfill({ status: range ? 206 : 200, contentType: "video/webm", body: bytes.subarray(start, end + 1),
        headers: { ...cors, ...(range ? { "content-range": `bytes ${start}-${end}/${bytes.length}` } : {}) } });
    });
    await mockCardMedia(context, mediaItems, []);
    await context.route("**/_serverFn/**", (route) => {
      if (!(route.request().postData() ?? "").includes("shareCardClip")) return route.fallback();
      const a = answer(++n.asks);
      if (a === "drop") return route.abort("connectionreset");
      const result = a === "ready" ? { status: "ready", url: `https://videodelivery.net/link-${n.asks}/downloads/default.mp4` } : { status: "unavailable" };
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ result }) });
    });
    return n;
  };
  const CARD_JOURNEY = "00000000-0000-4000-8000-0000000074ac";
  const cardSeed = { admin: true, journeys: { seed: [{ id: CARD_JOURNEY, birdName: "Echo", slug: "step-up", done: 0, clips: 2 }] } };

  test("save as a video: one dropped request fixes itself, with nothing said", async ({ browser, baseURL }) => {
    const { context, page } = await open(browser, baseURL!, cardSeed);
    const n = await flakyClip(context, (ask) => (ask === 1 ? "drop" : "ready"));
    await page.goto(`/flock/journeys/${CARD_JOURNEY}/card?kind=moment&u=${MOMENT}`);
    await expect(page.getByTestId("card-video-limit")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId("card-video-retry")).toHaveCount(0);
    await expect(page.getByTestId("card-share")).toBeEnabled();
    expect(n.asks).toBe(2);
    await context.close();
  });

  test("save as a video: a clip that won't load says so, and Try again gets it", async ({ browser, baseURL }) => {
    const { context, page } = await open(browser, baseURL!, cardSeed);
    const n = await flakyClip(context, (ask) => (ask <= 3 ? "drop" : ask === 4 ? "unavailable" : "ready"));
    await page.goto(`/flock/journeys/${CARD_JOURNEY}/card?kind=moment&u=${MOMENT}`);
    await expect(page.getByTestId("card-video-failed")).toHaveText("We couldn't make the video. Try again, or save it as a picture.", { timeout: 20_000 });
    expect(n.asks).toBe(3);
    await expect(page.getByTestId("card-share")).toBeDisabled();
    const again = page.getByTestId("card-video-retry");
    await expect(again).toHaveText("Try again");
    // Still no luck: it says so again. Then it loads.
    await again.click();
    await expect.poll(() => n.asks).toBe(4);
    await expect(page.getByTestId("card-video-failed")).toBeVisible();
    await again.click();
    await expect(page.getByTestId("card-video-limit")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId("card-video-failed")).toHaveCount(0);
    await expect(page.getByTestId("card-share")).toBeEnabled();
    await context.close();
  });

  test("save as a video: a link that no longer works is replaced by Try again, and so is a video that fails", async ({ browser, baseURL }) => {
    const { context, page } = await open(browser, baseURL!, cardSeed);
    let refuse = true;
    const n = await flakyClip(context, () => "ready", () => (refuse ? 403 : 200));
    // Making the video always fails here, whether or not this browser could.
    await context.addInitScript(() => {
      const VE = (window as unknown as { VideoEncoder?: { prototype: { encode: unknown } } }).VideoEncoder;
      if (VE) VE.prototype.encode = () => { throw new Error("made to fail"); };
    });
    await page.goto(`/flock/journeys/${CARD_JOURNEY}/card?kind=moment&u=${MOMENT}`);
    await expect(page.getByTestId("card-video-failed")).toBeVisible({ timeout: 20_000 });
    expect(n.asks).toBe(1);
    refuse = false;
    await page.getByTestId("card-video-retry").click();
    await expect(page.getByTestId("card-video-limit")).toBeVisible({ timeout: 15_000 });
    expect(n.asks).toBe(2);
    // Making it fails. Try again makes it again, from a new link.
    await page.getByTestId("card-share").click();
    await expect(page.getByTestId("card-video-failed")).toBeVisible({ timeout: 20_000 });
    await page.getByTestId("card-video-retry").click();
    await expect.poll(() => n.asks).toBe(3);
    await expect(page.getByTestId("card-video-failed")).toBeVisible({ timeout: 20_000 });
    // The picture is always there to fall back on.
    await page.getByTestId("card-format-picture").click();
    await expect(page.getByTestId("card-share")).toBeEnabled();
    await expect(page.getByTestId("card-video-retry")).toHaveCount(0);
    await context.close();
  });

  test("save as a video: a phone that can't make video shows no Video option and saves a picture", async ({ browser, baseURL }) => {
    const id = "00000000-0000-4000-8000-0000000074aa";
    const { context, page } = await open(browser, baseURL!, { admin: true, journeys: { seed: [{ id, birdName: "Echo", slug: "step-up", done: 0, clips: 2 }] } });
    await context.addInitScript(() => {
      const VE = (window as unknown as { VideoEncoder?: { isConfigSupported: unknown } }).VideoEncoder;
      if (VE) VE.isConfigSupported = async () => ({ supported: false });
    });
    await mockCardMedia(context, mediaItems, []);
    await page.goto(`/flock/journeys/${id}/card?kind=moment&u=${MOMENT}`);
    await expect(page.getByTestId("card-image-row")).toContainText("Echo's clip");
    await expect(page.getByTestId("card-preview")).toHaveAttribute("src", /^blob:/);
    await expect(page.getByTestId("card-format")).toHaveCount(0);
    const download = page.waitForEvent("download");
    await page.getByTestId("card-save").click();
    expect((await download).suggestedFilename()).toBe("echo-step-up-post.png");
    await context.close();
  });

  test("change the picture: a bird with nothing yet keeps the profile photo and offers the camera roll", async ({ browser, baseURL }) => {
    const id = "00000000-0000-4000-8000-0000000074a7";
    const { context, page } = await open(browser, baseURL!, { admin: true, journeys: { seed: [{ id, birdName: "Echo", slug: "spin", done: 5, status: "finished" }] } });
    const stills: string[] = [];
    await mockCardMedia(context, () => [], stills);
    await page.goto(`/flock/journeys/${id}/card?kind=finished`);
    await expect(page.getByTestId("card-preview")).toHaveAttribute("src", /^blob:/);
    await expect(page.getByTestId("card-image-row")).toContainText("Echo's photo");
    await page.getByTestId("card-image-change").click();
    await expect(page.getByTestId("card-image-empty")).toHaveText("No photos or clips for Echo yet. Choose one from your camera roll.");
    await expect(page.getByTestId("card-image-roll")).toBeVisible();
    expect(stills).toEqual([]);
    await context.close();
  });

  test("a finished journey: the card from the journey page", async ({ browser, baseURL }) => {
    const id = "00000000-0000-4000-8000-0000000074a2";
    const { context, page } = await open(browser, baseURL!, { admin: true, journeys: { seed: [{ id, birdName: "Willow", slug: "spin", done: 5, status: "finished" }] } });
    await page.goto(`/flock/journeys/${id}`);
    await page.getByRole("button", { name: "Make a share card" }).click();
    await expect(page).toHaveURL(/\/card\?kind=finished$/);
    await expect(page.getByTestId("card-preview")).toHaveAttribute("alt", "Willow learned spin");
    await expect.poll(() => size(page)).toBe("1080x1350");
    // A finished journey offers no more posting or "learned it".
    await page.goBack();
    await expect(page.getByTestId("journey-page")).toBeVisible();
    await expect(page.getByTestId("post-update")).toHaveCount(0);
    await expect(page.getByTestId("learned-it")).toHaveCount(0);
    await context.close();
  });

  test("day one vs. now: two stills from your own clips, story size; never from someone else's journey", async ({ browser, baseURL }) => {
    const id = "00000000-0000-4000-8000-0000000074a1";
    const other = "00000000-0000-4000-8000-0000000074a3";
    const { context, page } = await open(browser, baseURL!, { admin: true, journeys: { seed: [
      { id, birdName: "Buzz", slug: "step-up", done: 1, clips: 2 },
      { id: other, birdName: "Kiwi", slug: "recall", done: 5, clips: 3, owner: "Alex R.", region: "Great Lakes" },
    ] } });
    const signed = (n: number) => ({ player: `https://iframe.videodelivery.net/signed-token-${n}`, thumbnail: svgPhoto(270, 480), hls: `https://videodelivery.net/signed-token-${n}/manifest/video.m3u8` });
    await mockMediaFns(context, { clips: () => [0, 1].map((n) => ({ updateId: `00000000-0000-4000-8000-00000000900${n}`, status: "ready", ...signed(n) })) });
    const asked: string[][] = [];
    await context.route("**/_serverFn/**", async (route) => {
      const body = route.request().postData() ?? "";
      if (!body.includes("cardJourneyId")) return route.fallback();
      const ids = [...body.matchAll(/00000000-0000-4000-8000-0000000090\d\d/g)].map((m) => m[0]);
      asked.push(ids);
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ result: Object.fromEntries(ids.map((u) => [u, PNG])) }) });
    });
    await page.goto(`/flock/journeys/${id}/compare`);
    await page.getByRole("button", { name: "Make a share card" }).click();
    await expect(page).toHaveURL(/kind=compare/);
    await expect(page.getByTestId("share-card")).toHaveAttribute("data-size", "story");
    await expect.poll(() => size(page)).toBe("1080x1920");
    await expect(page.getByTestId("card-preview")).toHaveAttribute("alt", "Buzz, day one and now");
    expect([...new Set(asked.flat())].sort()).toEqual(["00000000-0000-4000-8000-000000009000", "00000000-0000-4000-8000-000000009001"]);
    // Someone else's community journey: no button, and the card screen refuses.
    asked.length = 0;
    await page.goto(`/flock/journeys/${other}/compare`);
    await expect(page.getByTestId("compare-summary")).toBeVisible();
    await expect(page.getByRole("button", { name: "Make a share card" })).toHaveCount(0);
    await page.goto(`/flock/journeys/${other}/card?kind=compare&a=00000000-0000-4000-8000-000000009000&b=00000000-0000-4000-8000-000000009002`);
    await expect(page.getByTestId("card-unavailable")).toBeVisible();
    expect(asked).toEqual([]);
    await context.close();
  });
});

// ---- The library (20261118120000_flock_library) ---------------------------------------------

type LibraryState = {
  rows: Record<string, any>[];
  searches: Record<string, any>[];
  writes: { method: string; body: any; url: string }[];
  uploads: string[];
  removed: string[];
};

/** The library the way the database answers: flock_library_search and
 *  flock_library_resource return published rows only; the admin reads and
 *  writes library_resources; files in flock-library are signed and uploaded. */
async function mockLibrary(context: BrowserContext, rows: Record<string, any>[] = [],
  records: { series?: Record<string, any>[]; chapters?: Record<string, any>[] } = {}): Promise<LibraryState> {
  const state: LibraryState = { rows, searches: [], writes: [], uploads: [], removed: [] };
  const seriesRows = records.series ?? [];
  const chapterRows = records.chapters ?? [];
  const seriesOf = (id: unknown) => seriesRows.find((x) => x.id === id);
  const chaptersOf = (id: unknown) => chapterRows.filter((c) => c.series_id === id).sort((a, b) => a.sort_order - b.sort_order);
  const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
  const json = (route: Route, body: unknown, status = 200) => route.fulfill({ status, contentType: "application/json", headers: cors, body: JSON.stringify(body) });
  const full = (r: any) => ({
    summary: "", body: "", topics: [], species: [], cover_path: null, external_url: null, attachment_path: null, status: "draft",
    vet_reviewed: false, vet_reviewer: null, vet_reviewed_on: null, published_at: null, updated_at: new Date().toISOString(), resource_type: "guide",
    video_ref: null, series_name: null, episode_number: null, series_id: null, chapter_id: null, video_thumb_seconds: null, ...r,
    ...(r.series_id ? { series_name: seriesOf(r.series_id)?.title ?? null } : {}),
  });
  const key = (n: unknown) => String(n ?? "").trim().replace(/\s+/g, " ").toLowerCase();
  // Reading order: chapters in order, then episodes by number (as the database sorts).
  const order = (eps: any[]) => [...eps].sort((x, y) => {
    const cx = chapterRows.find((c) => c.id === x.chapter_id)?.sort_order ?? 1e9, cy = chapterRows.find((c) => c.id === y.chapter_id)?.sort_order ?? 1e9;
    return cx - cy || (x.episode_number ?? 1e9) - (y.episode_number ?? 1e9) || String(x.published_at).localeCompare(String(y.published_at));
  });
  const card = (r: any, live: any[]) => {
    const se = r.series_id ? seriesOf(r.series_id) : null;
    const eps = se ? order(live.filter((x) => x.series_id === se.id)) : [];
    const firstChapter = se ? chaptersOf(se.id).find((c) => eps.some((e) => e.chapter_id === c.id)) : null;
    return {
      ...r, has_attachment: !!r.attachment_path, has_video: !!r.video_ref,
      series_count: se ? eps.length : r.series_name ? live.filter((x) => !x.series_id && key(x.series_name) === key(r.series_name)).length : null,
      series_title: se?.title ?? null, series_cover_path: se?.cover_path ?? null, series_sort_order: se?.sort_order ?? null,
      series_first_chapter_cover_path: firstChapter?.cover_path ?? null, series_first_episode_id: eps[0]?.id ?? null,
      series_first_episode_cover_path: eps[0]?.cover_path ?? null, series_first_episode_has_video: !!eps[0]?.video_ref,
      series_cover_focus_x: se?.cover_focus_x ?? null, series_cover_focus_y: se?.cover_focus_y ?? null,
      series_first_chapter_cover_focus_x: firstChapter?.cover_focus_x ?? null, series_first_chapter_cover_focus_y: firstChapter?.cover_focus_y ?? null,
      series_first_episode_cover_focus_x: eps[0]?.cover_focus_x ?? null, series_first_episode_cover_focus_y: eps[0]?.cover_focus_y ?? null,
      chapter_title: chapterRows.find((c) => c.id === r.chapter_id)?.title ?? null,
    };
  };
  await context.route(`${MOCK}/rest/v1/rpc/flock_library_*`, async (route) => {
    const fn = new URL(route.request().url()).pathname.split("/").pop();
    const a = (route.request().postDataJSON() ?? {}) as Record<string, any>;
    const live = state.rows.map(full).filter((r) => r.status === "published");
    if (fn === "flock_library_search" || fn === "flock_library_search_many") {
      state.searches.push({ fn, ...a });
      const words = String(a.p_q ?? "").toLowerCase().split(/\s+/).filter(Boolean);
      const types: string[] = fn === "flock_library_search" ? (a.p_type ? [a.p_type] : []) : (a.p_types ?? []);
      const topics: string[] = fn === "flock_library_search" ? (a.p_topic ? [a.p_topic] : []) : (a.p_topics ?? []);
      const order = (x: any, y: any) => a.p_sort === "az" ? String(x.title).toLowerCase().localeCompare(String(y.title).toLowerCase())
        : a.p_sort === "oldest" ? String(x.published_at).localeCompare(String(y.published_at))
        : String(y.published_at).localeCompare(String(x.published_at));
      return json(route, live
        .filter((r) => types.length === 0 || types.includes(r.resource_type))
        .filter((r) => topics.length === 0 || r.topics.some((x: string) => topics.includes(x)))
        .filter((r) => words.every((w) => [r.title, r.summary, r.body, ...r.species].join(" ").toLowerCase().includes(w)))
        .sort(order)
        .map((r) => card(r, live)));
    }
    if (fn === "flock_library_resource") return json(route, live.filter((r) => r.id === a.p_id).map((r) => card(r, live)));
    if (fn === "flock_library_series_detail") {
      const se = seriesOf(a.p_id);
      const eps = se ? live.filter((r) => r.series_id === se.id) : [];
      if (!se || eps.length === 0) return json(route, null);
      return json(route, { summary: "", description: "", cover_path: null, ...se,
        chapters: chaptersOf(se.id).filter((c) => eps.some((e) => e.chapter_id === c.id)).map((c) => ({ summary: "", cover_path: null, ...c })),
        episodes: eps.map((r) => card(r, live)) });
    }
    if (fn === "flock_library_series_id") return json(route, seriesRows.find((x) => key(x.title) === key(a.p_name))?.id ?? null);
    if (fn === "flock_library_series") {
      return json(route, live.filter((r) => r.series_name && key(r.series_name) === key(a.p_name))
        .sort((x, y) => (x.episode_number ?? 1e9) - (y.episode_number ?? 1e9) || String(x.published_at).localeCompare(String(y.published_at)))
        .map((r) => card(r, live)));
    }
    return json(route, null);
  });
  await context.route(`${MOCK}/rest/v1/library_series**`, async (route) => {
    const req = route.request();
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    if (req.method() === "GET") {
      return json(route, [...seriesRows].sort((a, b) => a.sort_order - b.sort_order).map((x) => ({ summary: "", description: "", cover_path: null, ...x,
        library_chapters: chapterRows.filter((c) => c.series_id === x.id).map((c) => ({ summary: "", cover_path: null, created_at: "2026-11-01", ...c })) })));
    }
    state.writes.push({ method: req.method(), body: req.postDataJSON(), url: req.url() });
    return json(route, [{ id: "00000000-0000-4000-8000-0000000099e1" }], req.method() === "POST" ? 201 : 200);
  });
  await context.route(`${MOCK}/rest/v1/library_chapters**`, async (route) => {
    const req = route.request();
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    state.writes.push({ method: req.method(), body: req.postDataJSON(), url: req.url() });
    return json(route, [{ id: "00000000-0000-4000-8000-0000000099c1" }], req.method() === "POST" ? 201 : 200);
  });
  await context.route(`${MOCK}/rest/v1/library_resources**`, async (route) => {
    const req = route.request();
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    const url = new URL(req.url());
    const idEq = url.searchParams.get("id")?.replace(/^eq\./, "");
    if (req.method() === "GET") return json(route, state.rows.map(full).filter((r) => !idEq || r.id === idEq));
    const body = req.postDataJSON();
    state.writes.push({ method: req.method(), body, url: req.url() });
    if (req.method() === "POST") {
      const id = `00000000-0000-4000-8000-0000000091${String(state.rows.length + 1).padStart(2, "0")}`;
      state.rows.push(full({ ...body, id, published_at: body.status === "published" ? new Date().toISOString() : null }));
      return json(route, [{ id }], 201);
    }
    if (req.method() === "PATCH") {
      const r = state.rows.find((x) => x.id === idEq);
      if (r) Object.assign(r, body, { published_at: r.published_at ?? (body.status === "published" ? new Date().toISOString() : null) });
      return route.fulfill({ status: 204, headers: cors, body: "" });
    }
    if (req.method() === "DELETE") { state.rows = state.rows.filter((x) => x.id !== idEq); return route.fulfill({ status: 204, headers: cors, body: "" }); }
    return json(route, []);
  });
  await context.route(`${MOCK}/storage/v1/object/**`, async (route) => {
    const req = route.request();
    const path = new URL(req.url()).pathname;
    if (!path.includes("/flock-library")) return route.fallback();
    if (req.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    if (req.method() === "POST" && path.startsWith("/storage/v1/object/sign/flock-library")) {
      const body = req.postDataJSON() ?? {};
      return json(route, ((body.paths ?? []) as string[]).map((p) => ({ path: p, signedURL: `/object/sign/flock-library/${p}?token=t`, error: null })));
    }
    if (req.method() === "DELETE") { state.removed.push(...(((req.postDataJSON() ?? {}).prefixes ?? []) as string[])); return json(route, []); }
    if (req.method() === "POST" || req.method() === "PUT") {
      const key = path.replace("/storage/v1/object/flock-library/", "");
      state.uploads.push(key);
      return json(route, { Key: `flock-library/${key}`, Id: key });
    }
    // A signed file: a small JPEG for covers, a stub for PDFs.
    if (path.endsWith(".jpg")) return route.fulfill({ status: 200, contentType: "image/jpeg", body: readFileSync("public/brand/email/juno.jpg") });
    return route.fulfill({ status: 200, contentType: "application/pdf", body: "%PDF-1.4\n%%EOF\n" });
  });
  return state;
}

const FORAGING = "00000000-0000-4000-8000-0000000090a1";
const HORMONES = "00000000-0000-4000-8000-0000000090a2";
const VIDEO = "00000000-0000-4000-8000-0000000090a3";
const DRAFT = "00000000-0000-4000-8000-0000000090a4";
const LIBRARY_ROWS = () => [
  { id: FORAGING, title: "Foraging for beginners", summary: "Start small with paper cups and work up.", resource_type: "guide", topics: ["foraging"], species: ["Sun conure", "Caique"],
    body: "# Why forage\nWild parrots spend **hours** finding food.\n\n## Start here\n- Wrap a treat in a paper cup\n- Hand it over\n\n> Stay close the first time.",
    cover_path: "covers/00000000-0000-4000-8000-00000000c0a1.jpg", attachment_path: "files/00000000-0000-4000-8000-00000000f0a1.pdf",
    status: "published", vet_reviewed: true, vet_reviewer: "Dr. Example, DVM", vet_reviewed_on: "2026-11-10", published_at: "2026-11-12T12:00:00Z" },
  { id: HORMONES, title: "Hormone season checklist", summary: "What to change in spring.", resource_type: "checklist", topics: ["hormones"], species: [],
    body: "- [ ] Shorten the day to 10–12 hours\n- [ ] Remove nest-like spaces", status: "published", published_at: "2026-11-14T12:00:00Z" },
  { id: VIDEO, title: "Target training in five minutes", summary: "A chopstick and a treat.", resource_type: "video", topics: ["training"], species: [],
    external_url: "https://example.com/target", status: "published", published_at: "2026-11-13T12:00:00Z" },
  { id: DRAFT, title: "Unfinished draft", summary: "", resource_type: "guide", topics: [], status: "draft" },
];

test.describe("the library (admin, phone)", () => {
  test("the list, the filters and search query real data; drafts never show", async ({ browser, baseURL }) => {
    const { context, page } = await open(browser, baseURL!, { admin: true });
    const lib = await mockLibrary(context, LIBRARY_ROWS());
    await page.goto("/flock/library");
    const results = page.getByTestId("library-results");
    // Newest first; the draft isn't there.
    await expect(results.locator("[data-resource]")).toHaveCount(3);
    await expect(results.locator("[data-resource]").first()).toContainText("Hormone season checklist");
    await expect(results).not.toContainText("Unfinished draft");
    await expect(results.locator(`[data-resource='${FORAGING}']`)).toContainText("Vet reviewed");
    await expect(results.locator(`[data-resource='${HORMONES}'] [data-testid='card-vet']`)).toHaveCount(0);
    await expect(page.getByTestId("manage-library")).toBeVisible();

    // Two columns of tiles: TYPE · SUBJECT over the title, newest first.
    await expect(page.getByTestId("library-sort-line")).toHaveText("Newest first");
    await expect(results.locator(`[data-resource='${FORAGING}'] [data-testid='tile-eyebrow']`)).toHaveText("Guide · Foraging");
    const tiles = results.locator("> li");
    const [b0, b1] = [await tiles.nth(0).boundingBox(), await tiles.nth(1).boundingBox()];
    expect(Math.abs(b0!.y - b1!.y)).toBeLessThan(2);
    expect(b1!.x).toBeGreaterThan(b0!.x + b0!.width - 2);
    expect(lib.searches.at(-1)).toMatchObject({ fn: "flock_library_search_many", p_types: null, p_topics: null, p_sort: "newest" });

    // The Filters sheet: several types at once, a live count, applied only on Show.
    const button = page.getByTestId("library-filters-button");
    await expect(button).toHaveAccessibleName("Filters");
    await expect(page.getByTestId("library-filters-count")).toHaveCount(0);
    await button.click();
    const sheet = page.getByRole("dialog", { name: "Filters" });
    await expect(sheet).toBeVisible();
    const type = sheet.getByRole("group", { name: /^Type/ }).getByRole("button");
    const subject = sheet.getByRole("group", { name: "Subject" }).getByRole("button");
    await expect(type).toHaveText(["Guides", "Checklists", "Videos", "Links"]);
    await expect(subject).toHaveText(["Foraging", "Diet", "Training", "Hormones", "Conservation"]);
    await expect(sheet.getByRole("radio")).toHaveText(["Newest", "Oldest", "A to Z"]);
    await expect(sheet.getByTestId("filters-show")).toHaveText("Show 3 resources");
    await type.filter({ hasText: "Videos" }).click();
    await type.filter({ hasText: "Checklists" }).click();
    await expect(type.filter({ hasText: "Videos" })).toHaveAttribute("aria-pressed", "true");
    await expect(sheet.getByTestId("filters-show")).toHaveText("Show 2 resources");
    // Nothing on the page has changed yet.
    await expect(page).not.toHaveURL(/type=/);
    await sheet.getByRole("radio", { name: "A to Z" }).click();
    await sheet.getByTestId("filters-show").click();
    await expect(sheet).toHaveCount(0);
    await expect(button).toBeFocused();
    await expect(page).toHaveURL(/type=checklists(%2C|,)videos/);
    await expect(page).toHaveURL(/sort=az/);
    expect(lib.searches.at(-1)).toMatchObject({ p_types: ["checklist", "video"], p_topics: null, p_sort: "az" });
    await expect(results.locator("[data-resource]")).toHaveCount(2);
    // A to Z: the checklist, then the video.
    await expect(results.locator("[data-resource]").first()).toContainText("Hormone season checklist");
    await expect(page.getByTestId("library-sort-line")).toHaveText("A to Z");
    await expect(page.getByTestId("library-filters-count")).toHaveText("2");
    await expect(button).toHaveAccessibleName("Filters, 2 on");

    // Active filters as removable chips; removing one searches again.
    const active = page.getByTestId("library-active-filters");
    await expect(active.locator("[data-chip]")).toHaveText(["Checklists", "Videos"]);
    await active.getByRole("button", { name: "Remove Checklists" }).click();
    await expect(page).toHaveURL(/type=videos(&|$)/);
    await expect(results.locator("[data-resource]")).toHaveCount(1);
    await expect(results).toContainText("Target training in five minutes");

    // Subjects: any of them. Escape closes without applying.
    await button.click();
    await subject.filter({ hasText: "Foraging" }).click();
    await page.keyboard.press("Escape");
    await expect(sheet).toHaveCount(0);
    await expect(page).not.toHaveURL(/subject=/);
    await button.click();
    await type.filter({ hasText: "Videos" }).click();
    await subject.filter({ hasText: "Foraging" }).click();
    await subject.filter({ hasText: "Hormones" }).click();
    await expect(sheet.getByTestId("filters-show")).toHaveText("Show 2 resources");
    await sheet.getByRole("radio", { name: "Newest" }).click();
    await sheet.getByTestId("filters-show").click();
    expect(lib.searches.at(-1)).toMatchObject({ p_types: null, p_topics: ["foraging", "hormones"], p_sort: "newest" });
    await expect(results.locator("[data-resource]")).toHaveCount(2);
    await expect(page).not.toHaveURL(/sort=/);

    // Clear all on the page; then the sheet's own Clear all resets everything.
    await page.getByTestId("library-clear-filters").click();
    await expect(page.getByTestId("library-active-filters")).toHaveCount(0);
    await expect(results.locator("[data-resource]")).toHaveCount(3);
    await button.click();
    await subject.filter({ hasText: "Diet" }).click();
    await expect(sheet.getByTestId("filters-show")).toHaveText("Show 0 resources");
    await sheet.getByTestId("filters-clear").click();
    await expect(subject.filter({ hasText: "Diet" })).toHaveAttribute("aria-pressed", "false");
    await expect(sheet.getByTestId("filters-show")).toHaveText("Show 3 resources");
    await sheet.getByRole("button", { name: "Close" }).last().click();
    await expect(sheet).toHaveCount(0);

    await page.getByRole("searchbox", { name: "Search the library" }).fill("caique");
    await expect(page).toHaveURL(/q=caique/);
    await expect(results.locator("[data-resource]")).toHaveCount(1);
    await expect(results).toContainText("Foraging for beginners");
    expect(lib.searches.at(-1)).toMatchObject({ p_q: "caique" });
    await page.getByRole("searchbox", { name: "Search the library" }).fill("pellets");
    await expect(page.getByTestId("flock-empty")).toContainText("Nothing in the library matches that yet.");
    await context.close();
  });

  test("a resource: body, type, tags, the PDF, and the vet badge only when it's on", async ({ browser, baseURL }) => {
    const { context, page } = await open(browser, baseURL!, { admin: true });
    await mockLibrary(context, LIBRARY_ROWS());
    await page.goto("/flock/library");
    await page.locator(`[data-resource='${FORAGING}']`).click();
    await expect(page).toHaveURL(new RegExp(`/flock/library/${FORAGING}$`));
    const view = page.getByTestId("resource-view");
    await expect(view.getByRole("heading", { level: 2, name: "Foraging for beginners" })).toBeVisible();
    await expect(page.getByTestId("resource-type")).toHaveText("Guide");
    await expect(page.getByTestId("vet-badge")).toContainText("Reviewed by an avian vet");
    await expect(page.getByTestId("vet-badge")).toContainText("Dr. Example, DVM");
    await expect(page.getByTestId("resource-tags")).toContainText("Foraging");
    await expect(page.getByTestId("resource-tags")).toContainText("Sun conure");
    await expect(page.getByTestId("resource-tags")).toContainText("Caique");
    const body = page.getByTestId("resource-body");
    await expect(body.getByRole("heading", { name: "Why forage" })).toBeVisible();
    await expect(body.locator("strong")).toHaveText("hours");
    await expect(body.locator("li")).toHaveText(["Wrap a treat in a paper cup", "Hand it over"]);
    await expect(page.getByTestId("resource-pdf")).toHaveAttribute("href", /flock-library\/files\/.+\.pdf\?token=t/);
    await expect(page.getByTestId("resource-cover")).toBeVisible();
    // The Library tab stays current.
    await expect(page.locator("[data-flock-tab='library']").first()).toHaveAttribute("aria-current", "page");

    // A checklist ticks, and no vet badge when the flag is off.
    await page.goto(`/flock/library/${HORMONES}`);
    await expect(page.getByTestId("resource-type")).toHaveText("Checklist");
    await expect(page.getByTestId("vet-badge")).toHaveCount(0);
    const box = page.getByTestId("checklist").getByRole("checkbox").first();
    await box.check();
    await expect(box).toBeChecked();
    await page.reload();
    await expect(page.getByTestId("checklist").getByRole("checkbox").first()).toBeChecked();

    // A video opens its link; a draft or unknown id reads as not found.
    await page.goto(`/flock/library/${VIDEO}`);
    await expect(page.getByTestId("resource-link")).toHaveAttribute("href", "https://example.com/target");
    await expect(page.getByTestId("resource-link")).toHaveText("Watch the video");
    await page.goto(`/flock/library/${DRAFT}`);
    await expect(page.getByTestId("flock-empty")).toContainText("This isn't in the library");
    await context.close();
  });

  test("a series with chapters: one card, chapters in order, next episode crosses chapters", async ({ browser, baseURL }) => {
    const { context, page } = await open(browser, baseURL!, { admin: true });
    const SERIES = "00000000-0000-4000-8000-0000000095b1";
    const FEAR = "00000000-0000-4000-8000-0000000095c1";
    const TARGET = "00000000-0000-4000-8000-0000000095c2";
    const ep = (n: string, title: string, chapter: string, num: number, at: string, extra: Record<string, unknown> = {}) => ({
      id: `00000000-0000-4000-8000-0000000095a${n}`, title, summary: `About ${title}.`, resource_type: "video", topics: ["training"], species: [],
      external_url: `https://example.com/kya-${n}`, series_id: SERIES, chapter_id: chapter, episode_number: num, status: "published", published_at: at, ...extra,
    });
    await mockLibrary(context, [
      ...LIBRARY_ROWS(),
      ep("1", "Meet Kya", FEAR, 1, "2026-11-20T12:00:00Z"),
      ep("2", "Kya's fear of the dark", FEAR, 2, "2026-11-22T12:00:00Z"),
      ep("3", "A first target", TARGET, 1, "2026-11-21T12:00:00Z", { cover_path: "covers/00000000-0000-4000-8000-00000000c0b3.jpg" }),
      ep("4", "Not ready yet", TARGET, 2, "2026-11-23T12:00:00Z", { status: "draft" }),
    ], {
      series: [{ id: SERIES, title: "Kya's journey", summary: "From a fearful bird to a confident one.", description: "Kya came home scared of almost everything.", sort_order: 1 }],
      // Out of order on purpose: the page sorts them.
      chapters: [
        { id: TARGET, series_id: SERIES, title: "Targeting", sort_order: 2, cover_path: "covers/00000000-0000-4000-8000-00000000c0c2.jpg" },
        { id: FEAR, series_id: SERIES, title: "Fearful bird", summary: "Where it started.", sort_order: 1 },
      ],
    });
    await page.goto("/flock/library");
    const results = page.getByTestId("library-results");
    // Three published episodes fold into one series card, ahead of the single resources, with a picture.
    await expect(results.locator("[data-series]")).toHaveCount(1);
    await expect(results.locator("> li").first().locator("[data-series]")).toBeVisible();
    await expect(results.locator("[data-series]")).toContainText("Kya's journey");
    await expect(results.getByTestId("series-count")).toHaveText("3 episodes");
    await expect(results.getByTestId("series-picture")).toBeVisible();
    await expect(results.locator("[data-resource]")).toHaveCount(3);
    await results.locator("[data-series]").click();
    await expect(page).toHaveURL(/\/flock\/library\/series\?id=/);
    const list = page.getByTestId("library-series");
    await expect(page.getByTestId("series-title")).toHaveText("Kya's journey");
    await expect(list).toContainText("Kya came home scared of almost everything.");
    await expect(list.getByTestId("chapter-title")).toHaveText(["Fearful bird", "Targeting"]);
    await expect(list.getByTestId("chapter-header").nth(0)).toContainText("Chapter 1");
    // Targeting has its own cover.
    await expect(list.getByTestId("chapter-header").nth(1).getByTestId("chapter-picture")).toBeVisible();
    await expect(list.locator("[data-resource]")).toHaveCount(3);
    await expect(list.getByTestId("card-episode")).toHaveText(["Episode 1", "Episode 2", "Episode 1"]);
    await expect(list).not.toContainText("Not ready yet");
    await list.locator("[data-resource]").nth(1).click();
    await expect(page.getByRole("heading", { level: 2, name: "Kya's fear of the dark" })).toBeVisible();
    await expect(page.getByTestId("resource-series")).toHaveText("Kya's journey · Fearful bird · Episode 2");
    // The last episode of a chapter leads to the first of the next.
    await expect(page.getByTestId("next-episode")).toContainText("Targeting");
    await expect(page.getByTestId("next-episode")).toContainText("A first target");
    await page.getByTestId("next-episode").click();
    await expect(page.getByRole("heading", { level: 2, name: "A first target" })).toBeVisible();
    // The last published episode has no next one.
    await expect(page.getByTestId("resource-series")).toBeVisible();
    await expect(page.getByTestId("next-episode")).toHaveCount(0);
    // An old series link (by name) finds the series.
    await page.goto(`/flock/library/series?name=${encodeURIComponent("kya's journey")}`);
    await expect(page).toHaveURL(/\/flock\/library\/series\?id=/);
    await expect(page.getByTestId("series-title")).toHaveText("Kya's journey");
    await context.close();
  });

  test("a series without chapters lists its episodes directly", async ({ browser, baseURL }) => {
    const { context, page } = await open(browser, baseURL!, { admin: true });
    const SERIES = "00000000-0000-4000-8000-0000000096b1";
    const ep = (n: number, title: string) => ({
      id: `00000000-0000-4000-8000-0000000096a${n}`, title, summary: `Part ${n}.`, resource_type: "guide", topics: ["diet"], species: [],
      series_id: SERIES, episode_number: n, status: "published", published_at: `2026-11-2${n}T12:00:00Z`,
    });
    await mockLibrary(context, [ep(2, "Part two"), ep(1, "Part one"), ep(3, "Part three")], { series: [{ id: SERIES, title: "Pellet switch", sort_order: 1 }] });
    await page.goto(`/flock/library/series?id=${SERIES}`);
    const list = page.getByTestId("library-series");
    await expect(list.getByTestId("chapter-header")).toHaveCount(0);
    await expect(list.getByTestId("card-episode")).toHaveText(["Episode 1", "Episode 2", "Episode 3"]);
    await list.locator("[data-resource]").first().click();
    await expect(page.getByTestId("resource-series")).toHaveText("Pellet switch · Episode 1");
    await expect(page.getByTestId("next-episode")).toContainText("Part two");
    await context.close();
  });

  test("admin: series list, a series with its chapters, and picking a series and chapter on a resource", async ({ browser, baseURL }) => {
    const { context, page } = await open(browser, baseURL!, { admin: true });
    const SERIES = "00000000-0000-4000-8000-0000000097b1";
    const PLAIN = "00000000-0000-4000-8000-0000000097b2";
    const FEAR = "00000000-0000-4000-8000-0000000097c1";
    const EP = "00000000-0000-4000-8000-0000000097a1";
    const lib = await mockLibrary(context, [
      { id: EP, title: "Kya's fear of the dark", summary: "Night light.", resource_type: "guide", topics: ["training"], series_id: SERIES, chapter_id: FEAR, episode_number: 2, status: "published", published_at: "2026-11-22T12:00:00Z" },
    ], {
      series: [{ id: SERIES, title: "Kya's journey", sort_order: 1 }, { id: PLAIN, title: "Pellet switch", sort_order: 2 }],
      chapters: [{ id: FEAR, series_id: SERIES, title: "Fearful bird", sort_order: 1 }],
    });
    await page.goto("/admin/library");
    await page.getByTestId("manage-series").click();
    await expect(page).toHaveURL(/\/admin\/library\/series$/);
    await expect(page.getByTestId("admin-series-title")).toHaveText(["Kya's journey", "Pellet switch"]);
    await expect(page.getByTestId("admin-series-list").locator("li").first()).toContainText("1 chapter · 1 of 1 episodes published");
    // The first can't move up; moving the second up renumbers both.
    await expect(page.getByTestId("move-up").first()).toBeDisabled();
    await page.getByTestId("move-up").nth(1).click();
    await expect.poll(() => lib.writes.filter((w) => w.url.includes("library_series") && w.method === "PATCH").map((w) => w.body.sort_order)).toEqual([1, 2]);
    await page.getByTestId("admin-series-title").first().click();
    await expect(page.getByTestId("series-title-input")).toHaveValue("Kya's journey");
    await expect(page.getByTestId("chapter-row-title")).toHaveText(["Fearful bird"]);
    await expect(page.getByTestId("series-episodes")).toContainText("Fearful bird · Episode 2 · Published");
    // A series with episodes can't be removed from here.
    await expect(page.getByTestId("series-delete")).toHaveCount(0);
    await page.getByTestId("add-chapter").click();
    await page.getByTestId("chapter-title-input").fill("Targeting");
    await page.getByTestId("chapter-save").click();
    await expect.poll(() => lib.writes.find((w) => w.url.includes("library_chapters") && w.method === "POST")?.body).toMatchObject({ series_id: SERIES, title: "Targeting", sort_order: 2 });
    // The resource form picks the series and chapter from lists.
    await page.goto(`/admin/library/${EP}`);
    await expect(page.getByTestId("resource-series-select")).toHaveValue(SERIES);
    await expect(page.getByTestId("resource-chapter-select")).toHaveValue(FEAR);
    await expect(page.getByTestId("resource-episode")).toHaveValue("2");
    // A series without chapters asks for no chapter.
    await page.getByTestId("resource-series-select").selectOption(PLAIN);
    await expect(page.getByTestId("resource-chapter-select")).toHaveCount(0);
    await page.getByTestId("resource-series-select").selectOption(SERIES);
    await expect(page.getByTestId("resource-chapter-select")).toHaveValue("");
    await expect(page.getByTestId("publish-needs")).toHaveCount(0); // it's live; the button is what's blocked
    await context.close();
  });

  test("admin: an uploaded video's picture comes from 3 s in, or the moment picked on the slider", async ({ browser, baseURL }) => {
    const { context, page } = await open(browser, baseURL!, { admin: true });
    const VID = "00000000-0000-4000-8000-0000000098a1";
    const lib = await mockLibrary(context, [
      { id: VID, title: "Kya's fear of the dark", summary: "Night light.", resource_type: "video", topics: ["training"], video_ref: "cfstream:abcdef0123456789", status: "draft" },
    ]);
    const thumb = "https://videodelivery.net/TOKEN/thumbnails/thumbnail.jpg?time=3s&height=720";
    await context.route("https://videodelivery.net/**", (route) => route.fulfill({ status: 200, contentType: "image/jpeg", body: readFileSync("public/brand/email/juno.jpg") }));
    await context.route("**/_serverFn/**", async (route) => {
      const body = route.request().postData() ?? "";
      if (!body.includes("abcdef0123456789")) return route.continue();
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ result: {
        id: "abcdef0123456789", status: "ready", player: "https://iframe.videodelivery.net/TOKEN", thumbnail: thumb,
        hls: "https://videodelivery.net/TOKEN/manifest/video.m3u8", width: 1280, height: 720, seconds: 95 } }) });
    });
    await page.goto(`/admin/library/${VID}`);
    const frame = page.getByTestId("video-frame");
    await expect(frame.getByTestId("video-frame-time")).toHaveText("At 0:03");
    await expect(frame.getByTestId("video-frame-preview")).toHaveAttribute("src", /time=3s/);
    await expect(frame.getByTestId("video-frame-reset")).toHaveCount(0);
    await frame.getByTestId("video-frame-slider").fill("12");
    await expect(frame.getByTestId("video-frame-time")).toHaveText("At 0:12");
    await expect(frame.getByTestId("video-frame-preview")).toHaveAttribute("src", /time=12s/);
    await page.getByRole("button", { name: "Save draft" }).click();
    await expect.poll(() => lib.writes.find((w) => w.method === "PATCH")?.body?.video_thumb_seconds).toBe(12);
    // Back to the default: saved as "no choice".
    await frame.getByTestId("video-frame-reset").click();
    await expect(frame.getByTestId("video-frame-time")).toHaveText("At 0:03");
    await context.close();
  });

  /** Where a cover's focus point lands in its frame, as fractions of the
   *  frame's width and height (0.5, 0.5 = the middle), from the photo's real
   *  size, the frame's size and the object-position the page applied. */
  const focusLanding = (img: ReturnType<Page["locator"]>) => img.evaluate((el: HTMLImageElement) => {
    const [fx, fy] = (el.dataset.focus ?? "50,50").split(",").map(Number);
    const r = el.getBoundingClientRect();
    const scale = Math.max(r.width / el.naturalWidth, r.height / el.naturalHeight);
    const sw = el.naturalWidth * scale, sh = el.naturalHeight * scale;
    const [px, py] = getComputedStyle(el).objectPosition.split(" ").map((v) => parseFloat(v) / 100);
    return { x: (px * (r.width - sw) + (fx / 100) * sw) / r.width, y: (py * (r.height - sh) + (fy / 100) * sh) / r.height };
  });

  test("cover focus: tap the photo to choose what stays in view; members see it in every crop", async ({ browser, baseURL }) => {
    const { context, page } = await open(browser, baseURL!, { admin: true });
    const SERIES = "00000000-0000-4000-8000-0000000099b1";
    const lib = await mockLibrary(context, [
      { id: "00000000-0000-4000-8000-0000000099a1", title: "Kya's fear of the dark", summary: "Night light.", resource_type: "guide", topics: ["training"],
        series_id: SERIES, episode_number: 1, status: "published", published_at: "2026-11-22T12:00:00Z" },
    ], { series: [{ id: SERIES, title: "Kya's journey", sort_order: 1, cover_path: "covers/00000000-0000-4000-8000-00000000c0f1.jpg", cover_focus_x: 50, cover_focus_y: 40 }] });
    // Members: the chosen spot sits in the middle of the Library's short, wide
    // tile (plain CSS would leave it at 40% of the frame), and of the series header.
    await page.goto("/flock/library");
    const tile = page.getByTestId("series-picture");
    await expect(tile).toHaveAttribute("data-focus", "50,40");
    // The photo fills its frame exactly (it used to render at its own height
    // and be clipped in the middle, so no focus point could move it).
    const fit = await tile.evaluate((el) => ({ img: el.getBoundingClientRect().height, frame: el.parentElement!.getBoundingClientRect().height }));
    expect(Math.abs(fit.img - fit.frame)).toBeLessThan(1);
    await expect.poll(async () => Math.round((await focusLanding(tile)).y * 100)).toBe(50);
    await page.locator("[data-series]").click();
    await expect.poll(async () => Math.round((await focusLanding(page.getByTestId("series-hero"))).y * 100)).toBe(50);
    // Admin: the picker shows the saved point; a tap moves it, and the previews follow.
    await page.goto(`/admin/library/series/${SERIES}`);
    const focus = page.getByTestId("series-focus");
    await expect(focus.getByTestId("series-focus-photo")).toHaveAttribute("data-focus", "50,40");
    await focus.getByTestId("series-focus-photo").scrollIntoViewIfNeeded();
    const box = (await focus.getByTestId("series-focus-photo").boundingBox())!;
    await page.mouse.click(box.x + box.width * 0.25, box.y + box.height * 0.75);
    await expect(focus.getByTestId("series-focus-photo")).toHaveAttribute("data-focus", "25,75");
    // Low in the photo: the preview tile shows as low as it can go, never past the photo's edge.
    await expect(focus.getByTestId("series-focus-preview")).toHaveCSS("object-position", "50% 100%");
    // Arrow keys nudge it too.
    await focus.getByTestId("series-focus-photo").focus();
    await page.keyboard.press("ArrowUp");
    await expect(focus.getByTestId("series-focus-photo")).toHaveAttribute("data-focus", "25,70");
    await page.getByRole("button", { name: "Save series" }).click();
    await expect.poll(() => lib.writes.find((w) => w.url.includes("library_series") && w.method === "PATCH")?.body).toMatchObject({ cover_focus_x: 25, cover_focus_y: 70 });
    // Back to the middle clears it.
    await focus.getByTestId("series-focus-reset").click();
    await expect(focus.getByTestId("series-focus-photo")).toHaveAttribute("data-focus", "50,50");
    await context.close();
  });

  test("admin: write a resource, preview it, publish, edit it live, unpublish, delete", async ({ browser, baseURL }) => {
    const { context, page } = await open(browser, baseURL!, { admin: true });
    const lib = await mockLibrary(context, []);
    await page.goto("/flock/library");
    await expect(page.getByTestId("flock-empty")).toContainText("The shelves are filling");
    await page.getByTestId("manage-library").click();
    await expect(page).toHaveURL(/\/admin\/library$/);
    await expect(page.getByTestId("admin-library-empty")).toBeVisible();
    await page.getByTestId("new-resource").click();
    await expect(page).toHaveURL(/\/admin\/library\/new$/);
    await expect(page.getByTestId("editor-status")).toHaveText("Draft");

    await page.getByTestId("resource-title").fill("Foraging for beginners");
    await page.locator("[data-choice='type-checklist']").click();
    // Not publishable yet: it says what's missing.
    await expect(page.getByTestId("publish-needs")).toContainText("a short summary, at least one topic");
    await expect(page.getByRole("button", { name: "Publish" })).toBeDisabled();
    await page.getByTestId("resource-summary").fill("Start small with paper cups.");
    await page.getByTestId("resource-body-input").fill("# Start here\n- [ ] Wrap a treat in a paper cup\n- [ ] Hand it over");
    await page.locator("[data-choice='topic-foraging']").click();
    await page.getByTestId("resource-species").fill("Sun conure, caique, Sun Conure");
    await page.getByRole("switch", { name: "Reviewed by an avian vet" }).click();
    await page.getByTestId("resource-reviewer").fill("Dr. Example, DVM");

    // A cover photo and a PDF go to the private bucket.
    await page.getByTestId("cover-input").setInputFiles("public/brand/email/juno.jpg");
    await expect(page.getByText("Cover photo added")).toBeVisible();
    await page.getByTestId("pdf-input").setInputFiles({ name: "foraging.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n%%EOF\n") });
    await expect(page.getByText("PDF attached")).toBeVisible();
    expect(lib.uploads).toHaveLength(2);
    expect(lib.uploads[0]).toMatch(/^covers\/[0-9a-f-]{36}\.jpg$/);
    expect(lib.uploads[1]).toMatch(/^files\/[0-9a-f-]{36}\.pdf$/);
    // Not a PDF: a kind message, nothing uploaded.
    await page.getByTestId("pdf-input").setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("hello") });
    await expect(page.getByTestId("editor-error")).toHaveText("That isn't a PDF. Choose a .pdf file.");
    expect(lib.uploads).toHaveLength(2);

    // Preview: exactly the member view, unsaved changes included.
    await page.getByRole("tab", { name: "Preview" }).click();
    const preview = page.getByTestId("resource-preview");
    await expect(preview.getByRole("heading", { level: 2, name: "Foraging for beginners" })).toBeVisible();
    await expect(preview.getByTestId("resource-type")).toHaveText("Checklist");
    await expect(preview.getByTestId("vet-badge")).toContainText("Dr. Example, DVM");
    await expect(preview.getByTestId("resource-tags")).toHaveText(/Foraging\s*Sun conure\s*caique/);
    await expect(preview.getByTestId("checklist").getByRole("checkbox")).toHaveCount(2);
    await page.getByRole("tab", { name: "Edit" }).click();

    await page.getByRole("button", { name: "Publish" }).click();
    await expect(page.getByTestId("editor-notice")).toHaveText("Published. Members can find it in the Library.");
    await expect(page).toHaveURL(/\/admin\/library\/00000000-0000-4000-8000-000000009101$/);
    await expect(page.getByTestId("editor-status")).toHaveText("Published");
    const created = lib.writes.find((w) => w.method === "POST")!.body;
    expect(created).toMatchObject({
      title: "Foraging for beginners", resource_type: "checklist", status: "published", topics: ["foraging"], species: ["Sun conure", "caique"],
      vet_reviewed: true, vet_reviewer: "Dr. Example, DVM",
    });
    expect(created.cover_path).toBe(lib.uploads[0]);
    expect(created.attachment_path).toBe(lib.uploads[1]);

    // Edit it live, then unpublish.
    await page.getByTestId("resource-summary").fill("Start small with paper cups, then boxes.");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByTestId("editor-notice")).toHaveText("Saved. Members see the new version.");
    await page.getByRole("button", { name: "Unpublish" }).click();
    await expect(page.getByTestId("editor-notice")).toHaveText("Unpublished. It's a draft again, hidden from members.");
    await expect(page.getByTestId("editor-status")).toHaveText("Draft");
    expect(lib.writes.filter((w) => w.method === "PATCH").map((w) => w.body.status)).toEqual(["published", "draft"]);

    // The list shows it as a draft; members' list is empty again.
    await page.goto("/admin/library");
    await expect(page.getByTestId("admin-library-list").locator("[data-status='draft']")).toContainText("Foraging for beginners");
    await page.goto("/flock/library");
    await expect(page.getByTestId("flock-empty")).toContainText("The shelves are filling");

    // Delete takes its files with it.
    await page.goto("/admin/library/00000000-0000-4000-8000-000000009101");
    await page.getByTestId("delete-resource").click();
    await page.getByTestId("delete-confirm").click();
    await expect(page).toHaveURL(/\/admin\/library$/);
    await expect(page.getByTestId("admin-library-empty")).toBeVisible();
    expect(lib.writes.at(-1)!.method).toBe("DELETE");
    await expect.poll(() => lib.removed.sort()).toEqual([...lib.uploads].sort());
    await context.close();
  });

  test("a video can't be published without an upload or a web link", async ({ browser, baseURL }) => {
    const { context, page } = await open(browser, baseURL!, { admin: true });
    const lib = await mockLibrary(context, []);
    await page.goto("/admin/library/new");
    await page.getByTestId("resource-title").fill("Target training");
    await page.locator("[data-choice='type-video']").click();
    await page.getByTestId("resource-summary").fill("Five minutes a day.");
    await page.locator("[data-choice='topic-training']").click();
    await expect(page.getByTestId("publish-needs")).toContainText("a video upload or a web link");
    await expect(page.getByRole("button", { name: "Publish" })).toBeDisabled();
    // A draft saves without it.
    await page.getByRole("button", { name: "Save draft" }).click();
    await expect(page.getByTestId("editor-notice")).toHaveText("Draft saved. Only admins can see it.");
    await page.getByTestId("resource-url").fill("youtube.com/watch?v=abc");
    await page.getByRole("button", { name: "Publish" }).click();
    await expect(page.getByTestId("editor-notice")).toHaveText("Published. Members can find it in the Library.");
    expect(lib.writes.at(-1)!.body).toMatchObject({ status: "published", external_url: "https://youtube.com/watch?v=abc" });
    await context.close();
  });
});

// The Library on desktop (backlog CD7, mockup Library.dc.html): the search in
// the header band beside the title, a checkbox filter panel on the left that
// applies as you go (the same URL and flock_library_search_many as the phone's
// sheet), the chosen filters as removable tags, and the grid three across at
// 1280px and wider, two across below; the Duo keeps the phone page.
test.describe("the library (admin, desktop)", () => {
  test("1440px: header search, the filter panel, tags and a three-across grid", async ({ browser, baseURL }) => {
    const { context, page } = await open(browser, baseURL!, { admin: true, size: "desktop-wide" });
    const lib = await mockLibrary(context, LIBRARY_ROWS());
    await page.goto("/flock/library");
    const results = page.getByTestId("library-results");
    await expect(results.locator("[data-resource]")).toHaveCount(3);

    // The search sits in the header band, at the right, level with the title.
    const header = page.locator("header").first();
    const search = header.getByRole("searchbox", { name: "Search the library" });
    await expect(search).toBeVisible();
    await expect(page.getByRole("searchbox", { name: "Search the library" })).toHaveCount(1);
    const [title, box] = [await header.getByRole("heading", { level: 1, name: "Library" }).boundingBox(), await header.getByTestId("library-desk-search").boundingBox()];
    expect(box!.x).toBeGreaterThan(title!.x + 300);
    expect(box!.y).toBeLessThan(title!.y + title!.height);
    expect(box!.y + box!.height).toBeGreaterThan(title!.y);
    // No Filters button, sort line or sheet: the panel instead, left of the grid.
    await expect(page.getByTestId("library-filters-button")).toHaveCount(0);
    await expect(page.getByTestId("library-sort-line")).toHaveCount(0);
    const panel = page.getByTestId("library-filter-panel");
    await expect(panel).toBeVisible();
    const [p, r] = [await panel.boundingBox(), await results.boundingBox()];
    expect(p!.width).toBeCloseTo(220, 0);
    expect(r!.x).toBeGreaterThan(p!.x + p!.width);
    await expect(panel.getByTestId("panel-types").locator("label")).toHaveText(["Guides", "Checklists", "Videos", "Links"]);
    await expect(panel.getByTestId("panel-subjects").locator("label")).toHaveText(["Foraging", "Diet", "Training", "Hormones", "Conservation"]);
    await expect(panel.getByTestId("panel-sort").locator("option")).toHaveText(["Newest first", "Oldest first", "A to Z"]);
    await expect(panel.getByTestId("library-panel-clear")).toHaveCount(0);
    await expect(page.getByTestId("manage-library")).toBeVisible();

    // Three across, the content 1000px wide (the mockup).
    const tiles = results.locator("> li");
    const boxes = await Promise.all([0, 1, 2].map((i) => tiles.nth(i).boundingBox()));
    expect(Math.abs(boxes[0]!.y - boxes[2]!.y)).toBeLessThan(2);
    expect(boxes[2]!.x + boxes[2]!.width - p!.x).toBeCloseTo(1000, -1);
    // Cards lift on hover.
    await tiles.first().locator("a").hover();
    await expect(tiles.first().locator("a")).toHaveCSS("box-shadow", /rgba\(26, 61, 46, 0\.1\)/);

    // A checkbox applies at once: the URL, the search and a tag.
    await panel.getByRole("checkbox", { name: "Videos" }).check();
    await expect(page).toHaveURL(/type=videos/);
    await expect(results.locator("[data-resource]")).toHaveCount(1);
    expect(lib.searches.at(-1)).toMatchObject({ fn: "flock_library_search_many", p_types: ["video"], p_topics: null });
    await panel.getByRole("checkbox", { name: "Checklists" }).check();
    await panel.getByRole("checkbox", { name: "Hormones" }).check();
    await expect(page).toHaveURL(/subject=hormones/);
    // Types keep the app's order (LIBRARY_FILTER_TYPES), whatever order they were ticked in.
    expect(lib.searches.at(-1)).toMatchObject({ p_types: ["checklist", "video"], p_topics: ["hormones"] });
    const active = page.getByTestId("library-active-filters");
    await expect(active.locator("[data-chip]")).toHaveText(["Checklists", "Videos", "Hormones"]);
    // The panel has the only Clear all.
    await expect(page.getByTestId("library-clear-filters")).toHaveCount(0);
    // Removing a tag unchecks its box.
    await active.getByRole("button", { name: "Remove Videos" }).click();
    await expect(panel.getByRole("checkbox", { name: "Videos" })).not.toBeChecked();
    await expect(page).not.toHaveURL(/videos/);
    // Sort.
    await panel.getByTestId("panel-sort").selectOption("az");
    await expect(page).toHaveURL(/sort=az/);
    expect(lib.searches.at(-1)).toMatchObject({ p_sort: "az" });
    // Clear all resets types, subjects and sort.
    await panel.getByTestId("library-panel-clear").click();
    await expect(page).not.toHaveURL(/type=|subject=|sort=/);
    await expect(active).toHaveCount(0);
    await expect(results.locator("[data-resource]")).toHaveCount(3);

    // A link with filters opens with its boxes checked; the header search reaches the URL.
    await page.goto("/flock/library?type=guides&subject=foraging,diet&sort=oldest");
    await expect(panel.getByRole("checkbox", { name: "Guides" })).toBeChecked();
    await expect(panel.getByRole("checkbox", { name: "Diet" })).toBeChecked();
    await expect(panel.getByRole("checkbox", { name: "Videos" })).not.toBeChecked();
    await expect(panel.getByTestId("panel-sort")).toHaveValue("oldest");
    await page.goto("/flock/library");
    await search.fill("caique");
    await expect(page).toHaveURL(/q=caique/);
    await expect(results.locator("[data-resource]")).toHaveCount(1);
    await expect(results).toContainText("Foraging for beginners");
    await context.close();
  });

  test("1024px: the panel and two across; the Duo keeps the phone page", async ({ browser, baseURL }) => {
    let o = await open(browser, baseURL!, { admin: true, size: "desktop-narrow" });
    await mockLibrary(o.context, LIBRARY_ROWS());
    await o.page.goto("/flock/library");
    const tiles = o.page.getByTestId("library-results").locator("> li");
    await expect(tiles).toHaveCount(3);
    await expect(o.page.getByTestId("library-filter-panel")).toBeVisible();
    const boxes = await Promise.all([0, 1, 2].map((i) => tiles.nth(i).boundingBox()));
    expect(Math.abs(boxes[0]!.y - boxes[1]!.y)).toBeLessThan(2);
    expect(boxes[2]!.y).toBeGreaterThan(boxes[0]!.y + boxes[0]!.height - 2);
    await expect(o.page.locator("header").first().getByRole("searchbox", { name: "Search the library" })).toBeVisible();
    await o.context.close();

    o = await open(browser, baseURL!, { admin: true, size: "duo" });
    await mockLibrary(o.context, LIBRARY_ROWS());
    await o.page.goto("/flock/library");
    await expect(o.page.getByTestId("library-results").locator("> li")).toHaveCount(3);
    await expect(o.page.getByTestId("library-filters-button")).toBeVisible();
    await expect(o.page.getByTestId("library-sort-line")).toHaveText("Newest first");
    await expect(o.page.getByTestId("library-filter-panel")).toHaveCount(0);
    await expect(o.page.getByTestId("library-desk-search")).toHaveCount(0);
    await o.context.close();
  });
});

test.describe("rescue partner codes (backlog 1.16)", () => {
  const NOT_JOINED = { member_now: false, has_membership: false, agreed: false, is_admin: false, guidelines_version: "2026-12", opens_at: null, season_ends_at: "2027-07-06T04:00:00Z" };

  test("an adopter: Have a rescue code? on the Join screen, the code, the adoption form, then being confirmed", async ({ browser, baseURL }) => {
    const { context, page, state } = await open(browser, baseURL!, { admin: false, membersOpen: true, setupDone: false });
    state.access = { ...NOT_JOINED };
    await page.goto("/flock/join");
    const card = page.getByTestId("join-rescue");
    await expect(card).toContainText("Have a rescue code?");
    await expect(card).toContainText("Adopted from a partner rescue? Your code adds free months to your free trial.");
    await card.click();
    await expect(page).toHaveURL(/\/flock\/rescue$/);
    await expect(page.locator("[data-flock-tab]")).toHaveCount(0);
    await page.getByTestId("rescue-code").fill("nope-nope");
    await page.getByTestId("rescue-code-submit").click();
    await expect(page.getByRole("alert")).toHaveText("That code didn't work. Check it with your rescue and try again.");
    await page.getByTestId("rescue-code").fill("birds and beaks");
    await page.getByTestId("rescue-code-submit").click();
    await expect(page.getByTestId("flock-rescue-details")).toBeVisible();
    await expect(page.getByTestId("rescue-partner")).toHaveText("Birds and Beaks");
    expect(state.calls.filter((c) => c.fn === "flock_rescue_check").map((c) => c.args.p_code)).toEqual(["NOPENOPE", "BIRDSANDBEAKS"]);
    await page.getByTestId("rescue-send").click();
    await expect(page.getByRole("alert")).toHaveText("Add your bird's name.");
    await page.getByTestId("rescue-bird").fill("Sunny");
    await page.getByTestId("rescue-species").fill("Sun conure");
    await page.getByTestId("rescue-date").fill("2026-11-15");
    await page.getByTestId("rescue-send").click();
    await expect(page.getByTestId("rescue-pending-why")).toHaveText("Once we confirm the adoption, you can start your free trial with 6 months added to it. We wait so you get all of them.");
    await expect(page.getByTestId("rescue-pending")).toContainText("We're confirming Sunny's adoption with Birds and Beaks.");
    expect(state.calls.find((c) => c.fn === "flock_rescue_redeem")!.args).toMatchObject({ p_code: "BIRDSANDBEAKS", p_bird_name: "Sunny", p_species: "Sun conure", p_adopted_on: "2026-11-15" });
    // No prices anywhere.
    expect(await page.locator("body").innerText()).not.toMatch(/\$\s?\d/);
    // Back on the Join screen they wait, and are told why: nothing to join yet.
    await page.goto("/flock/join");
    await expect(page.getByTestId("rescue-wait")).toContainText("you can start your free trial with 6 months added to it. We wait so you get all of them.");
    await expect(page.getByTestId("join-submit")).toHaveCount(0);
    await context.close();
  });

  test("approved: the welcome with its dates, then on to the Join screen", async ({ browser, baseURL }) => {
    const { context, page, state } = await open(browser, baseURL!, { admin: false, membersOpen: true, setupDone: false });
    state.access = { ...NOT_JOINED, has_membership: true };
    state.rescue.mine = { redemption_id: "00000000-0000-4000-8000-00000000a1b1", status: "approved", partner_name: "Birds and Beaks", bird_name: "Sunny", species: "Sun conure",
      adopted_on: "2026-11-15", created_at: "2026-11-16T12:00:00Z", starts_at: "2027-07-06T04:00:00Z", ends_at: "2028-01-06T05:00:00Z", seen: false, has_founding: false, months: 6, added_to: "trial" };
    await page.goto("/flock/rescue");
    const w = page.getByTestId("rescue-welcome");
    await expect(w.getByRole("heading", { name: "Welcome to the Flock" })).toBeVisible();
    await expect(w).toContainText("Birds and Beaks confirmed Sunny's adoption. That adds 6 months to your free trial.");
    await expect(page.getByTestId("rescue-dates")).toHaveText("Your membership is free until January 6, 2028.");
    // Someone who pays, or was a member before, isn't told it's a trial.
    state.rescue.mine = { ...state.rescue.mine!, added_to: "membership", months: 3 };
    await page.reload();
    await expect(w).toContainText("That gives you 3 more free months in the Flock.");
    await page.getByTestId("rescue-welcome-continue").click();
    await expect(page).toHaveURL(/\/flock\/join/);
    expect(state.calls.some((c) => c.fn === "flock_rescue_seen")).toBe(true);
    await context.close();
  });

  test("a founder is told codes can't be combined", async ({ browser, baseURL }) => {
    const { context, page, state } = await open(browser, baseURL!, { admin: false, membersOpen: true, setupDone: true });
    state.access = { ...NOT_JOINED, member_now: true, has_membership: true };
    state.rescue.mine = { redemption_id: null, status: null, partner_name: null, bird_name: null, species: null, adopted_on: null, created_at: null, starts_at: null, ends_at: null, seen: false, has_founding: true };
    await page.goto("/flock/rescue");
    await expect(page.getByTestId("rescue-founder")).toContainText("Rescue codes can't be combined with a founding spot");
    await page.goto("/flock/join");
    await expect(page.getByTestId("join-rescue")).toHaveCount(0);
    await context.close();
  });

  test("admin: waiting adoptions, partners, add a partner; Rescues in the review queue", async ({ browser, baseURL }) => {
    const { context, page, state } = await open(browser, baseURL!, { admin: true });
    state.rescue.partners = [{ partner_id: "00000000-0000-4000-8000-00000000a1a1", name: "Birds and Beaks", code: "BIRDSANDBEAKS", use_limit: null, paused: false, approved: 4, pending: 1, created_at: "2026-11-01T12:00:00Z" }];
    state.rescue.pending = [{ redemption_id: "00000000-0000-4000-8000-00000000a1b2", partner_id: "00000000-0000-4000-8000-00000000a1a1", partner_name: "Birds and Beaks",
      bird_name: "Sunny", species: "Sun conure", adopted_on: `${new Date().getUTCFullYear()}-11-15`, account_name: "Sam Rivera", status: "pending",
      created_at: new Date(Date.now() - 2 * 3_600_000).toISOString(), reviewed_at: null, has_founding: false, account_email: "sam.rivera@example.com", months: 6, added_to: "trial" }];
    await page.goto("/admin/rescues");
    const card = page.locator('[data-queue-item="rescue"]');
    await expect(card).toContainText("Sunny · Sun conure");
    await expect(card).toContainText("Birds and Beaks · adopted Nov 15");
    await expect(card.getByTestId("rescue-adopter")).toContainText("Sam Rivera");
    await expect(card.getByTestId("rescue-adopter")).toContainText("sam.rivera@example.com");
    await expect(card.getByTestId("rescue-adds")).toHaveText("Approving adds 6 months to their free trial.");
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/rescue-admin.png` });
    await expect(page.getByTestId("partner-line")).toHaveText("BIRDSANDBEAKS · 4 redeemed · 1 waiting");
    await expect(page.getByText(/Sponsored seats/)).toHaveCount(0);
    await page.getByTestId("rescue-add").click();
    const sheet = page.getByTestId("partner-sheet");
    await sheet.getByTestId("partner-name").fill("Feathered Friends");
    await sheet.getByTestId("partner-code").fill("birdsandbeaks");
    await sheet.getByRole("button", { name: "Add partner" }).click();
    await expect(sheet.getByRole("alert")).toHaveText("Another partner already uses that code.");
    await sheet.getByTestId("partner-code").fill("feathered-friends");
    await sheet.getByTestId("partner-limit").fill("25");
    await sheet.getByRole("button", { name: "Add partner" }).click();
    await expect(sheet).toHaveCount(0);
    expect(state.calls.filter((c) => c.fn === "admin_rescue_partner_save").at(-1)!.args).toMatchObject({ p_id: null, p_name: "Feathered Friends", p_code: "FEATHEREDFRIENDS", p_use_limit: 25, p_paused: false });
    await expect(page.locator("[data-partner]")).toHaveCount(2);

    await page.goto("/admin/review");
    await expect(page.getByTestId("queue-chips").getByRole("button").filter({ hasText: "Rescues" })).toHaveText("Rescues 1");
    await page.locator('[data-queue-item="rescue"] [data-act="approve"]').click();
    await expect(page.locator('[data-queue-item="rescue"]')).toHaveCount(0);
    expect(state.calls.find((c) => c.fn === "admin_rescue_review")!.args).toMatchObject({ p_id: "00000000-0000-4000-8000-00000000a1b2", p_decision: "approve" });
    await context.close();
  });

  test("the redeem page: the rescue link only behind the Flock gate", async ({ browser, baseURL }) => {
    for (const admin of [true, false]) {
      const { context, page } = await open(browser, baseURL!, { admin });
      await page.goto("/redeem");
      await expect(page.getByLabel("Gift code")).toBeVisible();
      await expect(page.getByTestId("redeem-rescue"), admin ? "admin" : "everyone else").toHaveCount(admin ? 1 : 0);
      await context.close();
    }
  });
});

test.describe("joining the Flock (members switch on, phone)", () => {
  const NOT_JOINED = { member_now: false, has_membership: false, agreed: false, is_admin: false, guidelines_version: "2026-12", opens_at: null, season_ends_at: "2027-07-06T04:00:00Z" };

  test("a free account: Community opens chapter and 18+ with no pop-up; Continue calls flock_agree then flock_join", async ({ browser, baseURL }) => {
    const { context, page, state } = await open(browser, baseURL!, { admin: false, membersOpen: true, setupDone: false });
    state.access = { ...NOT_JOINED };
    await page.goto("/dashboard");
    const community = page.locator('[data-coach="owner-tab-flock"]').first();
    await expect(community).toBeVisible();
    await community.click();
    await expect(page).toHaveURL(/\/flock\/join/);
    // No pop-up, and no prices on this step.
    await expect(page.getByRole("heading", { name: "Join the Flock" })).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByTestId("join-rescue")).toBeVisible();
    expect(await page.locator("body").innerText()).not.toMatch(/\$\s?\d/);

    // The guidelines were agreed in the walk-through: no second checkbox
    // here, just a link to read them again.
    await expect(page.getByTestId("join-agree")).toHaveCount(0);
    await expect(page.getByTestId("flock-guidelines")).toHaveCount(0);
    await expect(page.getByTestId("join-guidelines-link")).toHaveAttribute("href", "/flock/guidelines");

    const submit = page.getByTestId("join-submit");
    await expect(submit).toHaveText("Continue");
    const agreed = () => state.calls.some((c) => c.fn === "flock_agree" || c.fn === "flock_join");
    await submit.click();
    await expect(page.getByTestId("join-error")).toHaveText("Choose your chapter first.");
    await page.getByRole("button", { name: "Choose" }).click();
    await page.getByRole("dialog").getByText("Texas").click();
    await expect(page.getByTestId("join-region")).toContainText("Texas");
    await submit.click(); // 18+ still unchecked
    await expect(page.getByTestId("join-not-adult")).toBeVisible();
    expect(agreed(), "nothing saved without a chapter and 18+").toBe(false);
    await page.getByTestId("join-adult").check();
    await expect(page.getByTestId("join-not-adult")).toHaveCount(0);
    await submit.click();

    await expect(page).toHaveURL(/\/flock\/welcome/);
    const agree = state.calls.find((c) => c.fn === "flock_agree")!;
    expect(agree.args).toMatchObject({ p_region: "texas", p_adult: true, p_guidelines_version: "2026-12", p_source: "care_app" });
    // Agree, then join, once each (the Flock's own screens may start loading after).
    expect(state.calls.map((c) => c.fn).filter((f) => f === "flock_agree" || f === "flock_join")).toEqual(["flock_agree", "flock_join"]);
    await context.close();
  });

  test("a non-member opening any Flock page goes to the join step; ?source= is passed on", async ({ browser, baseURL }) => {
    const { context, page, state } = await open(browser, baseURL!, { admin: false, membersOpen: true, setupDone: false });
    state.access = { ...NOT_JOINED };
    await page.goto("/flock/library");
    await expect(page).toHaveURL(/\/flock\/join/);
    await page.goto("/flock/join?source=email");
    await page.getByRole("button", { name: "Choose" }).click();
    await page.getByRole("dialog").getByText("Great Lakes").click();
    await page.getByTestId("join-adult").check();
    await page.getByTestId("join-submit").click();
    await expect(page).toHaveURL(/\/flock\/welcome/);
    expect(state.calls.find((c) => c.fn === "flock_agree")!.args.p_source).toBe("email");
    await context.close();
  });

  test("a founder who hasn't joined: the same chapter and 18+ step, no intro sheet, no second membership", async ({ browser, baseURL }) => {
    const { context, page, state } = await open(browser, baseURL!, { admin: false, membersOpen: true, setupDone: true });
    state.access = { ...NOT_JOINED, member_now: true, has_membership: true };
    state.joinResult = "founder";
    await page.goto("/flock?source=founding");
    await expect(page).toHaveURL(/\/flock\/join/);
    await expect(page.getByRole("heading", { name: "Before you go in" })).toBeVisible();
    await expect(page.getByTestId("join-submit")).toHaveText("Go to the community");
    await page.getByRole("button", { name: "Choose" }).click();
    await page.getByRole("dialog").getByText("Great Lakes").click();
    await page.getByTestId("join-adult").check();
    await page.getByTestId("join-submit").click();
    await expect(page).toHaveURL(/\/flock$/);
    expect(state.calls.find((c) => c.fn === "flock_agree")!.args.p_source).toBe("founding");
    await context.close();
  });

  test("a founder's region is already filled in on the join step, and they can still change it", async ({ browser, baseURL }) => {
    for (const change of [false, true]) {
      const { context, page, state } = await open(browser, baseURL!, { admin: false, membersOpen: true, setupDone: true });
      state.access = { ...NOT_JOINED };
      state.foundingRegion = "texas";
      await page.goto("/flock/join?source=founding");
      await expect(page.getByTestId("join-region")).toContainText("Texas");
      if (change) {
        await page.getByRole("button", { name: "Change" }).click();
        await page.getByRole("dialog").getByText("Great Lakes").click();
        await expect(page.getByTestId("join-region")).toContainText("Great Lakes");
      }
      await page.getByTestId("join-adult").check();
      await page.getByTestId("join-submit").click();
      await expect.poll(() => state.calls.find((c) => c.fn === "flock_agree")?.args.p_region).toBe(change ? "great-lakes" : "texas");
      await context.close();
    }
  });

  test("the founding confirmation: a join button when they can join now, today's words when they can't", async ({ browser, baseURL }) => {
    const past = "2026-01-05T06:00:00Z", ahead = "2099-01-05T06:00:00Z";
    for (const [name, access, enabled, billing] of [
      ["open", { ...NOT_JOINED, opens_at: past }, true, true],
      ["open, opening day still ahead", { ...NOT_JOINED, opens_at: ahead }, true, true],
      ["memberships off", { ...NOT_JOINED, opens_at: ahead }, true, false],
      ["joined, waiting for opening day", { ...NOT_JOINED, agreed: true, has_membership: true, opens_at: ahead }, true, true],
      ["switched off", { ...NOT_JOINED }, false, true],
      ["member", { ...NOT_JOINED, member_now: true, has_membership: true, agreed: true, opens_at: past }, true, true],
    ] as const) {
      const { context, page, state } = await open(browser, baseURL!, { admin: false, membersOpen: enabled, setupDone: true });
      state.access = { ...access };
      state.foundingRegion = "texas";
      // Memberships are off in this run's server, so its answer is changed here.
      let billingAsked = 0;
      await context.route("**/_serverFn/**", async (route) => {
        if (route.request().method() !== "GET") return route.continue();
        const res = await route.fetch();
        if (!/"enabled"/.test(await res.text())) return route.fulfill({ response: res });
        billingAsked++;
        return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ result: { enabled: billing } }) });
      });
      await page.goto("/founding");
      const join = page.getByRole("button", { name: "Join the Flock" });
      if (name.startsWith("open")) {
        await expect(join, name).toBeVisible();
        await expect(page.getByTestId("founding-next")).toContainText("The Flock is open, so you can join now.");
        await expect(page.getByText("We'll email you before the Flock opens")).toHaveCount(0);
        if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/founding-open.png`, fullPage: true });
        await join.click();
        await expect(page).toHaveURL(/\/flock\/join\?source=founding$/);
        await expect(page.getByTestId("join-region")).toContainText("Texas");
      } else if (name === "member") {
        await expect(page.getByRole("button", { name: "Go to the community" })).toBeVisible();
        await expect(join).toHaveCount(0);
      } else {
        await expect(page.getByTestId("founding-next"), name).toContainText("We'll email you before the Flock opens.");
        await page.waitForTimeout(800);
        await expect(join, name).toHaveCount(0);
      }
      if (name === "switched off") expect(billingAsked, "nothing asked while it's closed to them").toBe(0);
      await context.close();
    }
  });

  /** The care profile of someone who never gave a name. */
  const nameless = (context: BrowserContext, over: Record<string, unknown> = {}) => context.route(`${MOCK}/rest/v1/profiles**`, (route) => {
    if (route.request().method() !== "GET" || !(new URL(route.request().url()).searchParams.get("select") ?? "").includes("first_name")) return route.fallback();
    const row = { first_name: null, full_name: null, display_name: null, email: "staging-founder@example.com", ...over };
    const one = (route.request().headers().accept ?? "").includes("vnd.pgrst.object");
    return route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify(one ? row : [row]) });
  });

  for (const founder of [false, true]) {
    test(`${founder ? "a founder" : "a regular member"} with no name gives one before joining, and it can't be blank`, async ({ browser, baseURL }) => {
      const { context, page, state } = await open(browser, baseURL!, { admin: false, membersOpen: true, setupDone: false });
      // Even a care name that is really the email's first part is never offered.
      await nameless(context, founder ? { first_name: "staging-founder", display_name: "staging-founder" } : {});
      state.access = { ...NOT_JOINED, ...(founder ? { member_now: true, has_membership: true } : {}) };
      state.nameNeeded = true;
      if (founder) state.profile = { user_id: "x", display_name: "staging-founder", region_slug: "great-lakes", bio: null, photo_path: null, setup_completed_at: null };
      await page.goto("/flock");
      await expect(page).toHaveURL(/\/flock\/join/);
      const name = page.getByTestId("member-name"), submit = page.getByTestId("join-submit");
      await expect(name).toHaveValue("");
      expect(await page.locator("body").innerText()).not.toContain("staging-founder");
      await page.getByRole("button", { name: "Choose" }).click();
      await page.getByRole("dialog").getByText("Great Lakes").click();
      await page.getByTestId("join-adult").check();
      await expect(submit, "blank").toBeDisabled();
      await name.fill("   ");
      await expect(submit, "spaces").toBeDisabled();
      await expect(page.getByTestId("member-name-problem")).toHaveText("Enter the name you'd like members to see.");
      await name.fill("robin@example.com");
      await expect(submit, "an email address").toBeDisabled();
      await expect(page.getByTestId("member-name-problem")).toHaveText("Use a name, not an email address.");
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/name-join-${founder ? "founder" : "member"}.png`, fullPage: true });
      await name.fill("Robin T.");
      await submit.click();
      await expect(page).toHaveURL(/\/flock\/welcome/);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("Welcome to the Flock, Robin");
      expect(state.calls.find((c) => c.fn === "flock_agree")!.args.p_display_name).toBe("Robin T.");
      await context.close();
    });
  }

  test("someone already in with a name made from their email is asked before anything else opens", async ({ browser, baseURL }) => {
    const { context, page, state } = await open(browser, baseURL!, { admin: false, membersOpen: true, setupDone: true });
    await nameless(context);
    state.access = { ...NOT_JOINED, member_now: true, has_membership: true, agreed: true };
    state.nameNeeded = true;
    state.profile = { ...(state.profile as any), display_name: "staging-founder" };
    await page.goto("/flock/library");
    await expect(page.getByTestId("flock-name-step")).toBeVisible();
    await expect(page.getByTestId("member-name")).toHaveValue("");
    await expect(page.getByTestId("member-name-save")).toBeDisabled();
    expect(await page.locator("body").innerText()).not.toContain("staging-founder");
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/name-step.png`, fullPage: true });
    // Another page asks too; their membership still opens.
    await page.goto("/flock/you");
    await expect(page.getByTestId("flock-name-step")).toBeVisible();
    await page.goto("/flock/you/membership");
    await expect(page.getByTestId("flock-name-step")).toHaveCount(0);
    await page.goto("/flock/you");
    await page.getByTestId("member-name").fill("Robin T.");
    await page.getByTestId("member-name-save").click();
    await expect(page.getByTestId("flock-name-step")).toHaveCount(0);
    await expect(page.getByText("Robin T.").first()).toBeVisible();
    expect(state.calls.filter((c) => c.fn === "flock_set_name").map((c) => c.args.p_name)).toEqual(["Robin T."]);
    await context.close();
  });

  test("joining before opening day: You're in, with the date it opens", async ({ browser, baseURL }) => {
    const { context, page, state } = await open(browser, baseURL!, { admin: false, membersOpen: true, setupDone: false });
    // Far off, so the test never outlives its own opening day.
    state.access = { ...NOT_JOINED, opens_at: "2099-01-05T06:00:00Z" };
    await page.goto("/flock/join?source=gift");
    await page.getByRole("button", { name: "Choose" }).click();
    await page.getByRole("dialog").getByText("Texas").click();
    await page.getByTestId("join-adult").check();
    // Every address the page goes to from here on, so even a brief detour shows.
    const visited: string[] = [];
    page.on("framenavigated", (f) => { if (f === page.mainFrame()) visited.push(new URL(f.url()).pathname); });
    const joined = page.waitForResponse((res) => res.url().includes("/rpc/flock_join"));
    await page.getByTestId("join-submit").click();
    await joined;
    await expect(page.getByTestId("flock-join-waiting")).toContainText("The Flock opens on January 5, 2099.");
    // And it stays there: the join step reads access again after this screen
    // first shows, and once sent them on to Membership and billing.
    await page.waitForTimeout(2000);
    expect(visited.filter((path) => path !== "/flock/join"), "never leaves the join step").toEqual([]);
    await expect(page).toHaveURL(/\/flock\/join(\?|$)/);
    await expect(page.getByTestId("flock-join-waiting")).toBeVisible();
    await page.goto("/flock");
    await expect(page.getByTestId("flock-join-waiting")).toBeVisible();
    await context.close();
  });

  test("joining with a paused membership: on to Membership and billing, never the waiting screen", async ({ browser, baseURL }) => {
    const { context, page, state } = await open(browser, baseURL!, { admin: false, membersOpen: true, setupDone: false });
    // flock_my_access counts a paused membership as none (entitlement_grants_now).
    state.access = { ...NOT_JOINED, opens_at: "2099-01-05T06:00:00Z" };
    state.joinPaused = true;
    await page.goto("/flock/join");
    await page.getByRole("button", { name: "Choose" }).click();
    await page.getByRole("dialog").getByText("Texas").click();
    await page.getByTestId("join-adult").check();
    await page.getByTestId("join-submit").click();
    await expect(page).toHaveURL(/\/flock\/you\/membership$/);
    await page.waitForTimeout(1000);
    await expect(page).toHaveURL(/\/flock\/you\/membership$/);
    await expect(page.getByTestId("flock-join-waiting")).toHaveCount(0);
    await context.close();
  });

  test("members find the guidelines and the contact line again in Flock settings", async ({ browser, baseURL }) => {
    const { context, page } = await open(browser, baseURL!, { admin: true });
    await page.goto("/flock/you");
    await expect(page.getByTestId("flock-contact-line")).toContainText("Email the Kya team at brittany@thekyaproject.com.");
    await page.getByText("Community guidelines", { exact: true }).click();
    await expect(page).toHaveURL(/\/flock\/guidelines$/);
    await expect(page.getByTestId("flock-guidelines")).toContainText("No selling, trading, or breeding birds, and no posts asking where to buy one.");
    await expect(page.getByTestId("flock-guidelines").getByTestId("flock-contact-line")).toBeVisible();
    await context.close();
  });
});

test.describe("the community guidelines walk-through (phone)", () => {
  test("not agreed yet: any way in opens screen 1; Next, Back, the full guidelines and back; agreeing saves the row and opens the Feed", async ({ browser, baseURL }) => {
    const { context, page, state } = await open(browser, baseURL!, { admin: true });
    state.guidelinesAgreed = false;
    // The brief's phone: 390×844 (screens 2 and 3 must fit it without scrolling).
    await page.setViewportSize({ width: 390, height: 844 });
    // A deep link to another Flock screen still lands on the walk-through first.
    await page.goto("/flock/library");
    await expect(page).toHaveURL(/\/flock\/agree$/);
    const one = page.getByTestId("walkthrough-step-1");
    await expect(one.getByRole("heading", { level: 1, name: "Welcome to the Flock" })).toBeVisible();
    await expect(page.getByTestId("walkthrough-progress")).toHaveText("1 of 3");
    await expect(page.getByTestId("walkthrough-back")).toHaveCount(0);
    await expect(page.getByTestId("walkthrough-close")).toHaveAccessibleName("Close");
    await expect(one.getByRole("heading", { level: 2 })).toHaveText(["Bridging research and life with birds", "What we advocate for", "Most importantly, we're building a bigger table"]);
    await expect(one.getByRole("heading", { level: 3 })).toHaveText(["A varied, fresh diet", "Fully flighted birds", "Good husbandry", "Positive reinforcement training"]);
    // No member chrome: no tab bar, no feed.
    await expect(tabs(page)).toHaveCount(0);
    // Screen 1 scrolls, with Next pinned in view.
    expect(await page.evaluate(() => document.documentElement.scrollHeight > window.innerHeight)).toBe(true);
    await expect(page.getByTestId("walkthrough-next")).toBeInViewport();

    await page.getByTestId("walkthrough-next").click();
    await expect(page).toHaveURL(/\/flock\/agree\?step=2$/);
    await expect(page.getByTestId("walkthrough-progress")).toHaveText("2 of 3");
    await expect(page.getByRole("heading", { level: 2 })).toHaveText([
      "We give feedback only when it's asked for", "We flag it instead of calling it out", "Health questions go to your vet", "What you share stays here",
    ]);
    // Screen 2 fits a 390×844 phone without scrolling.
    expect(await page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight + 1)).toBe(true);
    await page.getByTestId("walkthrough-back").click();
    await expect(page.getByTestId("walkthrough-step-1")).toBeVisible();
    await page.getByTestId("walkthrough-next").click();
    await page.getByTestId("walkthrough-next").click();

    await expect(page).toHaveURL(/\/flock\/agree\?step=3$/);
    await expect(page.getByTestId("walkthrough-progress")).toHaveText("3 of 3");
    await expect(page.getByTestId("walkthrough-promises").locator("li")).toHaveCount(6);
    await expect(page.getByTestId("walkthrough-promises")).toContainText("I won't sell, trade, or breed birds here.");
    await expect(page.getByRole("link", { name: "brittany@thekyaproject.com" })).toHaveAttribute("href", "mailto:brittany@thekyaproject.com");
    expect(await page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight + 1)).toBe(true);
    await expect(page.getByTestId("walkthrough-agree")).toBeInViewport();

    // Read the full guidelines, then come back to screen 3.
    await page.getByTestId("walkthrough-read-full").click();
    await expect(page).toHaveURL(/\/flock\/guidelines$/);
    await expect(page.getByTestId("flock-guidelines").getByRole("heading", { level: 2 })).toHaveText(["What we believe", "How the Flock works", "How we treat each other", "The rules"]);
    await page.getByRole("button", { name: "Back" }).click();
    await expect(page).toHaveURL(/\/flock\/agree\?step=3$/);

    // A failed save keeps them here with a retry message; the next tap saves.
    state.agreeFails = true;
    await page.getByTestId("walkthrough-agree").click();
    await expect(page.getByTestId("walkthrough-error")).toContainText("We couldn't save that just now.");
    await expect(page).toHaveURL(/\/flock\/agree\?step=3$/);
    state.agreeFails = false;
    await page.getByTestId("walkthrough-agree").click();
    await expect(page).toHaveURL(/\/flock$/);
    await expect(page.getByRole("heading", { level: 1, name: "Feed" })).toBeVisible();
    const saved = state.calls.filter((c) => c.fn === "flock_guideline_agreements.insert");
    expect(saved.at(-1)?.args).toEqual({ user_id: expect.any(String), version: 2 });

    // Agreed: never again this session, by any route.
    await page.goto("/flock/journeys");
    await expect(page).toHaveURL(/\/flock\/journeys/);
    await page.goto("/flock/agree");
    await expect(page).toHaveURL(/\/flock$/);
    await context.close();
  });

  test("a non-member: walk-through first, then the join step with its sheet (and nothing loops)", async ({ browser, baseURL }) => {
    const { context, page, state } = await open(browser, baseURL!, { admin: false, membersOpen: true, setupDone: false });
    state.access = { member_now: false, has_membership: false, agreed: false, is_admin: false, guidelines_version: "2026-12", opens_at: null, season_ends_at: "2027-07-06T04:00:00Z" };
    state.guidelinesAgreed = false;
    let profileReads = 0;
    page.on("request", (r) => { if (r.url().includes("/rest/v1/flock_profiles")) profileReads++; });
    await page.goto("/dashboard");
    await page.locator('[data-coach="owner-tab-flock"]').first().click();
    await expect(page.getByTestId("walkthrough-step-1")).toBeVisible();
    await page.getByTestId("walkthrough-next").click();
    await page.getByTestId("walkthrough-next").click();
    await page.getByTestId("walkthrough-agree").click();
    await expect(page).toHaveURL(/\/flock\/join/);
    await expect(page.getByTestId("flock-join")).toBeVisible();
    await page.waitForTimeout(1500);
    await expect(page).toHaveURL(/\/flock\/join/);
    expect(profileReads).toBeLessThan(10);
    await context.close();
  });

  test("opened from the rescue code page: \"I agree, continue\" goes back there, with the code, and so does reading the full guidelines", async ({ browser, baseURL }) => {
    const { context, page, state } = await open(browser, baseURL!, { admin: false, membersOpen: true, setupDone: false });
    state.access = { member_now: false, has_membership: false, agreed: false, is_admin: false, guidelines_version: "2026-12", opens_at: null, season_ends_at: null };
    state.guidelinesAgreed = false;
    await page.goto("/flock/rescue?code=BIRDSANDBEAKS");
    await expect(page.getByTestId("walkthrough-step-1")).toBeVisible();
    await page.getByTestId("walkthrough-next").click();
    await page.getByTestId("walkthrough-next").click();
    await page.getByTestId("walkthrough-read-full").click();
    await expect(page).toHaveURL(/\/flock\/guidelines$/);
    await page.getByRole("button", { name: "Back" }).click();
    await expect(page.getByTestId("walkthrough-agree")).toHaveText("I agree, continue");
    await page.getByTestId("walkthrough-agree").click();
    await expect(page).toHaveURL(/\/flock\/rescue\?code=BIRDSANDBEAKS$/);
    await page.waitForTimeout(1000);
    await expect(page).toHaveURL(/\/flock\/rescue\?code=BIRDSANDBEAKS$/);
    await context.close();
  });

  test("the last button says what happens: a member goes to the Flock, someone who hasn't joined continues", async ({ browser, baseURL }) => {
    const base = { is_admin: false, guidelines_version: "2026-12", opens_at: null, season_ends_at: null };
    for (const [label, access, joinedBefore] of [
      ["I agree, take me to the Flock", { ...base, member_now: true, has_membership: true, agreed: false }, true],
      ["I agree, continue", { ...base, member_now: true, has_membership: true, agreed: false }, false],
      ["I agree, continue", { ...base, member_now: false, has_membership: false, agreed: false }, false],
    ] as const) {
      const { context, page, state } = await open(browser, baseURL!, { admin: false, membersOpen: true, setupDone: true });
      state.access = { ...access };
      state.joinedBefore = joinedBefore;
      state.guidelinesAgreed = false;
      await page.goto("/flock/agree?step=3");
      await expect(page.getByTestId("walkthrough-agree")).toHaveText(label);
      // The database counts them as agreed again once they've said yes.
      if (joinedBefore) state.access = { ...access, agreed: true };
      await page.getByTestId("walkthrough-agree").click();
      await expect(page).toHaveURL(joinedBefore ? /\/flock$/ : /\/flock\/join$/);
      await context.close();
    }
  });

  test("screen 1's close button, Back and Escape all return to the care side", async ({ browser, baseURL }) => {
    const { context, page, state } = await open(browser, baseURL!, { admin: true });
    state.guidelinesAgreed = false;
    await page.goto("/dashboard");
    await page.locator('[data-coach="owner-tab-flock"]').first().click();
    await expect(page.getByTestId("walkthrough-step-1")).toBeVisible();
    await page.getByTestId("walkthrough-close").click();
    await expect(page).toHaveURL(/\/dashboard/);
    await page.waitForTimeout(1000);
    await expect(page).toHaveURL(/\/dashboard/);
    await page.locator('[data-coach="owner-tab-flock"]').first().click();
    await expect(page.getByTestId("walkthrough-step-1")).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL(/\/dashboard/);
    // And it stays there (nothing sends them round again).
    await page.waitForTimeout(1000);
    await expect(page).toHaveURL(/\/dashboard/);
    await page.goto("/flock/agree");
    await expect(page.getByTestId("walkthrough-step-1")).toBeVisible();
    // Escape too (pressed again until the page has started and is listening).
    await expect(async () => {
      await page.keyboard.press("Escape");
      await expect(page).toHaveURL(/\/dashboard/, { timeout: 1000 });
    }).toPass({ timeout: 15_000 });
    await context.close();
  });

  // The Spaces button that opened the guidelines' first row is gone (CR1);
  // CR2's side menu puts "Community guidelines" at its top. Until then the
  // page opens from the join step's link and by URL.
  test("the community guidelines page opens, with Flock talk named in it", async ({ browser, baseURL }) => {
    const { context, page } = await open(browser, baseURL!, { admin: true });
    await page.goto("/flock/guidelines");
    await expect(page.getByTestId("flock-guidelines")).toContainText("Members must be 18 or older.");
    await expect(page.getByTestId("flock-guidelines")).toContainText("Flock talk is for questions, setups, and what you're working on.");
    await expect(page.getByTestId("flock-guidelines")).not.toContainText("Learn together");
    await context.close();
  });
});

test.describe("buddy pods (admin, phone)", () => {
  const POD = "00000000-0000-4000-8000-0000000090a1";
  const JOURNEY = "00000000-0000-4000-8000-0000000074a1";
  const STARTED = "00000000-0000-4000-8000-000000007201";
  const pod = (over: Record<string, unknown> = {}) => ({
    pod_id: POD, kind: "journey", status: "active", template_slug: "step-up", template_name: "Step up", region_name: "Great Lakes",
    member_count: 4, my_journey_id: JOURNEY, my_finished: false, checked_in_this_week: false,
    offered_new: false, created_at: new Date().toISOString(), ...over,
  });
  const members = [
    { user_id: "00000000-0000-4000-8000-00000000c009", display_name: "Brittany K.", photo_path: null, is_me: true, bird_id: null, bird_name: "Echo", bird_has_photo: false, stage: "working" },
    { user_id: "00000000-0000-4000-8000-00000000c001", display_name: "Ana", photo_path: null, is_me: false, bird_id: null, bird_name: "Kiwi", bird_has_photo: false, stage: "happy" },
    // A "Just me" journey: the database sends no stage and no hidden bird.
    { user_id: "00000000-0000-4000-8000-00000000c002", display_name: "Marcus", photo_path: null, is_me: false, bird_id: null, bird_name: null, bird_has_photo: false, stage: null },
    { user_id: "00000000-0000-4000-8000-00000000c003", display_name: "Jen", photo_path: null, is_me: false, bird_id: null, bird_name: "Biscuit", bird_has_photo: false, stage: "learned" },
  ];

  test("starting a journey: Pair me with buddies, and the journey goes on the waitlist", async ({ browser, baseURL }) => {
    const { context, page, state, journeys } = await open(browser, baseURL!, { admin: true });
    await page.goto("/flock/journeys/start");
    await page.getByTestId("pick-bird").locator("[data-bird]", { hasText: "Echo" }).click();
    await page.getByTestId("template-list").locator("[data-template='step-up']").click();
    const setup = page.getByTestId("journey-setup");
    const optIn = setup.getByTestId("pod-opt-in");
    await expect(optIn).toContainText("Pair me with buddies working on this too");
    await expect(optIn).toContainText("A small group of 3 to 6 members on the same skill, from your chapter when possible. You can leave anytime.");
    await expect(optIn).toHaveAttribute("aria-checked", "false");
    await optIn.click();
    await expect(optIn).toHaveAttribute("aria-checked", "true");
    // Just me: a line about what buddies see.
    await setup.getByTestId("visibility").getByRole("radio", { name: "Just me" }).click();
    await expect(setup.getByTestId("pod-just-me")).toContainText("Your buddies see your name and that you're on this skill, but not where you are on it.");
    await page.getByRole("button", { name: "Start Echo's journey" }).click();
    await expect(page).toHaveURL(new RegExp(`/flock/journeys/${STARTED}$`));
    expect(journeys.starts).toHaveLength(1);
    expect(state.calls.filter((c) => c.fn === "flock_pod_wait").map((c) => c.args)).toEqual([{ p_journey_id: STARTED }]);
    // The journey page shows the waiting card (SpecPods screen 2).
    const waiting = page.getByTestId("pod-waiting");
    await expect(waiting).toContainText("We're finding your buddies");
    await expect(waiting).toContainText("Your pod starts when 3 members are ready. 1 so far.");
    await waiting.getByTestId("pod-leave-waitlist").click();
    await expect(page.getByTestId("pod-waiting")).toHaveCount(0);
    expect(state.calls.some((c) => c.fn === "flock_pod_unwait" && c.args.p_journey_id === STARTED)).toBe(true);
    // A pod that went quiet: offer new buddies, and a way back to read the old one.
    state.pods.journey[STARTED] = { state: "offer", pod_id: POD, waiting: 0, can_wait: true };
    state.pods.pod = pod({ status: "dissolved" });
    await page.reload();
    const offer = page.getByTestId("pod-offer");
    await expect(offer).toContainText("Your buddy pod has closed");
    await expect(offer.getByRole("button", { name: "Find new buddies" })).toBeVisible();
    await offer.getByTestId("pod-read-old").click();
    await expect(page).toHaveURL(new RegExp(`/flock/pods/${POD}$`));
    await expect(page.getByTestId("pod-ended")).toContainText("This pod has closed because it got quiet.");
    await context.close();
  });

  test("not ticked, nothing is sent; at two pods the box can't be ticked", async ({ browser, baseURL }) => {
    const { context, page, state } = await open(browser, baseURL!, { admin: true });
    state.pods.canWait = false;
    await page.goto("/flock/journeys/start");
    await page.getByTestId("pick-bird").locator("[data-bird]", { hasText: "Echo" }).click();
    await page.getByTestId("template-list").locator("[data-template='step-up']").click();
    const optIn = page.getByTestId("pod-opt-in");
    await expect(optIn).toBeDisabled();
    await expect(optIn).toContainText("You're in two buddy pods already, the most at once.");
    await page.getByRole("button", { name: "Start Echo's journey" }).click();
    await expect(page).toHaveURL(new RegExp(`/flock/journeys/${STARTED}$`));
    expect(state.calls.filter((c) => c.fn === "flock_pod_wait")).toHaveLength(0);
    await context.close();
  });

  test("the pod page: members with their stage (none from Just me), the weekly check-in, the pod's feed and Leave pod", async ({ browser, baseURL }) => {
    const { context, page, state } = await open(browser, baseURL!, { admin: true });
    state.pods.pod = pod();
    state.pods.members = members;
    state.pods.feed = [{ post_id: "00000000-0000-4000-8000-0000000091a1", author_id: "00000000-0000-4000-8000-00000000c001", author_name: "Ana", space: "pod",
      body: "Kiwi follows the stick across the perch now. Short sessions really are the trick.", status: "live", created_at: new Date(Date.now() - 86_400_000).toISOString() }];
    await page.goto(`/flock/pods/${POD}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Step up pod");
    await expect(page.getByText("4 members · Great Lakes")).toBeVisible();
    const list = page.getByTestId("pod-members");
    await expect(list.locator("[data-member]")).toHaveCount(4);
    await expect(list.locator("[data-member]").first()).toContainText("You · Echo");
    // One pill each, no progress bar (journeys have no milestones since 1.20a).
    await expect(page.getByRole("progressbar")).toHaveCount(0);
    await expect(list.getByTestId("pod-stage")).toHaveCount(3);
    await expect(list.locator("[data-member]").first().getByTestId("pod-stage")).toHaveText("Working on it");
    await expect(list.locator("[data-member='00000000-0000-4000-8000-00000000c001']").getByTestId("pod-stage")).toHaveText("Happy where we are");
    await expect(list.locator("[data-member='00000000-0000-4000-8000-00000000c003']").getByTestId("pod-stage")).toHaveText("Learned it");
    await expect(list.locator("[data-member='00000000-0000-4000-8000-00000000c003']").getByTestId("pod-stage")).toHaveCSS("color", "rgb(255, 255, 255)");
    const hidden = list.locator("[data-member='00000000-0000-4000-8000-00000000c002']");
    await expect(hidden.getByTestId("stage-private")).toHaveText("Journey kept private");
    await expect(hidden.getByTestId("pod-stage")).toHaveCount(0);
    await expect(page.getByTestId("pod-feed")).toContainText("Kiwi follows the stick across the perch now.");
    await expect(page.getByTestId("pod-feed")).toContainText("Buddy pod");
    const weekly = page.getByTestId("pod-weekly");
    await expect(weekly).toContainText("This week");
    await expect(weekly).toContainText("How did step up go?");
    await weekly.getByTestId("pod-check-in").click();
    await expect(page).toHaveURL(new RegExp(`/flock/pods/${POD}/post$`));
    await expect(page.getByTestId("pod-prompt")).toHaveText("How did step up go?");
    // Posts only to the pod: no "Post to" choice.
    await expect(page.getByTestId("post-to")).toHaveCount(0);
    await page.getByTestId("post-body-input").fill("Echo stepped up from the floor twice today.");
    await page.getByTestId("composer-post").click();
    await expect(page).toHaveURL(new RegExp(`/flock/pods/${POD}$`));
    expect(state.calls.find((c) => c.fn === "flock_pod_post_create")!.args).toMatchObject({ p_pod_id: POD, p_body: "Echo stepped up from the floor twice today.", p_photo_paths: [] });
    await expect(page.getByTestId("pod-feed")).toContainText("Echo stepped up from the floor twice today.");
    await expect(page.getByTestId("pod-weekly")).toHaveCount(0);
    await page.getByTestId("pod-leave").click();
    await expect(page.getByText("The others won't be told. They'll just see one fewer member.", { exact: false })).toBeVisible();
    await page.getByTestId("pod-leave-confirm").click();
    await expect(page).toHaveURL(/\/flock\/pods$/);
    expect(state.calls.some((c) => c.fn === "flock_pod_leave" && c.args.p_pod_id === POD)).toBe(true);
    await context.close();
  });

  test("You finished! (either ending), and a closed pod stays readable with no Keep going card", async ({ browser, baseURL }) => {
    const { context, page, state } = await open(browser, baseURL!, { admin: true });
    state.pods.pod = pod({ my_finished: true });
    state.pods.members = members;
    await page.goto(`/flock/pods/${POD}`);
    const done = page.getByTestId("pod-finished");
    await expect(done).toContainText("You finished!");
    await expect(done).toContainText("Stay in the pod to cheer the others on, or leave whenever you like.");
    await expect(page.getByTestId("pod-keep-going")).toHaveCount(0);
    await done.getByRole("button", { name: "Stay and cheer" }).click();
    await expect(page.getByTestId("pod-finished")).toHaveCount(0);
    expect(state.calls.some((c) => c.fn === "flock_pod_finished_seen")).toBe(true);

    // Everyone has finished or left: the pod is closed, readable, and asks nothing.
    state.pods.pod = pod({ status: "closed" });
    await page.reload();
    await expect(page.getByTestId("pod-ended")).toContainText("This pod has closed. You can still read what everyone shared.");
    await expect(page.getByTestId("pod-members")).toBeVisible();
    await expect(page.getByTestId("pod-keep-going")).toHaveCount(0);
    await expect(page.getByTestId("pod-weekly")).toHaveCount(0);
    await expect(page.getByTestId("pod-post")).toHaveCount(0);
    await expect(page.getByText("Keep going together?")).toHaveCount(0);
    expect(state.calls.some((c) => c.fn === "flock_pod_keep_going")).toBe(false);
    await context.close();
  });

  test("Flock settings → Buddy pods lists your pods; admins manage them (move, dissolve)", async ({ browser, baseURL }) => {
    const { context, page, state } = await open(browser, baseURL!, { admin: true });
    const OTHER = "00000000-0000-4000-8000-0000000090a2";
    const now = new Date().toISOString();
    state.pods.mine = [
      { pod_id: null, journey_id: JOURNEY, kind: "waiting", status: "waiting", template_slug: "recall", template_name: "Recall", region_name: null, member_count: 0, created_at: now },
      { pod_id: POD, journey_id: JOURNEY, kind: "journey", status: "active", template_slug: "step-up", template_name: "Step up", region_name: "Great Lakes", member_count: 4, created_at: now },
    ];
    state.pods.admin = [
      { pod_id: POD, kind: "journey", status: "active", template_slug: "step-up", template_name: "Step up", region_name: "Great Lakes", member_count: 4, last_post_at: null, created_at: now, ended_at: null },
      { pod_id: OTHER, kind: "journey", status: "active", template_slug: "step-up", template_name: "Step up", region_name: null, member_count: 3, last_post_at: null, created_at: now, ended_at: null },
    ];
    state.pods.adminMembers = [{ user_id: "00000000-0000-4000-8000-00000000c001", display_name: "Ana", region_name: "Great Lakes", journey_status: "active", joined_at: now, left_at: null }];
    await page.goto("/flock/you");
    await page.getByText("Buddy pods", { exact: true }).click();
    await expect(page).toHaveURL(/\/flock\/pods$/);
    const mine = page.getByTestId("my-pods");
    await expect(mine.locator("[data-pod-state]")).toHaveCount(2);
    await expect(mine.locator("[data-pod-state='waiting']")).toContainText("Recall pod");
    await expect(mine.locator("[data-pod-state='waiting']")).toContainText("We're finding your buddies");
    await expect(mine.locator("[data-pod-state='active']")).toContainText("4 members · Great Lakes");
    await page.getByTestId("manage-pods").click();
    await expect(page).toHaveURL(/\/admin\/pods$/);
    await expect(page.getByTestId("admin-pod-waits")).toContainText("Step up: 2 waiting");
    const row = page.locator(`[data-pod='${POD}']`);
    await row.getByRole("button", { name: /Step up pod/ }).click();
    await row.getByTestId("admin-pod-move").click();
    await row.locator(`[data-target='${OTHER}']`).click();
    await expect.poll(() => state.calls.find((c) => c.fn === "admin_pod_move")?.args).toEqual({ p_user_id: "00000000-0000-4000-8000-00000000c001", p_from: POD, p_to: OTHER });
    await row.getByTestId("admin-pod-dissolve").click();
    await page.getByTestId("confirm-delete").click();
    await expect.poll(() => state.calls.find((c) => c.fn === "admin_pod_dissolve")?.args).toEqual({ p_pod_id: POD });
    await context.close();
  });
});

test.describe("challenges (admin, phone)", () => {
  const FORAGING = "00000000-0000-4000-8000-0000000097a1";
  const challenge = (over: Record<string, any> = {}) => ({
    challenge_id: FORAGING, kind: "standalone", title: "Foraging week: a new idea every day", description: "A new foraging idea every day for a week.",
    template_slug: null, template_name: null, region_slug: null, region_name: null, state: "open", starts_on: "2026-12-01", ends_on: "2026-12-07", days_left: 4,
    prompts: [
      { position: 1, body: "Paper cup surprise", done: false },
      { position: 2, body: "Shred a cardboard tube", done: false },
      { position: 3, body: "Hide a treat in a basket", done: false },
    ],
    member_count: 63, faces: [{ name: "Ada L.", photo_path: null }, { name: "Cy T.", photo_path: null }],
    joined: false, my_bird_id: null, my_bird_name: null, feature_ok: false, my_journey_id: null,
    done_count: 0, total_count: 3, finished: false, wrap_up: null, pinned_post_id: null, featured_post_ids: [], ...over,
  });

  test("the card on Today and Journeys, joining with a bird, an entry for each prompt, and the celebration", async ({ browser, baseURL }) => {
    const { context, page, state } = await open(browser, baseURL!, { admin: true });
    state.challenges = [challenge()];
    await page.goto("/flock");
    const card = page.getByTestId("challenge-card");
    await expect(card).toHaveCount(1);
    await expect(card).toContainText("Challenge · 4 days left");
    await expect(card.getByTestId("challenge-summary")).toHaveText("Standalone challenge · 3 prompts · 63 members joined");
    await expect(card.getByTestId("challenge-open")).toHaveText("Join the challenge");
    // Only on Everything.
    await page.goto("/flock?space=learn");
    await expect(page.getByTestId("challenge-card")).toHaveCount(0);
    await page.goto("/flock/journeys");
    await expect(page.getByTestId("challenge-card")).toHaveCount(1);
    await expect(page.getByTestId("manage-challenges")).toBeVisible();

    // Join: pick a bird; featuring is off unless the member says yes.
    await page.getByTestId("challenge-open").click();
    await expect(page).toHaveURL(new RegExp(`/flock/challenges/${FORAGING}`));
    await expect(page.getByTestId("challenge-no-entries")).toHaveText("No entries yet. Yours could be the first.");
    const join = page.getByTestId("challenge-join");
    await expect(join.getByTestId("challenge-join-button")).toBeDisabled();
    await join.locator("[data-bird]").first().click();
    await expect(join.getByRole("switch")).toHaveAttribute("aria-checked", "false");
    await join.getByTestId("challenge-join-button").click();
    await expect(page.getByTestId("challenge-progress")).toBeVisible();
    expect(state.calls.find((c) => c.fn === "flock_challenge_join")?.args).toMatchObject({ p_id: FORAGING, p_feature_ok: false });

    // Progress: the checklist with the next prompt, and "Post today's entry".
    const progress = page.getByTestId("challenge-progress");
    await expect(progress.locator("[data-prompt='1']")).toHaveAttribute("data-done", "no");
    await expect(progress).toContainText("2 more after this");
    for (const [n, text] of [[1, "Took her ten seconds."], [2, "Shredded in a minute."], [3, "Found it in the basket."]] as const) {
      await page.getByTestId("challenge-post").click();
      await expect(page).toHaveURL(new RegExp(`/flock/challenges/${FORAGING}/entry\\?prompt=${n}`));
      await expect(page.getByTestId("entry-for")).toContainText(`${n}. `);
      await expect(page.getByTestId("post-to")).toHaveCount(0);
      await expect(page.getByTestId("post-title")).toHaveCount(0);
      await page.getByTestId("post-body-input").fill(text);
      await page.getByTestId("composer-post").click();
      await expect(page).toHaveURL(new RegExp(`/flock/challenges/${FORAGING}`));
      await expect(page.getByTestId("challenge-entries")).toContainText(text);
    }
    expect(state.calls.filter((c) => c.fn === "flock_challenge_entry_create").map((c) => c.args.p_prompt)).toEqual([1, 2, 3]);
    // The last prompt: the celebration, and no more posting.
    await expect(page.getByTestId("challenge-finished")).toContainText("You finished!");
    await expect(page.getByTestId("challenge-finished")).toContainText("Challenge champ");
    await expect(page.getByTestId("challenge-post")).toHaveCount(0);
    await expect(page.getByTestId("challenge-page").getByText(/winner|prize|rank/i)).toHaveCount(0);
    await context.close();
  });

  test("a closed challenge: the feed stays readable, the wrap-up shows, and nobody can join", async ({ browser, baseURL }) => {
    const { context, page, state } = await open(browser, baseURL!, { admin: true });
    state.challenges = [challenge({ state: "closed", days_left: -3, wrap_up: "What a week. Thank you, everyone." })];
    state.challengeEntries = [{ post_id: "00000000-0000-4000-8000-0000000098f1", challenge_id: FORAGING, author_id: "00000000-0000-4000-8000-00000000c001",
      author_name: "Ada L.", author_region: "Great Lakes", author_photo_path: null, author_is_founder: false, space: "challenge", region_slug: null, region_name: null,
      title: null, body: "Mango loved the basket.", photo_count: 0, bird_id: null, bird_name: null, bird_has_photo: false, status: "live", review_note: null,
      created_at: new Date().toISOString(), edited_at: null, is_mine: false, comment_count: 0, great_job: 0, been_there: 0, rooting_for_you: 0, love_this: 0, mine: [], prompt: 3 }];
    await page.goto("/flock");
    await expect(page.getByRole("heading", { level: 1, name: "Feed" })).toBeVisible();
    await expect(page.getByTestId("challenge-card")).toHaveCount(0);
    await page.goto(`/flock/challenges/${FORAGING}`);
    await expect(page.getByTestId("challenge-closed")).toHaveText("This challenge has closed. Its entries stay here to read.");
    await expect(page.getByTestId("challenge-wrap-up")).toContainText("What a week. Thank you, everyone.");
    await expect(page.getByTestId("challenge-join")).toHaveCount(0);
    await expect(page.getByTestId("challenge-entries")).toContainText("Mango loved the basket.");
    await expect(page.getByTestId("entry-prompt")).toHaveText("3. Hide a treat in a basket");
    await context.close();
  });

  test("admin: Journey or Standalone first, prompts one per line, and no food journeys", async ({ browser, baseURL }) => {
    const { context, page, state } = await open(browser, baseURL!, { admin: true });
    await page.goto("/admin/challenges");
    await expect(page.getByTestId("admin-challenges-empty")).toBeVisible();
    await page.getByTestId("new-challenge").click();
    const form = page.getByTestId("challenge-form");
    await expect(form.locator("[data-choice='kind-standalone']")).toHaveAttribute("aria-checked", "true");
    // Journey: the templates, never diet conversion.
    await form.locator("[data-choice='kind-journey']").click();
    await expect(form.getByTestId("challenge-templates").locator("[data-choice='step-up']")).toBeVisible();
    await expect(form.getByTestId("challenge-templates").locator("[data-choice='diet-conversion']")).toHaveCount(0);
    await form.locator("[data-choice='kind-standalone']").click();
    // Scheduling without the basics says what's missing.
    await page.getByRole("button", { name: "Schedule challenge" }).click();
    await expect(page.getByTestId("challenge-error")).toContainText("a title");
    await form.getByTestId("challenge-title").fill("Foraging week: a new idea every day");
    await form.getByTestId("challenge-prompts-input").fill("Paper cup surprise\n\nShred a cardboard tube\n");
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
    await form.getByTestId("challenge-starts").fill(today);
    await form.getByTestId("challenge-ends").fill(today);
    await page.getByRole("button", { name: "Schedule challenge" }).click();
    await expect(page).toHaveURL(/\/admin\/challenges$/);
    expect(state.calls.find((c) => c.fn === "admin_challenge_save")?.args).toMatchObject({
      p_id: null, p_kind: "standalone", p_title: "Foraging week: a new idea every day", p_prompts: ["Paper cup surprise", "Shred a cardboard tube"],
      p_template_slug: null, p_region_slug: null, p_starts_on: today, p_ends_on: today,
    });
    expect(state.calls.find((c) => c.fn === "admin_challenge_schedule")?.args).toEqual({ p_id: "00000000-0000-4000-8000-0000000097aa" });
    await context.close();
  });
});

// ---- Paused and removed members (backlog 2.14) --------------------------------
// The database refuses everything itself (supabase/checks/flock_pause_remove_checks.sql);
// these are the screens that explain it, on a phone and in a desktop window.
// STANDING_SHOTS=<folder> saves a picture of each, to compare with
// docs/flock/mockups/removing-members/.
const PAUSED = { state: "paused", reason: "Three replies to other members this week were unkind. We wrote to you twice about it.", ends_at: new Date(Date.now() + 29.5 * 86_400_000).toISOString() };
const PART = { invoice_id: "in_1", charge_id: "ch_1", subscription_id: "sub_1", plan: "annual", why: "part", amount_cents: 25151, paid_cents: 30000, refunded_cents: 0, currency: "usd",
  paid_at: "2026-10-26T16:00:00Z", days_left: 306, days_total: 365, days_since: 59, first_payment: true };
const REMOVED = { state: "removed", reason: "You offered two conures for sale in the comments on three posts. Selling birds in the Flock leads straight to removal.", since: "2026-12-24T19:10:00Z",
  content_due_at: "2027-06-22T18:10:00Z", content_deleted: false, birds: 3, has_journeys: true, web: { status: "confirmed", was_trial: false, refunds: [PART] }, store: null };
const ALEX = "00000000-0000-4000-8000-00000000a1e8";
const PERSON = { user_id: ALEX, name: "Alex M.", can_act: true, standing: null, shared_journeys: 2, web: true, store: null, gift_until: null, is_founder: false,
  events: [{ id: "00000000-0000-4000-8000-00000000e4e1", title: "Harness training online", starts_at: "2027-01-08T00:00:00Z", going: 12 }] };
const standingShot = async (page: Page, name: string, size: string) => {
  if (process.env.STANDING_SHOTS) await page.screenshot({ path: `${process.env.STANDING_SHOTS}/${name}-${size === "phone" ? "phone" : "desktop"}.png`, fullPage: true });
};

for (const size of ["phone", "desktop-wide"] as const) {
  test.describe(`paused and removed members (2.14, ${size})`, () => {
    test("paused: the banner, and the message on Add, Comment and React; reading and flagging still work", async ({ browser, baseURL }) => {
      const { context, page, state } = await open(browser, baseURL!, { admin: false, membersOpen: true, size });
      state.access = { ...state.access, is_admin: false };
      state.standing = PAUSED;
      const POST = "00000000-0000-4000-8000-0000000071e1";
      state.posts.push({ post_id: POST, author_id: "00000000-0000-4000-8000-00000000f002", author_name: "Alex R.", space: "learn", body: "Echo stepped up today", photo_count: 0, status: "live", created_at: new Date(Date.now() - 60_000).toISOString() });
      await page.goto("/flock");
      const banner = page.getByTestId("paused-banner");
      await expect(banner).toContainText(/You're paused until [A-Z][a-z]+ \d+/);
      await expect(banner).toContainText("Posting, commenting, reacting, RSVPs and voting are off until then.");
      await expect(page.getByText("Echo stepped up today")).toBeVisible();
      await standingShot(page, "07-paused-feed", size);
      const sheet = page.getByTestId("paused-sheet");
      const openAndClose = async (tap: () => Promise<void>) => {
        await tap();
        await expect(sheet).toContainText(PAUSED.reason);
        await page.getByRole("button", { name: "Back to reading" }).click();
        await expect(sheet).toHaveCount(0);
      };
      await openAndClose(() => page.getByTestId("paused-why").click());
      await openAndClose(() => page.locator("[data-flock-add]:visible").first().click());
      await openAndClose(() => page.getByTestId("react-button").first().click());
      await openAndClose(() => page.getByTestId("comment-button").first().click());
      expect(state.calls.some((c) => c.fn === "flock_react" || c.fn === "flock_comment_create")).toBe(false);
      await page.getByTestId("paused-why").click();
      await expect(sheet).toContainText("Your membership and its billing stay the same.");
      await expect(sheet.getByRole("link", { name: "brittany@thekyaproject.com" })).toBeVisible();
      await standingShot(page, "08-paused-why", size);
      await page.getByRole("button", { name: "Back to reading" }).click();
      // The post itself opens to read, with a line in place of the comment box.
      await page.goto(`/flock/post/${POST}`);
      await expect(page.getByTestId("comments")).toBeVisible();
      await expect(page.getByTestId("comment-composer")).toHaveCount(0);
      await expect(page.getByTestId("paused-bar")).toContainText("Read why");
      await context.close();
    });

    test("paused while the page was open: the database's refusal brings up the message", async ({ browser, baseURL }) => {
      const { context, page, state } = await open(browser, baseURL!, { admin: false, membersOpen: true, size });
      state.access = { ...state.access, is_admin: false };
      state.posts.push({ post_id: "00000000-0000-4000-8000-0000000071e2", author_id: "00000000-0000-4000-8000-00000000f002", author_name: "Alex R.", space: "learn", body: "Hello", photo_count: 0, status: "live", created_at: new Date().toISOString() });
      await page.goto("/flock");
      await expect(page.getByTestId("react-button").first()).toBeVisible();
      await expect(page.getByTestId("paused-banner")).toHaveCount(0);
      state.standing = PAUSED;
      await context.route(`${MOCK}/rest/v1/rpc/flock_react`, (route) => route.fulfill({ status: 403, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ code: "42501", message: "flock_paused" }) }));
      await page.getByTestId("react-button").first().click();
      await expect(page.getByTestId("paused-sheet")).toContainText(PAUSED.reason);
      await context.close();
    });

    test("removed: the screen in place of every page, their own journeys, and nothing else asked for", async ({ browser, baseURL }) => {
      const mine = { id: "00000000-0000-4000-8000-0000000074e1", birdName: "Echo", slug: "step-up", done: 0, lastPostedDaysAgo: 2, visibility: "private" };
      const { context, page, state } = await open(browser, baseURL!, { admin: false, membersOpen: true, size, journeys: { tier: "free", seed: [mine] } });
      state.access = { ...state.access, is_admin: false, member_now: false, has_membership: false };
      state.guidelinesAgreed = false;
      state.standing = REMOVED;
      await page.goto("/flock");
      const screen = page.getByTestId("removed-screen");
      await expect(page.getByRole("heading", { name: "You've been removed from the Flock" })).toBeVisible();
      await expect(screen).toContainText(REMOVED.reason);
      await expect(screen).toContainText("will be deleted for good on June 22, 2027, unless the Kya team lets you back in.");
      await expect(screen).toContainText("Your journeys stay with your birds. They're \"Just me\" now");
      await expect(screen).toContainText("We'll refund the part you haven't used, $251.51, to the card you paid with.");
      await expect(page.locator("[data-flock-tab]")).toHaveCount(0);
      expect(state.calls.some((c) => c.fn === "flock_feed")).toBe(false);
      await standingShot(page, "09-removed-website", size);
      for (const path of ["/flock/join", "/flock/agree", "/flock/you/membership", "/flock/library", "/flock/journeys/start"]) {
        await page.goto(path);
        await expect(screen, path).toBeVisible();
      }
      expect(state.calls.filter((c) => c.fn === "flock_note_attempt").map((c) => c.args.p_door)).toContain("join");
      await page.getByRole("button", { name: "Open my journeys" }).click();
      await expect(page).toHaveURL(/\/flock\/journeys$/);
      await expect(page.getByText("Only you and your household can see these.")).toBeVisible();
      await expect(page.getByTestId("removed-journeys").getByRole("link")).toHaveCount(1);
      await standingShot(page, "09c-my-journeys", size);
      await page.getByTestId("removed-journeys").getByRole("link").click();
      await expect(page).toHaveURL(new RegExp(`/flock/journeys/${mine.id}`));
      await expect(page.getByText("Echo").first()).toBeVisible();
      await page.goto("/flock");
      await page.getByRole("button", { name: "Back to my birds" }).click();
      await expect(page).toHaveURL(/\/dashboard/);
      await context.close();
    });

    test("removed: within 14 days, an Apple membership, no journeys and one bird", async ({ browser, baseURL }) => {
      const { context, page, state } = await open(browser, baseURL!, { admin: false, membersOpen: true, size });
      state.standing = { ...REMOVED, web: { status: "confirmed", was_trial: false, refunds: [{ ...PART, why: "full", amount_cents: 30000, days_since: 6 }] } };
      await page.goto("/flock");
      await expect(page.getByTestId("removed-membership")).toContainText("We'll refund your last payment in full, $300.00, to the card you paid with.");
      await standingShot(page, "09b-removed-within-14-days", size);
      state.standing = { ...REMOVED, web: null, store: "apple", birds: 1, has_journeys: false };
      await page.goto("/flock");
      const store = page.getByTestId("removed-store");
      await expect(store).toContainText("Cancel your membership with Apple");
      await expect(store.getByRole("link", { name: "reportaproblem.apple.com" })).toHaveAttribute("href", "https://reportaproblem.apple.com");
      await expect(page.getByText("Your bird is still here")).toBeVisible();
      await expect(page.getByRole("button", { name: "Open my journeys" })).toHaveCount(0);
      await standingShot(page, "10-removed-apple", size);
      await context.close();
    });

    test("a gift code while removed, and a new account with a removed email address", async ({ browser, baseURL }) => {
      const { context, page, state } = await open(browser, baseURL!, { admin: false, membersOpen: true, size });
      state.standing = REMOVED;
      let reason = "removed";
      await context.route(`${MOCK}/rest/v1/rpc/redeem_gift`, (route) => route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify([{ ok: false, reason, plan: null }]) }));
      const redeem = async () => {
        await page.goto("/redeem?code=KYA-TEST-CODE");
        await page.locator("#redeem-code").press("Enter");
      };
      await redeem();
      await expect(page.getByRole("heading", { name: "This gift can't be used on your account" })).toBeVisible();
      await expect(page.getByTestId("gift-refused")).toContainText("The code hasn't been used.");
      await standingShot(page, "11-removed-gift-code", size);
      reason = "email_blocked";
      await redeem();
      await expect(page.getByTestId("email-blocked")).toBeVisible();
      state.standing = { state: "email_blocked", store: null };
      await page.goto("/flock/join");
      await expect(page.getByRole("heading", { name: "This account can't join the Flock" })).toBeVisible();
      await expect(page.getByTestId("email-blocked")).toContainText("You haven't been charged.");
      await expect(page.locator("body")).not.toContainText("removed");
      await standingShot(page, "12-blocked-email", size);
      await context.close();
    });

    test("an admin: the card, the pause and removal forms with their confirm step, and what's sent", async ({ browser, baseURL }) => {
      const { context, page, state } = await open(browser, baseURL!, { admin: true, size });
      state.roster = [{ user_id: ALEX, display_name: "Alex M.", photo_path: null, is_founder: false, is_lead: false, birds: [] }];
      state.person = PERSON;
      let refund: Record<string, any> = PART;
      const sent: string[] = [];
      await context.route("**/_serverFn/**", async (route) => {
        const raw = (route.request().postData() ?? "") + decodeURIComponent(route.request().url());
        const reply = (v: unknown) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ result: v }) });
        if (!raw.includes(ALEX)) return route.continue();
        if (route.request().method() === "GET") return reply({ ok: true, refunds: [refund] });
        sent.push(raw);
        return reply({ ok: true, emailed: true, confirmed: true });
      });
      await page.goto(`/flock/members/${ALEX}`);
      const card = page.getByTestId("standing-admin");
      await expect(card).toContainText("Admins only");
      await standingShot(page, "01-admin-profile", size);
      await page.getByTestId("standing-pause").click();
      const pauseForm = page.getByTestId("standing-form-pause");
      await expect(pauseForm).toContainText("Harness training online, January 7, stays on.");
      await page.getByTestId("standing-review").click();
      await expect(page.getByRole("alert")).toHaveText("Write a reason first. They'll read it.");
      await page.getByTestId("standing-reason-box").fill(PAUSED.reason);
      await standingShot(page, "02-pause-form", size);
      await page.getByTestId("standing-review").click();
      await expect(page.getByTestId("standing-confirm")).toContainText(PAUSED.reason);
      expect(sent).toHaveLength(0);
      await standingShot(page, "03-pause-confirm", size);
      await page.getByTestId("standing-confirm-button").click();
      await expect(page).toHaveURL(/\/admin\/members\?show=paused/);
      expect(sent[0]).toContain(PAUSED.reason);

      await page.goto(`/flock/members/${ALEX}`);
      await page.getByTestId("standing-remove").click();
      const form = page.getByTestId("standing-form-remove");
      await expect(form.getByTestId("standing-refund")).toHaveText("$251.51");
      await expect(form).toContainText("That's the unused part: 306 of 365 days.");
      await expect(form).toContainText("will be canceled, and everyone going (12) will be told.");
      await page.getByTestId("standing-reason-box").fill(REMOVED.reason);
      await page.getByTestId("standing-note-box").fill("Screenshots saved");
      await standingShot(page, "04-remove-form", size);
      await page.getByTestId("standing-review").click();
      await expect(page.getByTestId("standing-confirm")).toContainText("their website membership is canceled as soon as you confirm");
      await standingShot(page, "05-remove-confirm", size);
      await page.getByRole("button", { name: "Go back" }).click();
      await expect(page.getByTestId("standing-reason-box")).toHaveValue(REMOVED.reason);
      await page.getByTestId("standing-review").click();
      await page.getByTestId("standing-confirm-button").click();
      await expect(page).toHaveURL(/\/admin\/members/);
      expect(sent[1]).toContain("Screenshots saved");

      refund = { ...PART, why: "full", amount_cents: 30000, days_since: 6 };
      await page.goto(`/flock/members/${ALEX}`);
      await page.getByTestId("standing-remove").click();
      await expect(form).toContainText("They paid 6 days ago. That's within 14 days of a first payment, so it's the whole payment.");
      await standingShot(page, "04b-remove-form-within-14-days", size);
      // Another admin, or yourself: no card.
      state.person = { ...PERSON, can_act: false };
      await page.goto(`/flock/members/${ALEX}`);
      await expect(page.getByRole("heading", { name: "Alex M." }).first()).toBeVisible();
      await expect(card).toHaveCount(0);
      await context.close();
    });

    test("an admin: the list, the history, letting someone back in, and a deleted account's email", async ({ browser, baseURL }) => {
      const { context, page, state } = await open(browser, baseURL!, { admin: true, size });
      const row = { user_id: ALEX, name: "Alex M.", state: "removed", since: "2026-12-24T19:10:00Z", ends_at: null, reason: REMOVED.reason, note: "Screenshots saved", acted_by_name: "Brittany",
        content_due_at: REMOVED.content_due_at, content_deleted_at: null, store: null, message_emailed: true,
        membership: { status: "confirmed", refunds: [PART], was_trial: false, had_membership: true, last_tried_at: null, customer_id: "cus_1" } };
      state.standingList = [row,
        { ...row, user_id: "00000000-0000-4000-8000-00000000a1e9", name: "Casey L.", note: null, membership: { ...row.membership, status: "pending", refunds: [] } },
        { ...row, user_id: "00000000-0000-4000-8000-00000000a1ea", name: "Sam K.", state: "paused", ends_at: PAUSED.ends_at, content_due_at: null, membership: null }];
      const h = (id: number, action: string, created_at: string, more: Record<string, any> = {}) => ({ id: `00000000-0000-4000-8000-00000000b0${id}`, user_id: ALEX, name: "Alex M.", action, acted_by_name: null, reason: null, note: null, detail: null, created_at, ...more });
      state.standingHistory = [
        h(10, "blocked_attempt", "2026-12-26T14:14:00Z", { detail: { door: "gift" } }),
        h(11, "membership_canceled", "2026-12-24T19:11:00Z", { detail: { refunds: [PART] } }),
        h(12, "removed", "2026-12-24T19:10:00Z", { acted_by_name: "Brittany", reason: REMOVED.reason }),
        h(13, "pause_ended", "2026-12-19T15:02:00Z", { name: "Sam K.", acted_by_name: "Brittany" }),
        h(14, "paused", "2026-12-12T21:40:00Z", { name: null, acted_by_name: "Brittany", reason: PAUSED.reason })];
      const sent: string[] = [];
      await context.route("**/_serverFn/**", async (route) => {
        const raw = route.request().postData() ?? "";
        if (!raw.includes("a1e")) return route.continue();
        sent.push(raw);
        return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ result: { ok: true, emailed: true, confirmed: false } }) });
      });
      await page.goto("/admin/members");
      await expect(page.getByTestId("standing-row")).toHaveCount(2);
      await expect(page.getByTestId("standing-row").first()).toContainText("Refund to send by hand: $251.51.");
      await expect(page.getByTestId("standing-unconfirmed")).toContainText("Casey L. has no access, but could still be charged.");
      await standingShot(page, "06-admin-list", size);
      await page.getByRole("button", { name: "Try again now" }).click();
      await expect(page.getByRole("alert")).toHaveText("Stripe still hasn't confirmed it.");
      await page.getByTestId("standing-email").getByLabel("Email address").fill("other@example.com");
      await page.getByRole("button", { name: "Look it up" }).click();
      await expect(page.getByText("That address isn't blocked.")).toBeVisible();
      await page.getByTestId("standing-email").getByLabel("Email address").fill("gone@example.com");
      await page.getByRole("button", { name: "Look it up" }).click();
      await page.getByTestId("standing-email").getByRole("button", { name: "Let back in" }).click();
      await expect(page.getByText("That address can join the Flock again.")).toBeVisible();
      expect(state.calls.find((c) => c.fn === "admin_flock_let_back_in_email")!.args).toEqual({ p_email: "gone@example.com" });
      await page.getByTestId("standing-row").first().getByRole("button", { name: "Let back in" }).click();
      await page.getByTestId("standing-undo").getByRole("button", { name: "Let back in" }).click();
      await expect(page.getByText("Alex M. can join the Flock again.")).toBeVisible();
      await page.getByRole("button", { name: "Paused · 1" }).click();
      await expect(page.getByTestId("standing-row")).toHaveCount(1);
      await expect(page.getByRole("button", { name: "End the pause" })).toBeVisible();
      await page.getByRole("button", { name: "History" }).click();
      const history = page.getByTestId("standing-history");
      await expect(history.locator("li")).toHaveCount(5);
      await expect(history).toContainText("Alex M. tried to redeem a gift");
      await expect(history).toContainText("Paused (deleted account) for 30 days");
      await standingShot(page, "06b-admin-history", size);
      await context.close();
    });
  });
}

test("agreeing while the database is still a version behind records the version it has (2.14)", async ({ browser, baseURL }) => {
  const { context, page, state } = await open(browser, baseURL!, { admin: true });
  state.guidelinesAgreed = false;
  state.dbGuidelinesVersion = 1;
  await page.goto("/flock/agree");
  await page.getByTestId("walkthrough-next").click();
  await page.getByTestId("walkthrough-next").click();
  await page.getByTestId("walkthrough-agree").click();
  await expect(page).toHaveURL(/\/flock$/);
  expect(state.calls.filter((c) => c.fn === "flock_guideline_agreements.insert").map((c) => c.args.version)).toEqual([2, 1]);
  await context.close();
});

test("let back in: each journey they used to share is theirs to share again (2.14)", async ({ browser, baseURL }) => {
  const mine = { id: "00000000-0000-4000-8000-0000000074e2", birdName: "Echo", slug: "step-up", done: 0, visibility: "private" };
  const { context, page, state, journeys } = await open(browser, baseURL!, { admin: false, membersOpen: true, journeys: { seed: [mine] } });
  state.shareAgain = [{ journey_id: mine.id, bird_name: "Echo", skill: "Step up" }];
  await page.goto("/flock/journeys");
  await expect(page.getByTestId("share-again")).toContainText("Echo · Step up");
  await standingShot(page, "17-share-again", "phone");
  state.shareAgain = [];
  await page.locator(`[data-share-again="${mine.id}"]`).click();
  await expect(page.getByTestId("share-again")).toHaveCount(0);
  expect(journeys.calls.find((c) => c.fn === "journey_set_visibility")!.args).toMatchObject({ p_visibility: "community" });
  await context.close();
});

// The iPhone and Android apps never offer a membership to someone who already
// has one coming, or when we couldn't check. The server's answer is made up
// here (store billing is off everywhere); how it's worked out is in
// npm run test:store-billing. Set HOLD_SHOTS=<folder> to save each screen.
test.describe("Membership in the apps: nothing to buy when a membership is already coming", () => {
  const gift = (starts_at: string | null, current_period_end: string | null) => [{ id: "g1", plan: "annual", status: "active", source: "gift", starts_at, current_period_end, free_until: null }];
  const STARTS = "2027-07-06T04:00:00Z";
  const ENDS = "2028-07-06T04:00:00Z";
  const HOLDS = [
    { hold: { kind: "gift_coming", startsAt: STARTS }, rows: gift(STARTS, ENDS), name: "gift-not-started",
      en: "You have a gift membership, so there's nothing to buy. Your gift time starts on Jul 6, 2027. Want to join before then? Email brittany@thekyaproject.com and we'll help you get in." },
    { hold: { kind: "gift_coming", startsAt: null }, rows: gift(null, null), name: "gift-no-date",
      en: "You have a gift membership, so there's nothing to buy. Email brittany@thekyaproject.com and we'll help you get started." },
    { hold: { kind: "gift_running", until: ENDS }, rows: gift("2026-01-06T05:00:00Z", ENDS), name: "gift-running",
      en: "Your gift membership covers you until Jul 6, 2028, so there's nothing to buy." },
    { hold: { kind: "rescue" }, rows: [], name: "rescue-adopter",
      en: "Your rescue adoption is confirmed, so there's nothing to buy. Email brittany@thekyaproject.com and we'll help you get started." },
    { hold: { kind: "founder" }, rows: [], name: "founder",
      en: "You have a founding spot, so there's nothing to buy here. Email brittany@thekyaproject.com and we'll help you set up your founding membership." },
    { hold: { kind: "unchecked" }, rows: [], name: "couldnt-check",
      en: "We couldn't check your membership just now. Check your connection and try again." },
  ];
  const cors = { "access-control-allow-origin": "*" };

  for (const platform of ["ios", "android"] as const) {
    test(`${platform}: each message, with no plans, prices or buy button`, async ({ browser, baseURL }) => {
      const { context, page, state } = await open(browser, baseURL!, { admin: false, membersOpen: true });
      state.access = { ...state.access, is_admin: false, member_now: false, has_membership: false, agreed: true };
      await context.addInitScript((p) => {
        const fixed: Record<string, unknown> = { isNativePlatform: () => true, getPlatform: () => p, isPluginAvailable: (n: string) => n === "Purchases" };
        const cap = {};
        for (const [k, v] of Object.entries(fixed)) Object.defineProperty(cap, k, { get: () => v, set: () => {}, enumerable: true });
        Object.defineProperty(window, "Capacitor", { get: () => cap, set: () => {}, configurable: true });
      }, platform);
      let now = HOLDS[0];
      let offline = false;
      await context.route(`${MOCK}/rest/v1/entitlements**`, (route) => route.fulfill({ status: 200, contentType: "application/json", headers: cors, body: JSON.stringify(now.rows) }));
      await context.route("**/_serverFn/**", (route) => {
        const asked = decodeURIComponent(route.request().url()) + (route.request().postData() ?? "");
        if (!asked.includes("platform")) return route.continue();
        if (offline) return route.abort();
        return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ result: { enabled: true, sdkKey: null, appUserId: "u", channel: null, hold: now.hold } }) });
      });
      for (now of HOLDS) {
        await page.goto("/flock/you/membership");
        await expect(page.getByTestId(`store-hold-${now.hold.kind}`)).toHaveText(now.en);
        await expect(page.getByTestId("store-buy")).toHaveCount(0);
        await expect(page.locator("[data-testid^='store-plan-']")).toHaveCount(0);
        await expect(page.getByText("Pick your membership")).toHaveCount(0);
        if (now.en.includes("@")) await expect(page.getByRole("link", { name: "brittany@thekyaproject.com" })).toHaveAttribute("href", "mailto:brittany@thekyaproject.com");
        if (process.env.HOLD_SHOTS) await page.screenshot({ path: `${process.env.HOLD_SHOTS}/${platform}-${now.name}.png` });
      }
      // Someone with nothing coming still gets the purchase screen.
      now = { ...HOLDS[4], hold: null as never };
      await page.goto("/flock/you/membership");
      await expect(page.getByTestId("store-buy")).toBeVisible();
      // No answer from the server at all: the "couldn't check" line, nothing to buy.
      offline = true;
      await page.goto("/flock/you/membership");
      await expect(page.getByTestId("store-hold-unchecked")).toBeVisible({ timeout: 20_000 });
      await expect(page.getByTestId("store-buy")).toHaveCount(0);
      await context.close();
    });
  }
});

// Space descriptions, pinned posts and the Start here hint (Jan 2027). The
// database's rules are supabase/checks/flock_post_pins_checks.sql.
// PIN_SHOTS=<folder> also saves the screenshots.
test.describe("spaces: descriptions, pinned posts and the Start here hint", () => {
  const id = (n: number) => `00000000-0000-4000-8000-0000000090${String(n).padStart(2, "0")}`;
  const seed = (state: FlockState) => {
    const add = (n: number, space: string, author_name: string, title: string | null, body: string, hours: number) =>
      state.posts.push({ post_id: id(n), author_id: `00000000-0000-4000-8000-00000000f0${String(n).padStart(2, "0")}`, author_name, space, title, body, status: "live",
        created_at: new Date(Date.now() - hours * 3_600_000).toISOString() });
    add(1, "start", "Kya team", "Welcome to the Flock", "Start with a hello. Tell us who your birds are, and ask us anything.", 400);
    add(2, "start", "Kya team", "How the Flock works", "Three spaces, your chapter, and your journeys. Here's where to find each.", 300);
    add(3, "start", "Priya S.", null, "Hi, I'm Priya from Ann Arbor. Mango is a sun conure who came to us last spring.", 3);
    add(4, "start", "Alex R.", null, "Hello! Kiwi and I are new here.", 2);
    add(5, "learn", "Alex R.", "Recall treats", "What treat works best for recall?", 1);
    add(6, "good", "Priya S.", "Pellets for the rescue", "Our local rescue is low on pellets this month.", 5);
    add(7, "chapter", "Priya S.", null, "Anyone near Ann Arbor?", 6);
  };
  const shot = async (page: Page, name: string) => {
    if (!process.env.PIN_SHOTS) return;
    await page.waitForTimeout(350);
    await page.screenshot({ path: `${process.env.PIN_SHOTS}/${name}.png` });
  };
  const order = (page: Page) => page.locator("[data-post]").evaluateAll((els) => els.map((e) => e.getAttribute("data-post")));
  const LINES = {
    start: ["Start here", "Say hello, introduce your birds, and ask your first questions."],
    learn: ["Flock talk", "Questions, small wins, and everyday life with your birds."],
    good: ["Do good", "Rescue, conservation, and ways to help parrots beyond your own home."],
  } as const;
  const HINT = "New here? Tell us your name and roughly where you live, who your birds are and how they came to you, and what you're hoping to find in the Flock.";

  for (const size of ["phone", "desktop-wide"] as const) {
    test(`an admin pins, hits the limit, unpins one and pins again (${size})`, async ({ browser, baseURL }) => {
      const { context, page, state } = await open(browser, baseURL!, { admin: true, size });
      seed(state);
      // Every space's description under its title, the Feed chip below it; nothing pinned yet.
      for (const [space, [title, line]] of Object.entries(LINES)) {
        await page.goto(`/flock?space=${space}`);
        await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
        await expect(page.getByTestId("space-line")).toHaveText(line);
        const [h, l, c] = await Promise.all([page.getByRole("heading", { level: 1 }), page.getByTestId("space-line"), page.getByTestId("feed-clear")].map((x) => x.boundingBox()));
        expect(h!.y + h!.height).toBeLessThanOrEqual(l!.y + 1);
        expect(l!.y + l!.height).toBeLessThanOrEqual(c!.y + 1);
        await expect(page.locator("[data-post]").first()).toBeVisible();
        await expect(page.getByTestId("post-pinned")).toHaveCount(0);
        await shot(page, `${size}-heading-${space}-no-pins`);
      }
      const menu = async (n: number) => { await page.locator(`[data-post='${id(n)}']`).getByTestId("post-more").click(); return page.getByTestId("options-sheet"); };
      const close = (sheet: Locator) => sheet.locator("[data-action='cancel']").click();

      await page.goto("/flock?space=start");
      let sheet = await menu(1);
      await expect(sheet.locator("[data-action='pin']")).toHaveText("Pin to the top of Start here");
      await shot(page, `${size}-admin-menu-pin`);
      await sheet.locator("[data-action='pin']").click();
      await expect(page.getByTestId("post-pinned")).toHaveText(["Pinned"]);
      await (await menu(2)).locator("[data-action='pin']").click();
      // The latest pin first, then the rest newest first, each once.
      await expect.poll(() => order(page)).toEqual([2, 1, 4, 3].map(id));
      await expect(page.getByTestId("post-pinned")).toHaveCount(2);
      await page.reload();
      await expect.poll(() => order(page)).toEqual([2, 1, 4, 3].map(id));
      await shot(page, `${size}-pinned`);
      sheet = await menu(2);
      await expect(sheet.locator("[data-action='unpin']")).toHaveText("Unpin from Start here");
      await shot(page, `${size}-admin-menu-unpin`);
      await close(sheet);

      // A third: unpin one first.
      await (await menu(3)).locator("[data-action='pin']").click();
      const full = page.getByTestId("pin-limit");
      await expect(page.getByRole("heading", { name: "Unpin a post first" })).toBeVisible();
      await expect(full.getByTestId("pin-now")).toBeDisabled();
      await expect(full.locator("[data-pin]")).toHaveCount(2);
      await shot(page, `${size}-pin-limit`);
      await full.getByRole("button", { name: "Unpin Welcome to the Flock" }).click();
      await expect(full.locator("[data-pin]")).toHaveCount(1);
      await full.getByTestId("pin-now").click();
      await expect.poll(() => order(page)).toEqual([3, 2, 4, 1].map(id));

      // The whole Feed: usual places, no mark, each once. Its menu can still unpin.
      await page.goto("/flock");
      await expect.poll(() => order(page)).toEqual([5, 4, 3, 6, 7, 2, 1].map(id));
      await expect(page.getByTestId("post-pinned")).toHaveCount(0);
      sheet = await menu(3);
      await expect(sheet.locator("[data-action='unpin']")).toBeVisible();
      await close(sheet);
      // A chapter post can't be pinned.
      sheet = await menu(7);
      await expect(sheet.locator("[data-action='flag']")).toBeVisible();
      await expect(sheet.locator("[data-action='pin'], [data-action='unpin']")).toHaveCount(0);
      await close(sheet);
      await context.close();
    });

    test(`a member sees pinned posts and no pin option (${size})`, async ({ browser, baseURL }) => {
      const { context, page, state } = await open(browser, baseURL!, { admin: false, membersOpen: true, size });
      state.access = { ...state.access, member_now: true, has_membership: true, agreed: true, is_admin: false };
      seed(state);
      state.pins.push({ post_id: id(1), space: "start", pinned_at: "2027-01-01T00:00:00Z" });
      await page.goto("/flock?space=start");
      await expect.poll(() => order(page)).toEqual([1, 4, 3, 2].map(id));
      await expect(page.locator(`[data-post='${id(1)}']`).getByTestId("post-pinned")).toHaveText("Pinned");
      await shot(page, `${size}-member-pinned`);
      await page.locator(`[data-post='${id(1)}']`).getByTestId("post-more").click();
      const sheet = page.getByTestId("options-sheet");
      await expect(sheet.locator("[data-action='flag']")).toBeVisible();
      await expect(sheet.locator("[data-action='pin'], [data-action='unpin']")).toHaveCount(0);
      await shot(page, `${size}-member-menu`);
      await sheet.locator("[data-action='cancel']").click();
      // A space with nothing pinned.
      await page.goto("/flock?space=learn");
      await expect.poll(() => order(page)).toEqual([id(5)]);
      await expect(page.getByTestId("pinned-posts")).toHaveCount(0);
      expect(state.calls.some((c) => c.fn.startsWith("admin_flock_p"))).toBe(false);
      await context.close();
    });

    test(`the Start here hint: all of it shows, typing clears it, other spaces keep theirs (${size})`, async ({ browser, baseURL }) => {
      const { context, page, state } = await open(browser, baseURL!, { admin: true, size });
      await page.goto("/flock/post/new?space=start");
      const box = page.getByTestId("post-body-input");
      await expect(box).toHaveAttribute("placeholder", HINT);
      await expect(box).toHaveValue("");
      // Chromium counts the placeholder in scrollHeight, so this is "none of it is cut off".
      expect(await box.evaluate((e) => e.scrollHeight - e.clientHeight)).toBeLessThanOrEqual(0);
      await shot(page, `${size}-hint-start`);
      await expect(page.getByTestId("composer-post")).toBeDisabled();
      for (const name of ["Flock talk", "Do good", "Great Lakes chapter"]) {
        await page.getByTestId("post-to").getByRole("button", { name }).click();
        await expect(box).toHaveAttribute("placeholder", "Ask a question, share what worked, or say hello.");
      }
      await page.getByTestId("post-to").getByRole("button", { name: "Start here" }).click();
      await box.fill("Hi, I'm Brittany.");
      await page.getByTestId("composer-post").click();
      await expect.poll(() => state.calls.find((c) => c.fn === "flock_post_create")?.args.p_body).toBe("Hi, I'm Brittany.");
      await context.close();
    });
  }

  test("a pinned Do good post waiting for review: off the top, still counted, back once approved", async ({ browser, baseURL }) => {
    const { context, page, state } = await open(browser, baseURL!, { admin: true });
    seed(state);
    state.posts.push({ ...state.posts.find((p) => p.post_id === id(6))!, post_id: id(8), title: "Beach cleanup" }, { ...state.posts.find((p) => p.post_id === id(6))!, post_id: id(9), title: "Nest boxes" });
    state.pins.push({ post_id: id(6), space: "good", pinned_at: "2027-01-01T00:00:00Z" }, { post_id: id(8), space: "good", pinned_at: "2027-01-01T01:00:00Z" });
    const waiting = state.posts.find((p) => p.post_id === id(8))!;
    waiting.status = "pending";
    await page.goto("/flock?space=good");
    await expect(page.getByTestId("post-pinned")).toHaveCount(1);
    await page.locator(`[data-post='${id(9)}']`).getByTestId("post-more").click();
    await page.getByTestId("options-sheet").locator("[data-action='pin']").click();
    await expect(page.locator(`[data-pin='${id(8)}']`)).toContainText("Waiting for review");
    await shot(page, "phone-pin-limit-waiting");
    waiting.status = "live";
    await page.goto("/flock?space=good");
    await expect.poll(() => order(page)).toEqual([8, 6, 9].map(id));
    await context.close();
  });

  test("Dutch, and the hint on a small phone", async ({ browser, baseURL }) => {
    const { context, page, state } = await open(browser, baseURL!, { admin: true, locale: "nl-NL" });
    seed(state);
    state.pins.push({ post_id: id(1), space: "start", pinned_at: "2027-01-01T00:00:00Z" });
    await page.goto("/flock?space=start");
    await expect(page.getByTestId("space-line")).toHaveText("Zeg hallo, vertel over je vogels en stel je eerste vragen.");
    await expect(page.getByTestId("post-pinned")).toHaveText("Vastgezet");
    await shot(page, "phone-dutch-pinned");
    for (const width of [390, 360, 320]) {
      await page.setViewportSize({ width, height: 640 });
      await page.goto("/flock/post/new?space=start");
      const box = page.getByTestId("post-body-input");
      await expect(box).toHaveAttribute("placeholder", /^Nieuw hier\?/);
      expect(await box.evaluate((e) => e.scrollHeight - e.clientHeight), `${width}px`).toBeLessThanOrEqual(0);
    }
    await context.close();
  });
});
