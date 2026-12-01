import { useSyncExternalStore } from "react";
import { getNativeDuo, subscribeNativeDuo, type NativeDuoState } from "@/lib/duoNative";
import { isNativeApp } from "@/lib/nativeApp";

/**
 * The side-column layout: the app's navigation in a column on one edge
 * instead of the bottom tab bar (iPhone Duo; Apple's guidance), and two panes
 * split at the screen's center when there's room.
 *
 * In Safari, the PWA, and native builds before 1.2, it goes by the space
 * available, not the device. The column shows when the screen is:
 *   - landscape;
 *   - wide enough for two usable panes split at the center: the right pane
 *     loses the 104px column, so 50vw − 104px ≥ 320px → at least 848px wide;
 *   - tall enough for two scrolling panes (500px). Phones held sideways are at
 *     most ~440px tall, so no regular iPhone ever gets the column;
 *   - touch first (no hover, coarse pointer), so desktop windows keep today's
 *     layout however they're sized.
 * That can't tell the Duo's folded cover screen from an iPhone held upright,
 * so the cover screen keeps the iPhone layout there.
 *
 * In the iOS app from 1.2, the native DuoBridge plugin (lib/duoNative.ts)
 * reports UIKit's vertical bar edge, which is how the cover screen gets the
 * column. See resolveDuoLayout.
 */
export const DUO_SIDEWAYS_QUERY =
  "(orientation: landscape) and (min-width: 848px) and (min-height: 500px) and (hover: none) and (pointer: coarse)";

export type DuoLayout = {
  /** Which edge the side column sits on, or null for the bottom tab bar. */
  rail: "left" | "right" | null;
  /** Two panes split at the center (Home, bird page, weight, health check). */
  split: boolean;
};

const NONE: DuoLayout = { rail: null, split: false };

/**
 * The layout from what the native app reports (null where there's no
 * plugin) and whether the space rule above matches.
 *
 *   - The system names a vertical bar edge (the cover screen, the inner screen
 *     held sideways): the column goes on that edge, and splits when there's
 *     room for two panes.
 *   - A foldable with no edge (the inner screen upright): bottom bar, as Apple
 *     intends.
 *   - No hinge (every other iPhone and iPad, and anywhere without the plugin):
 *     today's space rule, unchanged.
 */
export function resolveDuoLayout(native: NativeDuoState | null, roomForTwoPanes: boolean): DuoLayout {
  if (native?.verticalBarEdge) return { rail: native.verticalBarEdge, split: roomForTwoPanes };
  if (native?.hingeStatus) return NONE;
  return roomForTwoPanes ? { rail: "right", split: true } : NONE;
}

function readRoom(): boolean {
  return typeof window !== "undefined" && !!window.matchMedia && window.matchMedia(DUO_SIDEWAYS_QUERY).matches;
}

function subscribeRoom(onChange: () => void): () => void {
  if (typeof window === "undefined" || !window.matchMedia) return () => {};
  const list = window.matchMedia(DUO_SIDEWAYS_QUERY);
  list.addEventListener("change", onChange);
  return () => list.removeEventListener("change", onChange);
}

// One snapshot per distinct layout, so useSyncExternalStore sees stable values.
const SNAPSHOTS = new Map<string, DuoLayout>();
function snapshot(l: DuoLayout): DuoLayout {
  const key = `${l.rail}|${l.split}`;
  if (!SNAPSHOTS.has(key)) SNAPSHOTS.set(key, l);
  return SNAPSHOTS.get(key)!;
}

function subscribe(onChange: () => void): () => void {
  const a = subscribeRoom(onChange);
  const b = subscribeNativeDuo(onChange);
  return () => { a(); b(); };
}

/** The side-column layout here. No column on the server and during
 *  hydration, so the first render always matches. */
export function useDuoLayout(): DuoLayout {
  return useSyncExternalStore(subscribe, () => snapshot(resolveDuoLayout(getNativeDuo(), readRoom())), () => NONE);
}

