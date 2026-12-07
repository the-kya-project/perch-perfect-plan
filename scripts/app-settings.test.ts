/**
 * "Open settings" on the Notifications are off card (backlog 2.11): shown only
 * in the iPhone or Android app with the settings plugin, never on the website,
 * and opening asks for the app's own settings page on both platforms.
 *
 *   npm run test:app-settings
 *
 * Plain asserts, like the other scripts/*.test.ts. Exits non-zero on failure.
 */
import assert from "node:assert/strict";

const S = await import("@/lib/appSettings");
const C = await import("@/lib/notificationsCallout");

let passed = 0;
async function check(name: string, fn: () => void | Promise<void>) {
  try {
    await fn();
    passed++;
    console.log(`  ok   ${name}`);
  } catch (e) {
    console.log(`  FAIL ${name}`);
    console.log(`       ${e instanceof Error ? e.message.split("\n")[0] : String(e)}`);
    process.exitCode = 1;
  }
}

const g = globalThis as { window?: unknown };
function shell(platform: string | null, plugins: string[] = []) {
  if (platform === null) {
    delete g.window;
    return;
  }
  g.window = {
    Capacitor: {
      isNativePlatform: () => platform !== "web",
      getPlatform: () => platform,
      isPluginAvailable: (name: string) => plugins.includes(name),
    },
  };
}

function fakePlugin(result: { status: boolean } | void | Error) {
  const calls: unknown[] = [];
  return {
    calls,
    plugin: {
      async open(options: typeof S.APP_SETTINGS_OPTIONS) {
        calls.push(options);
        if (result instanceof Error) throw result;
        return result;
      },
    },
  };
}

await check("no window (server render): no button", () => {
  shell(null);
  assert.equal(S.canOpenAppSettings(), false);
});

await check("a browser, even with Capacitor's web shim: no button", () => {
  shell("web", [S.SETTINGS_PLUGIN]);
  assert.equal(S.canOpenAppSettings(), false);
});

await check("iPhone and Android apps without the plugin (today's store builds): no button", () => {
  for (const p of ["ios", "android"]) {
    shell(p, ["PushNotifications"]);
    assert.equal(S.canOpenAppSettings(), false, p);
  }
});

await check("iPhone and Android apps with the plugin: button", () => {
  for (const p of ["ios", "android"]) {
    shell(p, ["PushNotifications", S.SETTINGS_PLUGIN]);
    assert.equal(S.canOpenAppSettings(), true, p);
  }
});

await check("the card's denied state carries the answer through", () => {
  for (const can of [true, false]) {
    assert.deepEqual(C.calloutState({ native: true, permission: "denied", webPlatform: "ios", canOpenSettings: can }), {
      kind: "native-denied",
      canOpenSettings: can,
    });
  }
});

await check("opening asks for the app's own page on both platforms", async () => {
  shell("android", [S.SETTINGS_PLUGIN]);
  const f = fakePlugin({ status: true });
  assert.equal(await S.openAppSettings(f.plugin), true);
  assert.deepEqual(f.calls, [{ optionAndroid: "application_details", optionIOS: "app" }]);
});

await check("a plugin that answers nothing still counts as opened", async () => {
  shell("ios", [S.SETTINGS_PLUGIN]);
  assert.equal(await S.openAppSettings(fakePlugin(undefined).plugin), true);
});

await check("refused or thrown: resolves false, never throws", async () => {
  shell("ios", [S.SETTINGS_PLUGIN]);
  assert.equal(await S.openAppSettings(fakePlugin({ status: false }).plugin), false);
  assert.equal(await S.openAppSettings(fakePlugin(new Error("not implemented")).plugin), false);
});

await check("without the plugin, opening never calls anything", async () => {
  shell("android", []);
  const f = fakePlugin({ status: true });
  assert.equal(await S.openAppSettings(f.plugin), false);
  assert.equal(f.calls.length, 0);
});

shell(null);
console.log(`\n${passed} passed${process.exitCode ? ", some FAILED" : ""}`);
