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
  DESKTOP_QUERY, DESKTOP_SIDEBAR_QUERY, DUO_SIDEWAYS_QUERY, resolveDesktopLayout, type DesktopWindow,
} from "@/lib/duo";
import { isInstalledPwa } from "@/lib/nativeApp";
import { isPhoneWeb, resolveAppSurface } from "@/lib/appSurface";

let passed = 0;
function check(name: string, fn: () => void) {
  try { fn(); passed++; console.log(`  ok   ${name}`); }
  catch (e) {
    console.log(`  FAIL ${name}\n       ${e instanceof Error ? e.message.split("\n")[0] : String(e)}`);
    process.exitCode = 1;
  }
}

const mouse = (width: number): DesktopWindow => ({ width, hover: true, finePointer: true, anyCoarsePointer: false });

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

console.log("Never for a touch screen: iPads, the Duo, touch laptops");
check("iPad held sideways, no trackpad (1180 and 1366 wide): none", () => {
  for (const width of [1180, 1366]) {
    assert.equal(resolveDesktopLayout({ width, hover: false, finePointer: false, anyCoarsePointer: true }), null);
  }
});
check("iPad with a trackpad that reports a hovering, fine main pointer: none", () => {
  for (const width of [1024, 1180, 1366]) {
    assert.equal(resolveDesktopLayout({ width, hover: true, finePointer: true, anyCoarsePointer: true }), null);
  }
});
check("iPhone Duo unfolded sideways (951 wide, touch): none", () => {
  assert.equal(resolveDesktopLayout({ width: 951, hover: false, finePointer: false, anyCoarsePointer: true }), null);
});
check("a touch-screen laptop: none (keeps today's layout)", () => {
  assert.equal(resolveDesktopLayout({ width: 1440, hover: true, finePointer: true, anyCoarsePointer: true }), null);
});
check("a window that can't hover, or has only a coarse main pointer: none", () => {
  assert.equal(resolveDesktopLayout({ width: 1440, hover: false, finePointer: true, anyCoarsePointer: false }), null);
  assert.equal(resolveDesktopLayout({ width: 1440, hover: true, finePointer: false, anyCoarsePointer: false }), null);
});

console.log("One source of truth");
check("the queries ask what resolveDesktopLayout reads", () => {
  for (const q of [DESKTOP_QUERY, DESKTOP_SIDEBAR_QUERY]) {
    assert.match(q, /\(hover: hover\)/);
    assert.match(q, /\(pointer: fine\)/);
    assert.match(q, /\(not \(any-pointer: coarse\)\)/);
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
  assert.ok(css.includes(`@custom-variant desk (@media ${DESKTOP_QUERY});`), "desk: differs from DESKTOP_QUERY");
  assert.ok(css.includes(`@custom-variant desk-wide (@media ${DESKTOP_SIDEBAR_QUERY});`), "desk-wide: differs from DESKTOP_SIDEBAR_QUERY");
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

console.log(`\n${passed} passed${process.exitCode ? ", some FAILED" : ""}`);
