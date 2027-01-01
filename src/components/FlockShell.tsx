import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Link, useLocation } from "@tanstack/react-router";
import { Plus, Menu, Bell } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { K, KyaHeading, KyaSheetDesk, SERIF } from "@/components/kya";
import { RAIL_TAB_CLASS, RAIL_TAB_OFF_STYLE, RAIL_TAB_ON_STYLE, useDuoRail, useTabFit, useWideRail } from "@/components/DuoRail";
import { AddSheet } from "@/components/flock/AddSheet";
import { SideMenu } from "@/components/flock/SideMenu";
import { FlockSidebar } from "@/components/flock/FlockSidebar";
import { BirdsIcon, FeedIcon, JourneysIcon, LibraryIcon, NAV_ICON_ON_GREEN, type NavIconProps } from "@/components/flock/NavIcons";
import { rememberMode } from "@/lib/flock";
import { useDesktopLayout } from "@/lib/duo";
import { trackFlockActive } from "@/lib/flockAnalytics";
import { menuHasNews, useMenuCounts } from "@/lib/flockMenuCounts";
import { useUnreadNotifications } from "@/lib/flockModeration";
import { noteDialogTrigger } from "@/lib/flockDialogReturn";
import { FLOCK_BAR, FLOCK_DESTS, destForPath, isFlockDialogPath, isFlockFullScreenPath, isFlockOnboardingPath, isFlockReadingPath, type FlockDest } from "@/lib/flockNav";

// The Community's own chrome (the Flock; admins only until launch, the /flock
// route guard keeps everyone else out). Five items in the same order
// everywhere (backlog CR1): Feed, Journeys, the gold Add something button,
// Library, then My birds, which goes back to care from the slot the Community
// button holds on the care tab bar. Chapter is in the side menu (CR2).
//   - Phones: a bottom bar, same height, border and safe area as OwnerTabBar.
//   - iPhone Duo sideways (lib/duo.ts): the authenticated layout keeps its side
//     column and leaves an empty tab group in it (DuoRail `tabs`); the tabs are
//     sent there, looking exactly like the care tabs.
//   - 1024px and wider with no Duo column: the same column (DuoRail's wide
//     column, drawn by the authenticated layout while this shell claims it).
//     On the right as before, except in a desktop window (backlog CD2), where
//     it's on the left with the menu button at the top and the header has no
//     menu tile.
//   - A desktop window 1280px and wider (backlog CD3): the permanent sidebar
//     (flock/FlockSidebar.tsx) instead of the column, and the header keeps
//     only its title (the wordmark and bell are in the sidebar).
//   - The tasks (writing a post, Post an update, starting a journey) are full
//     screens with no nav, except in a desktop window (backlog CD5), where they
//     open as a centered dialog (flock/DeskTask.tsx) over the dimmed column or
//     sidebar.

const ICONS: Record<FlockDest, (props: NavIconProps) => ReactNode> = {
  feed: FeedIcon,
  journeys: JourneysIcon,
  library: LibraryIcon,
  care: BirdsIcon,
};

const DEST_TO = Object.fromEntries(FLOCK_DESTS.map((d) => [d.key, d.to])) as Record<FlockDest, string>;
/** The router marks an active link "page" itself, and every Community path
 *  starts with /flock, so Feed matches /flock exactly (any ?space=); which
 *  tab is lit elsewhere is destForPath's call. */
const activeFor = (key: FlockDest) => (key === "feed" ? { exact: true, includeSearch: false } : undefined);

export function flockDestLabel(t: TFunction, key: FlockDest): string {
  switch (key) {
    case "feed": return t("flock.nav.feed", "Feed");
    case "journeys": return t("flock.nav.journeys", "Journeys");
    case "library": return t("flock.nav.library", "Library");
    case "care": return t("flock.nav.care", "My birds");
  }
}

