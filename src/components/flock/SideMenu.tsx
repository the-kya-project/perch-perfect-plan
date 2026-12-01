import { useEffect, useId, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Link, useLocation } from "@tanstack/react-router";
import { Bell, Calendar, CalendarDays, Home, MapPin, Route as RouteIcon, Rows2, Settings, ShieldCheck, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { K, SERIF, isTopmostDialog } from "@/components/kya";
import { FlockAvatar } from "@/components/flock/FlockPeople";
import { spaceLabel } from "@/components/flock/SpacesSheet";
import { rememberMode } from "@/lib/flock";
import { useAvatarUrls, useMyProfile, useRegions } from "@/lib/flockData";
import { menuBadgeText, useMenuCounts } from "@/lib/flockMenuCounts";
import { FLOCK_SPACES, chapterName, type FlockSpace } from "@/lib/flockNav";

/** Each space's dot (spec, "Space dots"). */
export const SPACE_DOTS: Record<FlockSpace, string> = { start: K.lime, learn: K.gold, good: K.teal };

export function menuSpaceLine(t: TFunction, s: FlockSpace): string {
  switch (s) {
    case "start": return t("flock.menu.startLine", "Introductions and first questions");
    case "learn": return t("flock.space.learnLine", "Questions, wins, and everyday life with your bird");
    case "good": return t("flock.menu.goodLine", "Rescue, conservation, ways to help");
  }
}

const FOCUSABLE = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';
/** How far a leftward drag has to go before the drawer closes. */
const SWIPE_CLOSE_PX = 70;
const ROW_HOVER = "transition-colors hover:bg-white/10";
const TILE_BG = "rgba(255,255,255,.08)";
const LINE = "rgba(255,255,255,.14)";

/** An unread badge (CR3): a lime pill with the count; nothing at zero, "9+"
 *  past nine. */
export function Badge({ n, id }: { n: number | undefined; id: string }) {
  const { t } = useTranslation();
  const text = menuBadgeText(n ?? 0);
  if (!text) return null;
  return (
    <span data-menu-badge={id} className="shrink-0 rounded-[10px] px-2 py-px text-[12px] font-[700]" style={{ background: K.lime, color: K.forest }}>
      <span aria-hidden="true">{text}</span>
      <span className="sr-only">{t("flock.menu.newCount", "{{n}} new", { n: text })}</span>
    </span>
  );
}

function Eyebrow({ children }: { children: ReactNode }) {
  return <div className="px-2.5 text-[12px] font-[700] uppercase tracking-[.1em]" style={{ color: K.teal }}>{children}</div>;
}

/**
 * The Community's side menu (backlog CR2, mockup Final-02-Menu), from the
 * header's menu tile: a forest drawer from the left with, in this order, the
 * community guidelines, Feed, the three spaces, the Journeys / chapter /
 * Events tiles, My birds (Home, Sits) and your account. The spaces, Journeys
 * and your chapter show what's new since you last opened them (CR3).
 * A real dialog: focus moves in and wraps, Escape, a tap on the dimmed page
 * and a swipe left close it, and FlockShell puts focus back on the menu tile.
 * Picking anything navigates; FlockShell closes it on the new screen.
 */
export function SideMenu({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const location = useLocation();
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const [dragX, setDragX] = useState(0);
  const drag = useRef<{ startX: number; startY: number; pointerId: number; horizontal: boolean | null } | null>(null);
  const { data: me } = useMyProfile();
  const { data: regions } = useRegions();
  const { data: avatars } = useAvatarUrls([me?.photo_path]);
  const slug = me?.region_slug && me.region_slug !== "other" ? me.region_slug : null;
  const region = slug ? regions?.find((r) => r.slug === slug) : undefined;
  const name = me?.display_name ?? "";
  const { data: counts, refetch } = useMenuCounts();
  // Fresh counts each time the drawer opens.
  useEffect(() => { void refetch(); }, [refetch]);

  const onFeed = location.pathname === "/flock" || location.pathname === "/flock/";
  const space = onFeed ? (location.search as { space?: string }).space : undefined;
  const selected: "feed" | FlockSpace | null = !onFeed ? null : space && (FLOCK_SPACES as string[]).includes(space) ? (space as FlockSpace) : "feed";

  useEffect(() => {
    const dialog = dialogRef.current;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (!isTopmostDialog(dialogRef.current)) return;
      if (e.key === "Escape") { e.preventDefault(); onClose(); return; }
      if (e.key !== "Tab" || !dialog) return;
      const items = Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || !dialog.contains(active))) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (active === last || !dialog.contains(active))) { e.preventDefault(); first.focus(); }
    };
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [onClose]);

  // Swipe left to close. Vertical drags scroll the menu as usual.
  const onPointerDown = (e: ReactPointerEvent) => {
    if (e.pointerType === "mouse") return;
    drag.current = { startX: e.clientX, startY: e.clientY, pointerId: e.pointerId, horizontal: null };
  };
  const onPointerMove = (e: ReactPointerEvent) => {
    const d = drag.current;
    if (!d || d.pointerId !== e.pointerId) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    if (d.horizontal === null && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) d.horizontal = Math.abs(dx) > Math.abs(dy);
    if (d.horizontal) setDragX(Math.min(0, dx));
  };
  const onPointerEnd = (e: ReactPointerEvent) => {
    const d = drag.current;
    if (!d || d.pointerId !== e.pointerId) return;
    drag.current = null;
    if (d.horizontal && e.clientX - d.startX < -SWIPE_CLOSE_PX) onClose();
    else setDragX(0);
  };

  const care = () => rememberMode("care");

  if (typeof document === "undefined") return null;
  return createPortal(
    <div className="setup-frame fixed inset-0 z-[70]">
      <button type="button" aria-label={t("flock.menu.close", "Close menu")} tabIndex={-1} onClick={onClose} className="absolute inset-0 bg-black/50" />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        data-testid="flock-side-menu"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        // Picking a link closes it, including one to the screen you're on
        // (Feed while on Feed), which FlockShell's new-screen rule wouldn't.
        onClick={(e) => { if ((e.target as HTMLElement).closest("a")) onClose(); }}
        className="absolute inset-y-0 left-0 flex w-[82%] max-w-[360px] touch-pan-y flex-col gap-3 overflow-y-auto overscroll-contain rounded-tr-[24px] px-3 pb-[max(env(safe-area-inset-bottom),8px)] pt-[calc(env(safe-area-inset-top)+14px)] text-white"
        style={{ background: K.forest, transform: dragX ? `translateX(${dragX}px)` : undefined, transition: drag.current ? undefined : "transform 160ms ease-out" }}
      >
        <div className="flex items-center justify-between px-1.5">
          <h2 id={titleId} className="m-0 text-[22px] font-[700]" style={{ fontFamily: SERIF }}>Kya &amp; Co.</h2>
          <button ref={closeRef} type="button" aria-label={t("flock.menu.close", "Close menu")} onClick={onClose}
            className="grid size-11 shrink-0 place-items-center rounded-full text-white active:scale-95" style={{ background: "rgba(255,255,255,.12)" }}>
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        <Link to="/flock/guidelines" data-menu="guidelines"
          className={`flex min-h-[52px] items-center gap-3 rounded-[14px] border-[1.5px] px-3 py-1 text-white ${ROW_HOVER}`} style={{ borderColor: K.teal }}>
          <ShieldCheck className="size-5 shrink-0" strokeWidth={2} aria-hidden="true" />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-[15px] font-[700]">{t("flock.guidelines.title", "Community guidelines")}</span>
            <span className="text-[12px]" style={{ color: K.paleGreen }}>{t("flock.menu.guidelinesLine", "How we take care of each other")}</span>
          </span>
        </Link>

        {/* exact: the router marks an active link "page" itself, and Feed
            mustn't count as active while a space narrows it. */}
        <Link to="/flock" activeOptions={{ exact: true }} data-menu="feed" aria-current={selected === "feed" ? "page" : undefined}
          className={`flex h-[50px] items-center gap-3 rounded-[14px] px-3 text-[16px] font-[700] ${selected === "feed" ? "" : ROW_HOVER}`}
          style={selected === "feed" ? { background: K.lime, color: K.forest } : { color: "#fff" }}>
          <Rows2 className="size-5 shrink-0" strokeWidth={2} aria-hidden="true" />
          {t("flock.nav.feed", "Feed")}
        </Link>

        <div className="flex flex-col rounded-[16px] px-1 py-1.5" style={{ background: "rgba(255,255,255,.06)" }}>
          <div className="py-0.5"><Eyebrow>{t("flock.menu.spaces", "Spaces")}</Eyebrow></div>
          {FLOCK_SPACES.map((s) => {
            const on = selected === s;
            return (
              <Link key={s} to="/flock" search={{ space: s }} data-menu-space={s} aria-current={on ? "page" : undefined}
                className={`flex min-h-[54px] items-center gap-2.5 rounded-[10px] px-2.5 py-0.5 ${on ? "" : ROW_HOVER}`}
                style={on ? { background: "rgba(255,255,255,.14)", color: "#fff" } : { color: "#fff" }}>
                <span aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ background: SPACE_DOTS[s] }} />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className={`text-[15px] ${on ? "font-[700]" : ""}`}>{spaceLabel(t, s)}</span>
                  <span className="text-[12px]" style={{ color: K.paleGreen }}>{menuSpaceLine(t, s)}</span>
                </span>
                <Badge n={counts?.[s]} id={s} />
              </Link>
            );
          })}
        </div>

        <div className="flex flex-col gap-1.5">
          <MenuTile to="/flock/journeys" icon={<RouteIcon className="size-[18px]" strokeWidth={2} />} label={t("flock.nav.journeys", "Journeys")} id="journeys" badge={counts?.journeys} />
          {region && (
            <MenuTile to="/flock/chapter" icon={<MapPin className="size-[18px]" strokeWidth={2} />}
              label={t("flock.events.chapterLine", "{{name}} chapter", { name: chapterName(t, region.name) })} id="chapter" badge={counts?.chapter} />
          )}
          <MenuTile to={slug ? "/flock/chapter" : "/flock/events"} search={slug ? { tab: "events" } : undefined}
            icon={<CalendarDays className="size-[18px]" strokeWidth={2} />} label={t("flock.chapter.events", "Events")} id="events" />
        </div>

        <div className="border-t pt-2.5" style={{ borderColor: LINE }}>
          <Eyebrow>{t("flock.nav.care", "My birds")}</Eyebrow>
          <Link to="/dashboard" onClick={care} data-menu="home"
            className={`mt-0.5 flex h-11 items-center gap-3 rounded-[10px] px-2.5 text-[15px] ${ROW_HOVER}`} style={{ color: K.paleGreen }}>
            <Home className="size-[18px] shrink-0" strokeWidth={1.8} aria-hidden="true" />
            {t("flock.menu.home", "Home")}
          </Link>
          <Link to="/sits" onClick={care} data-menu="sits"
            className={`flex h-11 items-center gap-3 rounded-[10px] px-2.5 text-[15px] ${ROW_HOVER}`} style={{ color: K.paleGreen }}>
            <Calendar className="size-[18px] shrink-0" strokeWidth={1.8} aria-hidden="true" />
            {t("flock.menu.sits", "Sits")}
          </Link>
        </div>

        <div className="flex-1" />

        <div className="flex flex-col gap-1 border-t pt-1.5" style={{ borderColor: LINE }}>
          {me ? (
            <Link to="/flock/members/$userId" params={{ userId: me.user_id }} data-menu="profile"
              className={`flex min-h-[50px] items-center gap-3 rounded-[12px] px-2 text-white ${ROW_HOVER}`}>
              <FlockAvatar name={name || "?"} url={me.photo_path ? avatars?.get(me.photo_path) : null} size={38} ring={K.teal} />
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-[15px] font-[700]">{name}</span>
                <span className="text-[12px]" style={{ color: K.paleGreen }}>{t("flock.menu.profileLine", "Your profile and posts")}</span>
              </span>
            </Link>
          ) : <div className="min-h-[50px]" />}
          <div className="grid grid-cols-2 gap-1.5">
            <Link to="/flock/you/notifications" data-menu="notifications"
              className={`flex h-11 items-center justify-center gap-2 rounded-[12px] text-[14px] text-white ${ROW_HOVER}`} style={{ background: TILE_BG }}>
              <Bell className="size-[17px] shrink-0" strokeWidth={1.8} aria-hidden="true" />
              {t("flock.you.notifications", "Notifications")}
            </Link>
            <Link to="/flock/you" data-menu="settings"
              className={`flex h-11 items-center justify-center gap-2 rounded-[12px] text-[14px] text-white ${ROW_HOVER}`} style={{ background: TILE_BG }}>
              <Settings className="size-[17px] shrink-0" strokeWidth={1.8} aria-hidden="true" />
              {t("flock.menu.settings", "Settings")}
            </Link>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** One of the three full-width tiles: a lime icon square, the name and, for
 *  Journeys and your chapter, an unread badge. */
function MenuTile({ to, search, icon, label, id, badge }: { to: string; search?: Record<string, string>; icon: ReactNode; label: string; id: string; badge?: number }) {
  return (
    <Link to={to} search={search} data-menu={id}
      className={`flex min-h-[50px] items-center gap-3 rounded-[14px] px-2.5 py-[3px] text-white ${ROW_HOVER}`} style={{ background: TILE_BG }}>
      <span aria-hidden="true" className="grid size-[34px] shrink-0 place-items-center rounded-[10px]" style={{ background: K.lime, color: K.forest }}>{icon}</span>
      <span className="min-w-0 flex-1 truncate text-[15px] font-[700]">{label}</span>
      <Badge n={badge} id={id} />
    </Link>
  );
}
