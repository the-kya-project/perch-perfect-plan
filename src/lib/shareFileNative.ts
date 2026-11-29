import { Directory, Filesystem } from "@capacitor/filesystem";
import { Media } from "@capacitor-community/media";
import { FileSharer } from "@capgo/capacitor-file-sharer";
import { fileMimeType, type SaveOutcome, type ShareableFile } from "@/lib/shareFile";

// The native half of shareFile.ts: only ever loaded inside the iOS or Android
// app (shareFile.ts imports it dynamically, after checking the build has the
// plugins), so the website never downloads it.
//
// Every save and share goes the same way:
//   1. Write the card to the app's cache folder, a piece at a time, so a long
//      video is never one huge string crossing into native code.
//   2. Hand the plugin that file's address.
//   3. Delete the cache copy.

/** The folder, inside Android's shared Pictures or Movies, that cards go in. */
export const ANDROID_ALBUM = "Kya & Co.";

/** About 1 MB per piece. A multiple of 3, so each piece turns into base64 on
 *  its own without padding in the middle of the file. */
export const CHUNK_BYTES = 3 * 349_525;

const CACHE_FOLDER = "kya-share";

const isVideo = (mimeType: string) => mimeType.startsWith("video/");

/** Where Android puts the card: Pictures/Kya & Co. or Movies/Kya & Co. */
export function androidRelativePath(mimeType: string): string {
  return `${isVideo(mimeType) ? "Movies" : "Pictures"}/${ANDROID_ALBUM}`;
}

/** The plugin call that saves a file already in the cache at `uri`. Kept apart
 *  from the call itself so the test can check exactly what each platform is sent. */
export function saveCallFor(platform: string, uri: string, f: ShareableFile) {
  const mimeType = fileMimeType(f);
  if (platform === "ios") {
    // No albumIdentifier: that keeps iOS on "Add Photos Only" access.
    return { plugin: "Media" as const, method: isVideo(mimeType) ? ("saveVideo" as const) : ("savePhoto" as const), options: { path: uri } };
  }
  return {
    plugin: "FileSharer" as const,
    method: "save" as const,
    options: { path: uri, filename: f.fileName, contentType: mimeType, android: { relativePath: androidRelativePath(mimeType) } },
  };
}

/** The share call: the file alone, no title or text (the same rule as the
 *  web share sheet). */
export function shareCallFor(uri: string, f: ShareableFile) {
  return { plugin: "FileSharer" as const, method: "share" as const, options: { path: uri, filename: f.fileName, contentType: fileMimeType(f) } };
}

/** True when a plugin error means the person said no to photo access. */
export function isAccessDenied(e: unknown): boolean {
  const err = e as { code?: string; message?: string } | null;
  return err?.code === "accessDenied" || /not allowed by user|denied/i.test(err?.message ?? "");
}

function blobPieceToBase64(piece: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => {
      const s = String(r.result ?? "");
      resolve(s.slice(s.indexOf(",") + 1));
    };
    r.onerror = () => reject(r.error ?? new Error("Couldn't read the card."));
    r.readAsDataURL(piece);
  });
}

/** Write the file to the cache folder and return its file:// address and cache path. */
async function writeToCache(f: ShareableFile): Promise<{ uri: string; path: string }> {
  const path = `${CACHE_FOLDER}/${Date.now()}-${f.fileName}`;
  const first = await blobPieceToBase64(f.blob.slice(0, CHUNK_BYTES));
  await Filesystem.writeFile({ path, data: first, directory: Directory.Cache, recursive: true });
  for (let at = CHUNK_BYTES; at < f.blob.size; at += CHUNK_BYTES) {
    const data = await blobPieceToBase64(f.blob.slice(at, at + CHUNK_BYTES));
    await Filesystem.appendFile({ path, data, directory: Directory.Cache });
  }
  const { uri } = await Filesystem.getUri({ path, directory: Directory.Cache });
  return { uri, path };
}

async function removeFromCache(path: string) {
  try { await Filesystem.deleteFile({ path, directory: Directory.Cache }); } catch { /* the OS clears the cache anyway */ }
}

/** Save straight to the photo library. Returns "saved_photos", "denied" when
 *  the person said no, and throws for anything else (the caller falls back). */
export async function nativeSaveToPhotos(f: ShareableFile, platform: string): Promise<SaveOutcome> {
  const { uri, path } = await writeToCache(f);
  try {
    const call = saveCallFor(platform, uri, f);
    if (call.plugin === "Media") {
      if (call.method === "saveVideo") await Media.saveVideo(call.options);
      else await Media.savePhoto(call.options);
    } else {
      await FileSharer.save(call.options);
    }
    return "saved_photos";
  } catch (e) {
    if (isAccessDenied(e)) return "denied";
    throw e;
  } finally {
    await removeFromCache(path);
  }
}

/** Open Android's share menu with the file attached. The plugin copies the file
 *  into its own folder before the menu opens, so our cache copy can go after. */
export async function nativeShare(f: ShareableFile): Promise<SaveOutcome> {
  const { uri, path } = await writeToCache(f);
  try {
    const call = shareCallFor(uri, f);
    await FileSharer.share(call.options);
    return "shared";
  } finally {
    await removeFromCache(path);
  }
}