type AddApi = { open: (trigger: HTMLElement | null) => void };
const AddContext = createContext<AddApi | null>(null);
/** Opens the side menu (CR2) from the header's menu tile. */
const MenuContext = createContext<AddApi | null>(null);

/** The raised gold plus: opens Add something. A button, never lit. */
function AddButton({ column }: { column?: boolean }) {
  const { t } = useTranslation();
  const add = useContext(AddContext);
  const ref = useRef<HTMLButtonElement>(null);
  const circle = (
    <span
      className={`grid shrink-0 place-items-center rounded-full ${column ? "size-[52px]" : "size-14 border-4 border-white"}`}
      style={{ background: K.gold, color: K.forest, boxShadow: column ? undefined : "0 4px 12px rgba(15,30,24,.18)" }}
    >
      <Plus className="size-6" strokeWidth={2.6} aria-hidden="true" />
    </span>
  );
  return (
    <button
      ref={ref}
      type="button"
      data-flock-add
      data-takes-part
      aria-label={t("flock.nav.add", "Add something")}
      aria-haspopup="dialog"
      onClick={() => add?.open(ref.current)}
      className={column ? `${RAIL_TAB_CLASS} justify-center` : "flex flex-1 justify-center active:scale-95"}
      style={column ? RAIL_TAB_OFF_STYLE : undefined}
    >
      {column ? circle : <span className="-mt-[22px]">{circle}</span>}
    </button>
  );
}

