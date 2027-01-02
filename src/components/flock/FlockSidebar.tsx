import { useRef, type ReactNode } from "react";
import { Link, useLocation } from "@tanstack/react-router";
import { Bell, Calendar, CalendarDays, Home, Library, MapPin, Plus, Route as RouteIcon, Rows2, Settings, ShieldCheck } from "lucide-react";
import { useTranslation } from "react-i18next";
import { K, SERIF } from "@/components/kya";
import { FlockAvatar } from "@/components/flock/FlockPeople";
import { Badge, SPACE_DOTS } from "@/components/flock/SideMenu";
import { spaceLabel, spaceShortLine } from "@/components/flock/SpacesSheet";
import { rememberMode } from "@/lib/flock";
import { useAvatarUrls, useMyProfile, useRegions } from "@/lib/flockData";
import { menuBadgeText, useMenuCounts } from "@/lib/flockMenuCounts";
import { useUnreadNotifications } from "@/lib/flockModeration";
import { FLOCK_SPACES, chapterName, destForPath, type FlockSpace } from "@/lib/flockNav";

/** The lit item's fill (docs/desktop-audit/DESIGN_SPEC.md, "The sidebar"). */
const ACTIVE_BG = "#d6ebc4";
const ROW_HOVER = "transition-colors hover:bg-white/10";
const FOCUS = "outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#cdeab0]";
const LINE = "rgba(255,255,255,.12)";

/**
 * The Community's permanent sidebar in desktop windows 1280px and wider
 * (backlog CD3, docs/desktop-audit/mockups/Sidebar.dc.html). It replaces the
 * left tab column, the bottom bar, the header's menu tile and the drawer:
 * the wordmark and the Updates bell, a gold Add button (today's Add
 * something), the community guidelines, Feed, the three spaces, Journeys,
 * your chapter, Library, Events, My birds (Home, Sits) and your account.
 * Badges are the drawer's (flock_menu_counts, CR3). FlockShell draws it only
 * while it holds the wide column; CSS shows it only in a desktop window
 * 1280px and wider (styles.css, "the sidebar"), so it never reaches phones,
 * the Duo, iPads or the native apps.
 */
