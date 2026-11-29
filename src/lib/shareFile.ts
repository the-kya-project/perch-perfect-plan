import { isNativeApp, nativePlatform, nativePluginAvailable } from "@/lib/nativeApp";

// Saving and sharing a file the app made (a share card today; a video card
// later). Everything here takes a generic file: a blob, its name and its type,
// so an MP4 goes through the same code as a PNG.
//
// Why the share sheet gets the file and nothing else: on iOS, a title, text or
// url sent with an image makes the share sheet treat the whole thing as a
// document ("PNG Image · 1.6 MB" with a file icon) and leaves out Save Image.
// Sent alone, the image shows as a photo with Save Image at the top.

export type ShareableFile = {
  blob: Blob;
  /** Ends in the type's extension, e.g. "echo-step-up-story.png". */
  fileName: string;
  /** "image/png" today, "video/mp4" later. Falls back to the blob's type. */
  mimeType?: string;
};

/** What happened, so the screen can say the right thing.
 *  - saved_photos: saved straight to the photo library (an app build with the plugins)
 *  - downloaded: the browser downloaded it
 *  - shared: the share sheet finished, or Android's share menu opened (we can't tell which option was picked)
 *  - cancelled: the person closed the share sheet
 *  - denied: the person said no to photo access */
export type SaveOutcome = "saved_photos" | "downloaded" | "shared" | "cancelled" | "denied";

/** How "Save to Photos" will work on this device. Read after mount only (it
 *  looks at the browser), so the first render matches the server. */
export type SaveRoute = "native_photos" | "native_share" | "share_sheet" | "download";

const EXT_TYPES: Record<string, string> = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", mp4: "video/mp4", mov: "video/quicktime" };

export function fileMimeType(f: ShareableFile): string {
  if (f.mimeType) return f.mimeType;
  if (f.blob.type) return f.blob.type;
  const ext = f.fileName.split(".").pop()?.toLowerCase() ?? "";
  return EXT_TYPES[ext] ?? "application/octet-stream";
}

/** A real File with an explicit type, which iOS needs to show it as a photo. */
export function toFile(f: ShareableFile): File {
  return new File([f.blob], f.fileName, { type: fileMimeType(f) });
}

/** The share data we hand to navigator.share: the files and nothing else. */
export function shareDataFor(file: File): ShareData {
  return { files: [file] };
}

type ShareNav = Navigator & { canShare?: (d: ShareData) => boolean };

/** True when this browser can hand a file of this type to the share sheet. */
export function canShareFile(mimeType = "image/png", fileName = "card.png"): boolean {
  if (typeof navigator === "undefined" || typeof File === "undefined") return false;
  const nav = navigator as ShareNav;
  try {
    return !!nav.share && !!nav.canShare?.(shareDataFor(new File([new Blob()], fileName, { type: mimeType })));
  } catch { return false; }
}

/** iPhone, iPad (which reports itself as a Mac) or the iOS app. */
export function isIOSDevice(): boolean {
  if (typeof navigator === "undefined") return false;
  if (nativePlatform() === "ios") return true;
  const ua = navigator.userAgent || "";
  return /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && (navigator.maxTouchPoints ?? 0) > 1);
}

// ---- The app's native plugins ------------------------------------------------------------------
// Builds from 1.3.0 have @capacitor-community/media (iOS: save to Photos with
// "Add Photos Only" access) and @capgo/capacitor-file-sharer (Android: save to
// the shared Pictures/Movies folders, kept after an uninstall, and Android's
// share menu). Older builds don't, and the web code reaches them too, so every
// native call is behind a check that the build has the plugin. Without it,
// everything works as it did before: the share sheet on iOS, a download
// elsewhere. The native calls themselves are in shareFileNative.ts, loaded
// only inside the app. Plan and steps: docs/share-card-save-to-photos.md.

/** What decides the route. Read from the device by deviceFacts(); tests pass their own. */
export type DeviceFacts = {
  platform: string; // "ios" | "android" | "web"
  nativeApp: boolean;
  /** Android's major version from the web view's user agent, or null when it can't be read. */
  androidMajor: number | null;
  hasMedia: boolean; // @capacitor-community/media in this build
  hasFileSharer: boolean; // @capgo/capacitor-file-sharer in this build
  iosDevice: boolean;
  canShareWeb: boolean; // navigator.share can take this file
};

/** Android's major version from a user agent ("… Android 12; …" → 12). */
export function androidMajorFrom(ua: string): number | null {
  const m = /Android (\d+)/.exec(ua);
  return m ? Number(m[1]) : null;
}