/** Phone: fixed bottom bar. */
function FlockTabBar({ current }: { current: FlockDest | null }) {
  const { t } = useTranslation();
  return (
    <nav
      aria-label={t("flock.nav.aria", "Community")}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[#d5dfd5] bg-white pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <div className="mx-auto flex max-w-md items-stretch justify-around">
        {FLOCK_BAR.map((key) => {
          if (key === "add") return <AddButton key={key} />;
          const on = key === current;
          const Icon = ICONS[key];
          return (
            <Link
              key={key}
              to={DEST_TO[key]}
              activeOptions={activeFor(key)}
              data-flock-tab={key}
              onClick={key === "care" ? () => rememberMode("care") : undefined}
              aria-current={on ? "page" : undefined}
              className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] transition-colors ${
                on ? "font-bold text-[#1a3d2e]" : "font-medium text-[#5f5e5a]"
              }`}
            >
              <Icon className="size-6" selected={on} />
              {flockDestLabel(t, key)}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

/** The column's tabs, in the Duo column's look (shared classes from DuoRail). */
function ColumnTabs({ current }: { current: FlockDest | null }) {
  const { t } = useTranslation();
  return (
    <>
      {FLOCK_BAR.map((key) => {
        if (key === "add") return <AddButton key={key} column />;
        const on = key === current;
        const Icon = ICONS[key];
        return (
          <Link
            key={key}
            to={DEST_TO[key]}
            activeOptions={activeFor(key)}
            data-flock-tab={key}
            onClick={key === "care" ? () => rememberMode("care") : undefined}
            aria-current={on ? "page" : undefined}
            className={`${RAIL_TAB_CLASS} ${on ? "font-bold" : "font-medium"}`}
            style={on ? RAIL_TAB_ON_STYLE : RAIL_TAB_OFF_STYLE}
          >
            <Icon className="size-[26px] shrink-0" selected={on} fill={NAV_ICON_ON_GREEN} />
            <span className="duo-rail-tab-label">{flockDestLabel(t, key)}</span>
          </Link>
        );
      })}
    </>
  );
}

/** Into the Duo column's empty tab group, sized the way the care tabs are. */
function DuoColumnTabs({ slot, current }: { slot: HTMLElement; current: FlockDest | null }) {
  const ref = useMemo(() => ({ current: slot as HTMLDivElement | null }), [slot]);
  const fit = useTabFit(ref, FLOCK_BAR.length);
  useLayoutEffect(() => { slot.dataset.fit = fit; }, [slot, fit]);
  return createPortal(<ColumnTabs current={current} />, slot);
}

/** Into the wide column (1024px and wider, no Duo column): the menu button
 *  at the top, which only desktop windows show, and the tabs. */
function WideColumnTabs({ top, tabs, current }: { top: HTMLElement | null; tabs: HTMLElement; current: FlockDest | null }) {
  return (
    <>
      {top && createPortal(<MenuButton column />, top)}
      {createPortal(<ColumnTabs current={current} />, tabs)}
    </>
  );
}

/** Frame for every Community screen: nav for the current layout, room for it,
 *  the Add something sheet the center button opens and the side menu the
 *  header's menu tile opens. */
export function FlockShell({ children }: { children: ReactNode }) {
  const pathname = useLocation({ select: (l) => l.pathname });
  const current = destForPath(pathname);
  const onboarding = isFlockOnboardingPath(pathname) || isFlockFullScreenPath(pathname);
  const rail = useDuoRail();
  const wide = useWideRail();
  const desktop = useDesktopLayout();
  const claimWide = wide?.claim;
  // A task in a desktop window is a dialog over the page, so the column or
  // sidebar stays behind it (CD5); the screens you read (a post and its
  // comments, who reacted) keep it beside them (CD8). Everywhere else tasks
  // keep their own screen.
  const chromeless = onboarding && !(desktop && (isFlockDialogPath(pathname) || isFlockReadingPath(pathname)));
  useLayoutEffect(() => {
    if (!claimWide) return;
    claimWide(!chromeless);
    return () => claimWide(false);
  }, [claimWide, chromeless]);
  const [addOpen, setAddOpen] = useState(false);
  const trigger = useRef<HTMLElement | null>(null);
  const api = useMemo<AddApi>(() => ({ open: (el) => { trigger.current = el; setAddOpen(true); } }), []);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuTrigger = useRef<HTMLElement | null>(null);
  const menuApi = useMemo<AddApi>(() => ({ open: (el) => { menuTrigger.current = el; setMenuOpen(true); } }), []);
  const closeMenu = useCallback(() => {
    setMenuOpen(false);
    // Back to the tile that opened it, as a dialog should.
    requestAnimationFrame(() => menuTrigger.current?.focus());
  }, []);
  // A new screen closes the sheet and the menu.
  useEffect(() => { setAddOpen(false); setMenuOpen(false); }, [pathname]);
  // Daily active member (flock_active): only the first Flock screen of the
  // day sends, and only for a member or admin (src/lib/flockAnalytics.ts).
  useEffect(() => { trackFlockActive(); }, [pathname]);
  // Desktop windows: note what opens a task dialog, so closing it can put
  // focus back there (lib/flockDialogReturn.ts).
  useEffect(() => {
    if (!desktop) return;
    const note = (e: Event) => noteDialogTrigger(e.target instanceof Element ? e.target : null, window.location.pathname + window.location.search);
    const onKey = (e: KeyboardEvent) => { if (e.key === "Enter" || e.key === " ") note(e); };
    document.addEventListener("click", note, true);
    document.addEventListener("keydown", onKey, true);
    return () => { document.removeEventListener("click", note, true); document.removeEventListener("keydown", onKey, true); };
  }, [desktop]);

  return (
    <KyaSheetDesk.Provider value={true}>
    <AddContext.Provider value={api}>
      <MenuContext.Provider value={menuApi}>
        <div className={`flock-shell min-h-screen ${onboarding ? "" : "pb-nav"} ${rail || onboarding ? "" : "lg:pb-10"}`} style={{ background: K.mist, color: K.forest }}>
          {children}
          {chromeless ? null : rail
            ? rail.tabs && <DuoColumnTabs slot={rail.tabs} current={current} />
            : (
              <>
                <FlockTabBar current={current} />
                {wide?.tabs && <WideColumnTabs top={wide.top} tabs={wide.tabs} current={current} />}
                {/* 1280px and wider in a desktop window, the sidebar takes the
                    column's place (CD3); it needs the same claim. Only in the
                    page there, so phones never carry a hidden copy; CSS draws
                    it (styles.css, "the sidebar"). */}
                {wide?.tabs && desktop === "sidebar" && <FlockSidebar onAdd={api.open} />}
              </>
            )}
        </div>
        {addOpen && (
          <AddSheet
            onClose={() => {
              setAddOpen(false);
              // Back to the button that opened it, as a dialog should.
              requestAnimationFrame(() => trigger.current?.focus());
            }}
          />
        )}
        {menuOpen && <SideMenu onClose={closeMenu} />}
      </MenuContext.Provider>
    </AddContext.Provider>
    </KyaSheetDesk.Provider>
  );
}

/** The header's menu tile: opens the side menu (CR2), with a lime dot while
 *  anything in it has a badge (CR3). In a desktop window it's at the top of
 *  the column instead (`column`, CD2), and the header doesn't show one. */
function MenuButton({ column }: { column?: boolean }) {
  const { t } = useTranslation();
  const menu = useContext(MenuContext);
  const ref = useRef<HTMLButtonElement>(null);
  const { data: counts } = useMenuCounts();
  const dot = menuHasNews(counts);
  return (
    <button
      ref={ref}
      type="button"
      data-testid={column ? "flock-column-menu-button" : "flock-menu-button"}
      aria-label={dot ? t("flock.header.menuNew", "Menu, new activity") : t("flock.header.menu", "Menu")}
      aria-haspopup="dialog"
      onClick={() => menu?.open(ref.current)}
      className={column
        ? "relative hidden size-[52px] shrink-0 place-items-center rounded-[14px] text-white active:scale-95 desk:grid"
        : "relative grid size-[52px] shrink-0 place-items-center rounded-[16px] text-white active:scale-95 desk:hidden"}
      style={{ background: column ? K.forest : "rgba(255,255,255,.14)" }}
    >
      <Menu className={column ? "size-[22px]" : "size-[26px]"} strokeWidth={2.3} aria-hidden="true" />
      {dot && (
        <span data-testid={column ? "flock-column-menu-dot" : "flock-menu-dot"} aria-hidden="true" className="absolute right-[9px] top-[9px] size-2.5 rounded-full"
          style={{ background: K.lime, boxShadow: `0 0 0 2px ${K.forest}` }} />
      )}
    </button>
  );
}

/** FlockBody for a page that uses the whole desktop frame (Journeys, CD6,
 *  mockup Journeys.dc.html): in a desktop window the content sits on the mist
 *  under a `FlockHeader wide` band, overlapping it, 640px wide and 1000px at
 *  1280px and wider (the Feed's two columns together). Everywhere else it's
 *  FlockBody, class for class. */
export function FlockWideBody({ children }: { children: ReactNode }) {
  return (
    <main
      className="relative mx-auto -mt-[26px] flex min-h-[40vh] max-w-md flex-col gap-4 rounded-t-[26px] px-4 pb-6 pt-5 lg:max-w-2xl desk:max-w-[704px]! desk:px-8! desk-wide:max-w-[1064px]! desk:-mt-10! desk:rounded-none! desk:bg-transparent! desk:pb-12! desk:pt-0!"
      style={{ background: K.mist }}
    >
      {children}
    </main>
  );
}

/** Updates: Community notifications, with a lime dot while any are unread. */
function UpdatesBell() {
  const { t } = useTranslation();
  const { data: unread } = useUnreadNotifications();
  const dot = (unread ?? 0) > 0;
  return (
    <Link
      to="/flock/you/notifications"
      data-testid="flock-updates"
      aria-label={dot ? t("flock.header.updatesNew", "Updates, new activity") : t("flock.header.updates", "Updates")}
      className="relative grid size-11 shrink-0 place-items-center rounded-full text-white active:scale-95"
      style={{ background: "rgba(255,255,255,.12)" }}
    >
      <Bell className="size-5" strokeWidth={1.8} aria-hidden="true" />
      {dot && (
        <span data-testid="flock-updates-dot" aria-hidden="true" className="absolute right-[9px] top-[9px] size-2.5 rounded-full"
          style={{ background: K.lime, boxShadow: `0 0 0 2px ${K.forest}` }} />
      )}
    </Link>
  );
}

/** The Feed's desktop frame (backlog CD4, mockup Main.dc.html): a 640px feed
 *  column, and at 1280px and wider a 328px right-hand column beside it, 32px
 *  apart. The header's title lines up with the same edges. Widths are content
 *  plus the 32px padding each side. `!` because these meet the `lg:` widths,
 *  which iPads held sideways keep. */
const DESK_FRAME = "desk:max-w-[704px]! desk:px-8! desk-wide:max-w-[1064px]!";

/** Every Community screen's forest header: the menu tile and the Kya & Co.
 *  wordmark on the left, the Updates bell on the right, the title below and
 *  an optional line under it. With the sidebar (CD3) the top row is hidden
 *  (styles.css, "the sidebar"). `wide` (the Feed, CD4): in a desktop window
 *  the band is taller, the title larger, and both line up with the Feed's
 *  columns; everywhere else it's unchanged. */
export function FlockHeader({ title, line, wide }: { title: ReactNode; line?: ReactNode; wide?: boolean }) {
  return (
    <header className="text-white" style={{ background: K.forest }}>
      <div className={`mx-auto max-w-md px-4 pb-[46px] pt-[calc(env(safe-area-inset-top)+18px)] lg:max-w-2xl ${wide ? `${DESK_FRAME} desk:pb-16! desk:pt-[30px]!` : ""}`}>
        <div className="flock-header-top flex items-center gap-3">
          <MenuButton />
          <span className="min-w-0 flex-1 truncate text-[21px] font-[700] text-white" style={{ fontFamily: SERIF }}>Kya &amp; Co.</span>
          <UpdatesBell />
        </div>
        <div className={`mt-3 px-1 ${wide ? "desk:px-0!" : ""}`}>
          <KyaHeading as="h1" size={30} className={`truncate text-white ${wide ? "desk:text-[36px]! desk:tracking-[-0.015em]" : ""}`}>{title}</KyaHeading>
          {line && <p className="m-0 mt-2 text-[15px] leading-[1.5]" style={{ color: K.paleGreen }}>{line}</p>}
        </div>
      </div>
    </header>
  );
}

/** The mist body under the header, with the rounded top the care screens use.
 *  `wide` (the Feed, CD4): in a desktop window the content sits in a 640px
 *  column that overlaps the header band, with `aside` (the right-hand
 *  column) beside it at 1280px and wider. Elsewhere the column wrapper is
 *  `display: contents`, so the layout is exactly as without it. */
export function FlockBody({ children, wide, aside }: { children: ReactNode; wide?: boolean; aside?: ReactNode }) {
  const base = "relative mx-auto -mt-[26px] flex min-h-[40vh] max-w-md flex-col gap-4 rounded-t-[26px] px-4 pb-6 pt-5 lg:max-w-2xl";
  if (!wide) {
    return (
      <main className={base} style={{ background: K.mist }}>
        {children}
      </main>
    );
  }
  return (
    <main className={`${base} ${DESK_FRAME} desk:-mt-10! desk:flex-row desk:items-start desk:gap-8! desk:rounded-none! desk:bg-transparent! desk:pb-12! desk:pt-0!`}
      style={{ background: K.mist }}>
      <div className="contents desk:flex desk:w-full desk:min-w-0 desk:max-w-[640px] desk:flex-1 desk:flex-col desk:gap-[14px]" data-testid="flock-feed-column">
        {children}
      </div>
      {aside && (
        <aside className="hidden w-[328px] shrink-0 flex-col gap-[14px] desk-wide:flex" data-testid="flock-feed-aside">
          {aside}
        </aside>
      )}
    </main>
  );
}