export function FlockSidebar({ onAdd }: { onAdd: (trigger: HTMLElement | null) => void }) {
  const { t } = useTranslation();
  const location = useLocation();
  const addRef = useRef<HTMLButtonElement>(null);
  const { data: me } = useMyProfile();
  const { data: regions } = useRegions();
  const { data: avatars } = useAvatarUrls([me?.photo_path]);
  const { data: counts } = useMenuCounts();
  const { data: unread } = useUnreadNotifications();
  const slug = me?.region_slug && me.region_slug !== "other" ? me.region_slug : null;
  const region = slug ? regions?.find((r) => r.slug === slug) : undefined;
  const name = me?.display_name ?? "";

  const path = location.pathname;
  const search = location.search as { space?: string; tab?: string };
  const onFeed = path === "/flock" || path === "/flock/";
  const space = onFeed && search.space && (FLOCK_SPACES as string[]).includes(search.space) ? (search.space as FlockSpace) : null;
  const dest = destForPath(path);
  const onChapter = path.startsWith("/flock/chapter");
  const lit = {
    guidelines: path.startsWith("/flock/guidelines"),
    feed: onFeed && !space,
    journeys: dest === "journeys",
    chapter: onChapter && search.tab !== "events",
    library: dest === "library",
    events: path.startsWith("/flock/events") || (onChapter && search.tab === "events"),
    account: path.startsWith("/flock/you") && !path.startsWith("/flock/you/notifications"),
  };
  const bell = menuBadgeText(unread ?? 0);
  const care = () => rememberMode("care");

  return (
    <nav
      aria-label={t("flock.nav.aria", "Community")}
      data-testid="flock-sidebar"
      className="flock-sidebar fixed inset-y-0 left-0 z-40 w-[260px] flex-col gap-2.5 overflow-y-auto px-3.5 pb-4 pt-5 text-white"
      style={{ background: K.forest }}
    >
      <div className="flex items-center justify-between px-1.5 pb-1.5">
        <span className="text-[23px] font-[600] tracking-[-0.01em]" style={{ fontFamily: SERIF }}>Kya &amp; Co.</span>
        <Link
          to="/flock/you/notifications"
          data-testid="flock-sidebar-updates"
          aria-label={bell ? t("flock.header.updatesNew", "Updates, new activity") : t("flock.header.updates", "Updates")}
          aria-current={path.startsWith("/flock/you/notifications") ? "page" : undefined}
          className={`relative grid size-[38px] shrink-0 place-items-center rounded-full text-white ${ROW_HOVER} ${FOCUS}`}
          style={{ background: "rgba(255,255,255,.10)" }}
        >
          <Bell className="size-[18px]" strokeWidth={1.8} aria-hidden="true" />
          {bell && (
            <span data-testid="flock-sidebar-updates-badge" aria-hidden="true"
              className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full px-1 text-[10px] font-[600]"
              style={{ background: K.lime, color: K.forest }}>
              {bell}
            </span>
          )}
        </Link>
      </div>

      <button
        ref={addRef}
        type="button"
        data-flock-add
        data-takes-part
        aria-haspopup="dialog"
        onClick={() => onAdd(addRef.current)}
        className={`flex h-[46px] shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full text-[15px] font-[600] transition-[filter] hover:brightness-105 ${FOCUS}`}
        style={{ background: K.gold, color: K.forest }}
      >
        <Plus className="size-[18px]" strokeWidth={2.2} aria-hidden="true" />
        {t("flock.sidebar.add", "Add")}
      </button>

      <Link to="/flock/guidelines" data-sidebar="guidelines" aria-current={lit.guidelines ? "page" : undefined}
        className={`flex items-center gap-2.5 rounded-[12px] border px-3 py-2.5 ${lit.guidelines ? "" : ROW_HOVER} ${FOCUS}`}
        style={lit.guidelines ? { background: ACTIVE_BG, color: K.forest, borderColor: ACTIVE_BG } : { color: "#fff", borderColor: "rgba(205,234,176,.45)" }}>
        <ShieldCheck className="size-[18px] shrink-0" strokeWidth={1.8} aria-hidden="true" />
        <span className="flex min-w-0 flex-col">
          <span className="text-[14px] font-[600]">{t("flock.guidelines.title", "Community guidelines")}</span>
          <span className="text-[11.5px]" style={{ color: lit.guidelines ? K.forest : K.paleGreen }}>{t("flock.menu.guidelinesLine", "How we take care of each other")}</span>
        </span>
      </Link>

      <Item to="/flock" id="feed" on={lit.feed} icon={<Rows2 />} label={t("flock.nav.feed", "Feed")} exact />

      <div className="flex flex-col gap-0.5 rounded-[14px] px-3 pb-1.5 pt-2.5" style={{ background: "rgba(255,255,255,.06)" }}>
        <span className="pb-1 text-[11px] font-[600] uppercase tracking-[0.08em]" style={{ color: K.teal }}>{t("flock.menu.spaces", "Spaces")}</span>
        {FLOCK_SPACES.map((s) => {
          const on = space === s;
          return (
            <Link key={s} to="/flock" search={{ space: s }} data-sidebar-space={s} aria-current={on ? "page" : undefined}
              className={`flex items-center gap-2.5 rounded-[8px] px-1.5 py-1.5 ${on ? "" : ROW_HOVER} ${FOCUS}`}
              style={on ? { background: ACTIVE_BG, color: K.forest } : { color: "#fff" }}>
              <span aria-hidden="true" className="size-[7px] shrink-0 rounded-full" style={{ background: SPACE_DOTS[s] }} />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className={`text-[14px] ${on ? "font-[600]" : ""}`}>{spaceLabel(t, s)}</span>
                <span className="text-[11.5px]" style={{ color: on ? K.forest : K.paleGreen }}>{spaceShortLine(t, s)}</span>
              </span>
              <Badge n={counts?.[s]} id={s} />
            </Link>
          );
        })}
      </div>

      <Item to="/flock/journeys" id="journeys" on={lit.journeys} icon={<RouteIcon />} label={t("flock.nav.journeys", "Journeys")} badge={counts?.journeys} />
      {region && (
        <Item to="/flock/chapter" id="chapter" on={lit.chapter} icon={<MapPin />} exact
          label={t("flock.events.chapterLine", "{{name}} chapter", { name: chapterName(t, region.name) })} badge={counts?.chapter} />
      )}
      <Item to="/flock/library" id="library" on={lit.library} icon={<Library />} label={t("flock.nav.library", "Library")} />
      <Item to={slug ? "/flock/chapter" : "/flock/events"} search={slug ? { tab: "events" } : undefined} id="events" on={lit.events}
        icon={<CalendarDays />} label={t("flock.chapter.events", "Events")} />

      <div aria-hidden="true" className="mx-1.5 my-1 h-px shrink-0" style={{ background: LINE }} />
      <span className="px-3 text-[11px] font-[600] uppercase tracking-[0.08em]" style={{ color: K.teal }}>{t("flock.nav.care", "My birds")}</span>
      <Link to="/dashboard" onClick={care} data-sidebar="home"
        className={`flex items-center gap-3 rounded-[10px] px-3 py-2 text-[14.5px] text-white ${ROW_HOVER} ${FOCUS}`}>
        <Home className="size-[17px] shrink-0" strokeWidth={1.8} aria-hidden="true" />
        {t("flock.menu.home", "Home")}
      </Link>
      <Link to="/sits" onClick={care} data-sidebar="sits"
        className={`flex items-center gap-3 rounded-[10px] px-3 py-2 text-[14.5px] text-white ${ROW_HOVER} ${FOCUS}`}>
        <Calendar className="size-[17px] shrink-0" strokeWidth={1.8} aria-hidden="true" />
        {t("flock.menu.sits", "Sits")}
      </Link>

      <div className="flex-1" />

      <Link to="/flock/you" activeOptions={{ exact: true }} data-sidebar="account" aria-current={lit.account ? "page" : undefined}
        className={`flex shrink-0 items-center gap-2.5 rounded-[12px] border-t p-2 ${lit.account ? "" : ROW_HOVER} ${FOCUS}`}
        style={lit.account ? { background: ACTIVE_BG, color: K.forest, borderColor: "transparent" } : { color: "#fff", borderColor: LINE }}>
        <FlockAvatar name={name || "?"} url={me?.photo_path ? avatars?.get(me.photo_path) : null} size={36} ring={lit.account ? K.forest : "#fff"} />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-[14px] font-[600]">{name}</span>
          <span className="text-[11.5px]" style={{ color: lit.account ? K.forest : K.paleGreen }}>{t("flock.sidebar.accountLine", "Profile, membership, settings")}</span>
        </span>
        <Settings className="size-[18px] shrink-0" strokeWidth={1.8} aria-hidden="true" />
      </Link>
    </nav>
  );
}

/** One of the main rows: icon, name and, for Journeys and your chapter, the
 *  drawer's unread badge. Lit with the lime-light fill and forest text. The
 *  router marks a link it counts as active "page" itself, so `exact` keeps
 *  that inside `on` (Feed only with no space, your chapter only on its first
 *  tab). */
function Item({ to, search, id, on, icon, label, badge, exact }: {
  to: string; search?: Record<string, string>; id: string; on: boolean; icon: ReactNode; label: string; badge?: number; exact?: boolean;
}) {
  return (
    <Link to={to} search={search} activeOptions={exact ? { exact: true } : undefined}
      data-sidebar={id} aria-current={on ? "page" : undefined}
      className={`flex shrink-0 items-center gap-3 rounded-[12px] px-3 py-[11px] text-[15px] font-[500] ${on ? "" : ROW_HOVER} ${FOCUS}`}
      style={on ? { background: ACTIVE_BG, color: K.forest } : { color: "#fff" }}>
      <span aria-hidden="true" className="grid shrink-0 place-items-center [&>svg]:size-[18px] [&>svg]:stroke-[1.8]">{icon}</span>
      <span className="min-w-0 flex-1 truncate">{label}</span>
      <Badge n={badge} id={id} />
    </Link>
  );
}