/**
 * The desktop branch (Community on desktop, backlog CD1–CD3;
 * docs/desktop-audit/DESIGN_SPEC.md, "Layout rule"). A mouse-first window:
 *   - under 1024px: none (today's phone layout and bottom bar);
 *   - 1024–1279px: "column", the 104px tab column on the left (CD2);
 *   - 1280px and wider: "sidebar", the permanent 260px sidebar (CD3).
 * Mouse-first means the main pointer hovers and is fine. A laptop with a
 * touch screen counts (Brittany, Nov 30, 2026: "Give desktop design"). Two
 * exceptions keep today's layout:
 *   - iPads. iPadOS reports a hovering, fine main pointer once a trackpad is
 *     attached, like a touch laptop. Every iPad browser is WebKit, which is
 *     the only engine with `-webkit-touch-callout` (iOS and iPadOS only; desktop
 *     Safari doesn't have it), so the rule also needs it to be missing.
 *   - The native apps (`html.native-app`, set at boot by sw-register.ts), so
 *     an Android tablet app with a trackpad stays as it is.
 * Known gap (accepted): an Android tablet in a browser, with a trackpad, gets
 * the desktop layout. The Duo rule above needs `hover: none`, so the two never
 * both match.
 *
 * The same rule is what CSS uses (the `desk:` and `desk-wide:` variants in
 * styles.css), so the server's HTML is right before any script runs: nothing
 * flickers and hydration matches.
 */
export const DESKTOP_MIN_WIDTH = 1024;
export const DESKTOP_SIDEBAR_MIN_WIDTH = 1280;
const MOUSE_FIRST = "(hover: hover) and (pointer: fine)";
export const DESKTOP_QUERY = `(min-width: ${DESKTOP_MIN_WIDTH}px) and ${MOUSE_FIRST}`;
export const DESKTOP_SIDEBAR_QUERY = `(min-width: ${DESKTOP_SIDEBAR_MIN_WIDTH}px) and ${MOUSE_FIRST}`;
/** True only in iOS and iPadOS WebKit; the rule needs it false. */
export const IOS_WEBKIT_SUPPORTS = "(-webkit-touch-callout: none)";
/** The class the native shell gets on <html>; the rule needs it absent. */
export const NATIVE_APP_CLASS = "native-app";

export type DesktopLayout = "column" | "sidebar" | null;

/** What the window reports, as the queries above read it. */
export type DesktopWindow = {
  width: number;
  /** (hover: hover) */
  hover: boolean;
  /** (pointer: fine) */
  finePointer: boolean;
  /** @supports (-webkit-touch-callout: none): an iPhone or iPad browser. */
  iosWebKit: boolean;
  /** Inside the App Store / Play Store app. */
  native: boolean;
};

export function resolveDesktopLayout(w: DesktopWindow): DesktopLayout {
  if (!w.hover || !w.finePointer || w.iosWebKit || w.native) return null;
  if (w.width >= DESKTOP_SIDEBAR_MIN_WIDTH) return "sidebar";
  if (w.width >= DESKTOP_MIN_WIDTH) return "column";
  return null;
}

function readDesktop(): DesktopLayout {
  if (typeof window === "undefined" || !window.matchMedia) return null;
  if (document.documentElement.classList.contains(NATIVE_APP_CLASS) || isNativeApp()) return null;
  if (typeof CSS !== "undefined" && CSS.supports?.(IOS_WEBKIT_SUPPORTS)) return null;
  if (window.matchMedia(DESKTOP_SIDEBAR_QUERY).matches) return "sidebar";
  if (window.matchMedia(DESKTOP_QUERY).matches) return "column";
  return null;
}

function subscribeDesktop(onChange: () => void): () => void {
  if (typeof window === "undefined" || !window.matchMedia) return () => {};
  const lists = [window.matchMedia(DESKTOP_QUERY), window.matchMedia(DESKTOP_SIDEBAR_QUERY)];
  for (const l of lists) l.addEventListener("change", onChange);
  return () => { for (const l of lists) l.removeEventListener("change", onChange); };
}

/** The desktop layout here, for what CSS can't decide alone. Null on the
 *  server and during hydration, so the first render always matches; draw
 *  the layout itself with the CSS variants. */
export function useDesktopLayout(): DesktopLayout {
  return useSyncExternalStore(subscribeDesktop, readDesktop, () => null);
}

export type DuoMode = "sideways" | null;

/** "sideways" when the two-pane layouts apply, else null. */
export function useDuoMode(): DuoMode {
  return useDuoLayout().split ? "sideways" : null;
}
