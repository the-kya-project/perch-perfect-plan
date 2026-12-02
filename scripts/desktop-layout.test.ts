/**
 * Community on desktop, groundwork (backlog CD1): the desktop branch of the
 * layout rule (lib/duo.ts), the installed-PWA helper (lib/nativeApp.ts) and
 * the "installed-web" surface (lib/appSurface.ts).
 *
 *   npm run test:desktop-layout
 *
 * Also run by `npm run test:duo` (it imports this file), which is how the
 * iPhone hydration job runs it.
 *
 * Plain asserts, since the repo carries no test runner. Exits non-zero on
 * failure so it can gate a merge.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  DESKTOP_QUERY, DESKTOP_SIDEBAR_QUERY, DUO_SIDEWAYS_QUERY, IOS_WEBKIT_SUPPORTS, NATIVE_APP_CLASS,
  resolveDesktopLayout, type DesktopWindow,
} from "@/lib/duo";
import { isInstalledPwa } from "@/lib/nativeApp";
import { isPhoneWeb, resolveAppSurface } from "@/lib/appSurface";
import { isFlockDialogPath } from "@/lib/flockNav";
import { triggerSelector, type TriggerLike } from "@/lib/flockDialogReturn";

let passed = 0;
function check(name: string, fn: () => void) {
  try { fn(); passed++; console.log(`  ok   ${name}`); }
  catch (e) {
    console.log(`  FAIL ${name}\n       ${e instanceof Error ? e.message.split("\n")[0] : String(e)}`);
    process.exitCode = 1;
  }
}

const mouse = (width: number): DesktopWindow => ({ width, hover: true, finePointer: true, iosWebKit: false, native: false });
// An iPad or the Duo with no trackpad: no hover, a coarse main pointer.
const touch = (width: number, iosWebKit: boolean): DesktopWindow => ({ width, hover: false, finePointer: false, iosWebKit, native: false });

console.log("The desktop branch: a mouse-first window");
check("under 1024px: none (today's phone layout)", () => {
  assert.equal(resolveDesktopLayout(mouse(390)), null);
  assert.equal(resolveDesktopLayout(mouse(1023)), null);
});
check("1024–1279px: the left tab column", () => {
  assert.equal(resolveDesktopLayout(mouse(1024)), "column");
  assert.equal(resolveDesktopLayout(mouse(1279)), "column");
});
check("1280px and wider: the sidebar", () => {
  assert.equal(resolveDesktopLayout(mouse(1280)), "sidebar");
  assert.equal(resolveDesktopLayout(mouse(1440)), "sidebar");
  assert.equal(resolveDesktopLayout(mouse(2560)), "sidebar");
});

console.log("Touch laptops count; iPads, the Duo, phones and the native apps don't");
check("a touch-screen laptop (mouse or trackpad first): the desktop layout (Brittany, Nov 30, 2026)", () => {
  // It reports what a plain laptop does; touch no longer rules it out.
  assert.equal(resolveDesktopLayout(mouse(1440)), "sidebar");
  assert.equal(resolveDesktopLayout(mouse(1180)), "column");
});
check("iPad held sideways, no trackpad (1180 and 1366 wide): none", () => {
  for (const width of [1180, 1366]) assert.equal(resolveDesktopLayout(touch(width, true)), null);
});
check("iPad with a trackpad that reports a hovering, fine main pointer: none", () => {
  for (const width of [1024, 1180, 1366]) {
    assert.equal(resolveDesktopLayout({ ...mouse(width), iosWebKit: true }), null);
  }
});
check("iPhone Duo unfolded sideways (951 wide, touch): none", () => {
  assert.equal(resolveDesktopLayout(touch(951, false)), null);
});
check("the native apps, even a tablet with a trackpad: none", () => {
  for (const width of [1180, 1440]) assert.equal(resolveDesktopLayout({ ...mouse(width), native: true }), null);
});
check("known gap: an Android tablet in a browser with a trackpad gets the desktop layout", () => {
  assert.equal(resolveDesktopLayout(mouse(1280)), "sidebar");
});
check("a window that can't hover, or has only a coarse main pointer: none", () => {
  assert.equal(resolveDesktopLayout({ ...mouse(1440), hover: false }), null);
  assert.equal(resolveDesktopLayout({ ...mouse(1440), finePointer: false }), null);
});

console.log("One source of truth");
check("the queries ask what resolveDesktopLayout reads", () => {
  for (const q of [DESKTOP_QUERY, DESKTOP_SIDEBAR_QUERY]) {
    assert.match(q, /\(hover: hover\)/);
    assert.match(q, /\(pointer: fine\)/);
    assert.doesNotMatch(q, /any-pointer/, "touch no longer rules a window out");
  }
  assert.match(DESKTOP_QUERY, /^\(min-width: 1024px\) and /);
  assert.match(DESKTOP_SIDEBAR_QUERY, /^\(min-width: 1280px\) and /);
});
check("the desktop and Duo rules can't both match (hover: hover vs hover: none)", () => {
  assert.match(DUO_SIDEWAYS_QUERY, /\(hover: none\)/);
  assert.match(DESKTOP_QUERY, /\(hover: hover\)/);
});
check("styles.css's desk: and desk-wide: variants use the same queries", () => {
  const css = readFileSync(`${process.cwd()}/src/styles.css`, "utf8");
  const variant = (name: string, query: string) => [
    `@custom-variant ${name} {`,
    `  @media ${query} {`,
    `    @supports not ${IOS_WEBKIT_SUPPORTS} {`,
    `      :where(html:not(.${NATIVE_APP_CLASS})) & {`,
    "        @slot;",
  ].join("\n");
  assert.ok(css.includes(variant("desk", DESKTOP_QUERY)), "desk: differs from the rule");
  assert.ok(css.includes(variant("desk-wide", DESKTOP_SIDEBAR_QUERY)), "desk-wide: differs from the rule");
});

console.log("Installed PWA helper");
type Fake = { standalone?: boolean; displayStandalone?: boolean; native?: boolean };
function withWindow(f: Fake, fn: () => void) {
  const g = globalThis as Record<string, unknown>;
  const had = { window: Object.getOwnPropertyDescriptor(g, "window"), navigator: Object.getOwnPropertyDescriptor(g, "navigator") };
  Object.defineProperty(g, "window", {
    configurable: true,
    value: {
      matchMedia: (q: string) => ({ matches: q === "(display-mode: standalone)" && !!f.displayStandalone }),
      ...(f.native ? { Capacitor: { isNativePlatform: () => true } } : {}),
    },
  });
  Object.defineProperty(g, "navigator", { configurable: true, value: f.standalone === undefined ? {} : { standalone: f.standalone } });
  try { fn(); }
  finally {
    for (const k of ["window", "navigator"] as const) {
      if (had[k]) Object.defineProperty(g, k, had[k]!);
      else delete g[k];
    }
  }
}
check("no window (the server): not installed", () => {
  assert.equal(typeof (globalThis as { window?: unknown }).window, "undefined");
  assert.equal(isInstalledPwa(), false);
});
check("iOS home-screen app (navigator.standalone): installed", () => {
  withWindow({ standalone: true }, () => assert.equal(isInstalledPwa(), true));
});
check("installed from a desktop or Android browser (display-mode: standalone): installed", () => {
  withWindow({ displayStandalone: true }, () => assert.equal(isInstalledPwa(), true));
});
check("a plain browser tab: not installed", () => {
  withWindow({ standalone: false }, () => assert.equal(isInstalledPwa(), false));
  withWindow({}, () => assert.equal(isInstalledPwa(), false));
});
check("the native shell is never an installed PWA, whatever it reports", () => {
  withWindow({ native: true, standalone: true, displayStandalone: true }, () => assert.equal(isInstalledPwa(), false));
});

console.log("Surfaces");
check("the three old answers are unchanged when not installed", () => {
  assert.equal(resolveAppSurface(true, false, "ios"), "native");
  assert.equal(resolveAppSurface(false, false, "ios"), "mobile-web");
  assert.equal(resolveAppSurface(false, false, "android"), "mobile-web");
  assert.equal(resolveAppSurface(false, false, "desktop"), "desktop");
});
check("an installed PWA answers installed-web on every device; native still wins", () => {
  assert.equal(resolveAppSurface(false, true, "ios"), "installed-web");
  assert.equal(resolveAppSurface(false, true, "android"), "installed-web");
  assert.equal(resolveAppSurface(false, true, "desktop"), "installed-web");
  assert.equal(resolveAppSurface(true, true, "ios"), "native");
});
check("phoneWeb is what mobile-web meant before, installed or not", () => {
  // Callers switch on phoneWeb, so a home-screen install on a phone keeps the
  // store link it always had, and an installed desktop PWA keeps desktop's row.
  for (const p of ["ios", "android", "desktop"] as const) {
    assert.equal(isPhoneWeb(false, p), resolveAppSurface(false, false, p) === "mobile-web", p);
  }
  assert.equal(isPhoneWeb(true, "ios"), false);
});

console.log("Task dialogs (CD5)");
check("the tasks open as dialogs: posts, pod check-ins, challenge entries, Post an update, starting a journey", () => {
  for (const p of [
    "/flock/post/new", "/flock/post/abc/edit", "/flock/pods/p1/post", "/flock/challenges/c1/entry",
    "/flock/journeys/j1/post", "/flock/journeys/start", "/flock/journeys/setup", "/flock/journeys/known",
  ]) assert.equal(isFlockDialogPath(p), true, p);
});
check("reading screens and other journey screens stay pages", () => {
  for (const p of [
    "/flock", "/flock/post/abc", "/flock/comments/post/abc", "/flock/reactions/post/abc", "/flock/journeys",
    "/flock/journeys/j1", "/flock/journeys/j1/story", "/flock/journeys/j1/card", "/flock/journeys/j1/finished",
    "/flock/journeys/skills", "/flock/pods/p1", "/flock/challenges/c1", "/flock/welcome", "/flock/setup", "/check",
  ]) assert.equal(isFlockDialogPath(p), false, p);
});

type FakeEl = { attrs: Record<string, string>; tag: string; parent?: FakeEl; dialog?: boolean };
const fake = (el: FakeEl | null): TriggerLike | null => el && {
  getAttribute: (n: string) => (n in el.attrs ? el.attrs[n] : null),
  closest: (sel: string) => {
    for (let e: FakeEl | undefined = el; e; e = e.parent) {
      if (sel === '[role="dialog"]' ? e.dialog : (e.tag === "a" && "href" in e.attrs) || e.tag === "button") return fake(e);
    }
    return null;
  },
};
check("focus goes back to the link, button or Add button that opened a task", () => {
  const link: FakeEl = { tag: "a", attrs: { href: "/flock/post/new?space=learn" } };
  assert.equal(triggerSelector(fake({ tag: "span", attrs: {}, parent: link })), 'a[href="/flock/post/new?space=learn"]');
  assert.equal(triggerSelector(fake({ tag: "button", attrs: { "data-testid": "journey-post" } })), '[data-testid="journey-post"]');
  assert.equal(triggerSelector(fake({ tag: "button", attrs: { "data-flock-add": "", "data-testid": "x" } })), "[data-flock-add]");
});
check("nothing is noted from inside a sheet or dialog, or from plain text", () => {
  const sheet: FakeEl = { tag: "div", attrs: {}, dialog: true };
  assert.equal(triggerSelector(fake({ tag: "a", attrs: { href: "/flock/post/new" }, parent: sheet })), null);
  assert.equal(triggerSelector(fake({ tag: "p", attrs: {} })), null);
  assert.equal(triggerSelector(fake({ tag: "button", attrs: {} })), null);
  assert.equal(triggerSelector(null), null);
});
check("quotes in an address can't break the selector", () => {
  assert.equal(triggerSelector(fake({ tag: "a", attrs: { href: '/a"b' } })), 'a[href="/a\\"b"]');
});

console.log(`\n${passed} passed${process.exitCode ? ", some FAILED" : ""}`);
