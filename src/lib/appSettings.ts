/**
 * Opening Kya & Co.'s own page in the phone's Settings app (backlog 2.11), for
 * the "Notifications are off" card's "Open settings" button.
 *
 * Neither iOS nor Android lets a web view open that page itself, so it goes
 * through the `capacitor-native-settings` plugin, registered by name like
 * DuoBridge: the web bundle doesn't need the package, only the store builds
 * do. Web code reaches every installed build at once, so the button shows only
 * where the build has the plugin; older builds keep the sentence with no
 * button, exactly as before.
 *
 * Kept free of React so `npm run test:app-settings` can read it.
 */
import { isNativeApp, nativePlatform, nativePluginAvailable } from "./nativeApp";

/** The plugin's registered name (`registerPlugin("NativeSettings")` in its own JS). */
export const SETTINGS_PLUGIN = "NativeSettings";

/** The app's own settings page on each platform: "App info" on Android (with
 *  its Notifications row), the app's page in iOS Settings. */
export const APP_SETTINGS_OPTIONS = { optionAndroid: "application_details", optionIOS: "app" } as const;

export type SettingsPlugin = {
  open(options: typeof APP_SETTINGS_OPTIONS): Promise<{ status: boolean } | void>;
};

/** True only in the iPhone or Android app, in a build that has the plugin. */
export function canOpenAppSettings(): boolean {
  if (!isNativeApp()) return false;
  const platform = nativePlatform();
  if (platform !== "ios" && platform !== "android") return false;
  return nativePluginAvailable(SETTINGS_PLUGIN);
}

async function loadPlugin(): Promise<SettingsPlugin> {
  const { registerPlugin } = await import("@capacitor/core");
  return registerPlugin<SettingsPlugin>(SETTINGS_PLUGIN);
}

/**
 * Opens the app's settings page. Resolves false when it can't (no plugin, the
 * phone refused, anything thrown), so the caller can leave the card as it is;
 * the card's sentence already says where to go.
 */
export async function openAppSettings(plugin?: SettingsPlugin): Promise<boolean> {
  if (!canOpenAppSettings()) return false;
  try {
    const p = plugin ?? (await loadPlugin());
    const res = await p.open(APP_SETTINGS_OPTIONS);
    return !(res && res.status === false);
  } catch {
    return false;
  }
}