export function deviceFacts(mimeType = "image/png", fileName = "card.png"): DeviceFacts {
  const ua = typeof navigator === "undefined" ? "" : navigator.userAgent || "";
  return {
    platform: nativePlatform(),
    nativeApp: isNativeApp(),
    androidMajor: androidMajorFrom(ua),
    hasMedia: nativePluginAvailable("Media"),
    hasFileSharer: nativePluginAvailable("FileSharer"),
    iosDevice: isIOSDevice(),
    canShareWeb: canShareFile(mimeType, fileName),
  };
}

/** True in the iOS app builds that can't save to Photos: everything before
 *  1.3.0. Those builds have no photo permission text
 *  (NSPhotoLibraryAddUsageDescription), and without it iOS leaves Save Image
 *  out of the share sheet (it shows Print instead; checked in the iOS
 *  Simulator, Nov 2026). Builds from 1.3.0 carry the text and the media
 *  plugin, so the plugin's presence tells them apart. Safari and the PWA have
 *  their own permission, so this is false there. Read after mount. */
export function saveUnavailableHere(): boolean {
  return isNativeApp() && nativePlatform() === "ios" && !nativePluginAvailable("Media");
}

/** Android 10 is where saving to the shared folders needs no permission. Below
 *  it, the plugin would need the storage permission (which we remove), so
 *  those phones get the share menu instead. An unreadable version counts as old. */
const ANDROID_SHARED_SAVE_MIN = 10;

/** How "Save to Photos" works on this device:
 *  - iOS app with the media plugin: straight to Photos
 *  - Android app (10+) with file-sharer: straight to Pictures/Movies
 *  - Android app (9 and below) with file-sharer: Android's share menu
 *  - iOS without the plugin (old app, Safari, PWA): the share sheet, where the person taps Save Image
 *  - everywhere else: a download */
export function pickSaveRoute(d: DeviceFacts): SaveRoute {
  if (d.nativeApp && d.platform === "ios" && d.hasMedia) return "native_photos";
  if (d.nativeApp && d.platform === "android" && d.hasFileSharer) {
    return (d.androidMajor ?? 0) >= ANDROID_SHARED_SAVE_MIN ? "native_photos" : "native_share";
  }
  if (d.iosDevice && d.canShareWeb) return "share_sheet";
  return "download";
}

/** How "Share" works: Android's share menu in an Android app with file-sharer,
 *  otherwise the web share sheet where it can take the file, otherwise a download. */
export function pickShareRoute(d: DeviceFacts): SaveRoute {
  if (d.nativeApp && d.platform === "android" && d.hasFileSharer) return "native_share";
  if (d.canShareWeb) return "share_sheet";
  return "download";
}

/** How "Save to Photos" works here (see pickSaveRoute). Read after mount. */
export function saveRoute(mimeType = "image/png"): SaveRoute {
  return pickSaveRoute(deviceFacts(mimeType));
}

const loadNative = () => import("@/lib/shareFileNative");

/** Start a browser download of the file. */
export function downloadFile(f: ShareableFile): SaveOutcome {
  const url = URL.createObjectURL(f.blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = f.fileName;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return "downloaded";
}

/** Open the share sheet with only the file. Closing it is "cancelled", not an error. */
export async function openShareSheet(f: ShareableFile): Promise<SaveOutcome> {
  try {
    await navigator.share(shareDataFor(toFile(f)));
    return "shared";
  } catch (e) {
    if ((e as { name?: string })?.name === "AbortError") return "cancelled";
    throw e;
  }
}

/** The web routes, exactly as before the native plugins: the share sheet where
 *  the browser can share this file, a download where it can't. */
async function webShare(f: ShareableFile): Promise<SaveOutcome> {
  if (canShareFile(fileMimeType(f), f.fileName)) return openShareSheet(f);
  return downloadFile(f);
}

/** "Share": see pickShareRoute. If Android's share menu fails, it falls back
 *  to the web route, which is what Share did before the plugin. */
export async function shareFile(f: ShareableFile): Promise<SaveOutcome> {
  if (pickShareRoute(deviceFacts(fileMimeType(f), f.fileName)) === "native_share") {
    try { return await (await loadNative()).nativeShare(f); }
    catch { /* fall back to the web route below */ }
  }
  return webShare(f);
}

/** "Save to Photos": see pickSaveRoute. A native save that fails for any
 *  reason but a "no" falls back: Android to its share menu, then to the web
 *  routes; iOS to the share sheet. */
export async function saveFile(f: ShareableFile): Promise<SaveOutcome> {
  const d = deviceFacts(fileMimeType(f), f.fileName);
  const route = pickSaveRoute(d);
  if (route === "native_photos") {
    try { return await (await loadNative()).nativeSaveToPhotos(f, d.platform); }
    catch { /* fall through */ }
    if (d.platform === "android") return shareFile(f);
    if (d.canShareWeb) return openShareSheet(f);
    return downloadFile(f);
  }
  if (route === "native_share") return shareFile(f);
  if (route === "share_sheet") return openShareSheet(f);
  return downloadFile(f);
}
