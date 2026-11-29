// Native Apple / Google sign-in on /auth when the installed build has no
// SocialLogin plugin (Nov 5, 2026: an iOS build answered every Apple tap with
// UNIMPLEMENTED, "SocialLogin plugin is not implemented on ios").
//
// Simulated the way Capacitor itself decides: a native bridge on the window
// (webkit.messageHandlers.bridge on iOS, androidBridge on Android) makes the
// platform native, and Capacitor.PluginHeaders, which the native build injects
// with one entry per plugin it contains, is what isPluginAvailable() reads. A
// build without SocialLogin is a header list without it. The bridge swallows
// messages, so no native call ever answers (nothing here needs one).
// Runs in every engine and language, like the rest of the hydration check.
import type { Page } from "@playwright/test";
import { test, expect, load, expectClean, wording } from "./helpers";

/** The installed app on `platform`, built with only these native plugins. */
async function asApp(page: Page, platform: "ios" | "android", plugins: string[]) {
  await page.addInitScript(([p, list]) => {
    const w = window as unknown as Record<string, unknown>;
    const bridge = { postMessage: () => {} };
    if (p === "ios") w.webkit = { messageHandlers: { bridge } };
    else w.androidBridge = bridge;
    // Each header lists its plugin's methods; Capacitor refuses a call to one
    // that isn't listed. These cover what the app calls on load.
    const methods = ["addListener", "removeAllListeners", "getInfo", "getState", "getLaunchUrl", "open", "close", "initialize", "login", "logout"]
      .map((name) => ({ name, rtype: name === "addListener" ? "callback" : "promise" }));
    w.Capacitor = {
      PluginHeaders: (list as string[]).map((name) => ({ name, methods })),
      // Normally from Capacitor's native-bridge.js: here no call ever answers.
      nativeCallback: () => "e2e-callback",
      nativePromise: () => new Promise(() => {}),
    };
  }, [platform, plugins] as const);
}

/** The build loses every native plugin, after the screen has loaded. */
async function dropPlugins(page: Page) {
  await page.evaluate(() => {
    (window as unknown as { Capacitor: { PluginHeaders: unknown[] } }).Capacitor.PluginHeaders.length = 0;
  });
}

const google = (page: Page, locale: string) => page.getByRole("button", { name: wording(locale, "auth.continueWithGoogle") });
const apple = (page: Page, locale: string) => page.getByRole("button", { name: wording(locale, "auth.continueWithApple") });

for (const mode of ["signin", "signup"] as const) {
  test.describe(`/auth?mode=${mode}`, () => {
    test("iOS build with no plugin and no web flow: buttons hidden up front, email offered", async ({ page, problems, locale_ }) => {
      await asApp(page, "ios", []);
      await load(page, `/auth?mode=${mode}`);
      expectClean(problems, `no plugins ${mode} (${locale_})`);
      await expect(google(page, locale_)).toHaveCount(0);
      await expect(apple(page, locale_)).toHaveCount(0);
      await expect(page.getByText(wording(locale_, "auth.googleUnavailableInApp"))).toBeVisible();
      await expect(page.getByText(wording(locale_, "auth.appleUnavailableInApp"))).toBeVisible();
      await expect(page.locator("#auth-email")).toBeVisible();
    });

    test("iOS build with no plugin but the in-app web flow: buttons stay", async ({ page, problems, locale_ }) => {
      await asApp(page, "ios", ["Browser", "App"]);
      await load(page, `/auth?mode=${mode}`);
      expectClean(problems, `web fallback ${mode} (${locale_})`);
      await expect(google(page, locale_)).toBeVisible();
      await expect(apple(page, locale_)).toBeVisible();
      await expect(page.getByText(wording(locale_, "auth.appleUnavailableInApp"))).toHaveCount(0);
    });

    test("Android build with no plugin: Google hidden, email offered", async ({ page, problems, locale_ }) => {
      await asApp(page, "android", ["App"]);
      await load(page, `/auth?mode=${mode}`);
      expectClean(problems, `android no plugin ${mode} (${locale_})`);
      await expect(google(page, locale_)).toHaveCount(0);
      await expect(page.getByText(wording(locale_, "auth.googleUnavailableInApp"))).toBeVisible();
    });

    test("plugin reported at load but missing on tap: no dead button, note under it, focus on email", async ({ page, problems, locale_ }) => {
      await asApp(page, "ios", ["SocialLogin"]);
      await load(page, `/auth?mode=${mode}`);
      await expect(apple(page, locale_)).toBeVisible();
      // The build turns out to have no plugin (and no web flow) by the time of the tap.
      await dropPlugins(page);
      await apple(page, locale_).click();
      await expect(apple(page, locale_)).toHaveCount(0);
      await expect(page.getByText(wording(locale_, "auth.appleUnavailableInApp"))).toBeVisible();
      await expect(page.locator("#auth-email")).toBeFocused();
      // Not an error card: the note is the whole message, and Google still works.
      await expect(page.getByText(wording(locale_, "auth.appleSignInDidNotWork"))).toHaveCount(0);
      await expect(google(page, locale_)).toBeEnabled();
      // The tap remembered which form it came from, for owner_signup's `mode`.
      const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("kya:oauth_mode") ?? "null"));
      expect(stored).toMatchObject({ mode, provider: "apple" });
      expectClean(problems, `unavailable on tap ${mode} (${locale_})`);
    });
  });
}
