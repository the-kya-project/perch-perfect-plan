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
 *  - saved_photos: saved straight to the photo library (native app, once it has the plugin)
 *  - downloaded: the browser downloaded it
 *  - shared: the share sheet finished (we can't tell which option was picked)
 *  - cancelled: the person closed the share sheet
 *  - denied: the person said no to photo access */
export type SaveOutcome = "saved_photos" | "downloaded" | "shared" | "cancelled" | "denied";

/** How "Save to Photos" will work on this device. Read after mount only (it
 *  looks at the browser), so the first render matches the server. */
export type SaveRoute = "native_photos" | "share_sheet" | "download";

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

// ---- Native photo library ---------------------------------------------------------------------
// The app's native builds don't have a photo-library plugin yet, so this is
// always false and "Save to Photos" uses the share sheet (iOS) or a download.
// When a build with @capacitor-community/media ships, fill in nativeSaveToPhotos
// and the button saves straight to Photos on builds that have it, with no web
// change for the others. Steps: docs/share-card-save-to-photos.md.
export function nativePhotoSaveAvailable(): boolean {
  // Becomes: isNativeApp() && nativePluginAvailable("Media")
  return false;
}

async function nativeSaveToPhotos(f: ShareableFile): Promise<SaveOutcome> {
  void f;
  throw new Error("No photo-library plugin in this build.");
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

/** How "Save to Photos" works here: straight to Photos in a native build that
 *  can, the share sheet on iOS (Save Image is the only way into Photos from a
 *  web page), and a download everywhere else (desktop, Android). */
export function saveRoute(mimeType = "image/png"): SaveRoute {
  if (nativePhotoSaveAvailable()) return "native_photos";
  if (isIOSDevice() && canShareFile(mimeType)) return "share_sheet";
  return "download";
}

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

/** "Share": the share sheet where the browser can share this file, a download where it can't. */
export async function shareFile(f: ShareableFile): Promise<SaveOutcome> {
  if (canShareFile(fileMimeType(f), f.fileName)) return openShareSheet(f);
  return downloadFile(f);
}

/** "Save to Photos": see saveRoute. A native save that fails for any reason
 *  but a "no" falls back to the share sheet or a download. */
export async function saveFile(f: ShareableFile): Promise<SaveOutcome> {
  const route = saveRoute(fileMimeType(f));
  if (route === "native_photos") {
    try { return await nativeSaveToPhotos(f); }
    catch { /* fall through to the web routes */ }
    if (isIOSDevice() && canShareFile(fileMimeType(f), f.fileName)) return openShareSheet(f);
    return downloadFile(f);
  }
  if (route === "share_sheet") return openShareSheet(f);
  return downloadFile(f);
}
