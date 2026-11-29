/**
 * Save to Photos and Share: which way each device goes, and what each plugin is sent.
 *
 *   npm run test:share-file
 *
 * Pins src/lib/shareFile.ts (the routes) and src/lib/shareFileNative.ts (the
 * plugin calls):
 * - The iOS app with the media plugin saves straight to Photos, with no album
 *   (that keeps iOS on "Add Photos Only" access), photos and videos alike.
 * - The Android app (10 and later) with file-sharer saves into
 *   Pictures/Kya & Co. or Movies/Kya & Co.; 9 and below (or an unreadable
 *   version) get Android's share menu instead, so nobody is asked for storage.
 * - App builds without the plugins, Safari, the PWA and desktop work exactly as
 *   before: the share sheet on iOS, a download elsewhere.
 * - Share, wherever it goes, never sends a title or text with the file.
 *
 * Plain asserts, since the repo carries no test runner. Exits non-zero on failure.
 */
import assert from "node:assert/strict";
import { androidMajorFrom, pickSaveRoute, pickShareRoute, saveFile, shareDataFor, shareFile, type DeviceFacts } from "@/lib/shareFile";
import { ANDROID_ALBUM, CHUNK_BYTES, androidRelativePath, isAccessDenied, saveCallFor, shareCallFor } from "@/lib/shareFileNative";

let passed = 0;
async function check(name: string, fn: () => void | Promise<void>) {
  try { await fn(); passed++; console.log(`  ok   ${name}`); }
  catch (e) { console.error(`  FAIL ${name}`); console.error(e); process.exitCode = 1; }
}

const base: DeviceFacts = { platform: "web", nativeApp: false, androidMajor: null, hasMedia: false, hasFileSharer: false, iosDevice: false, canShareWeb: false };
const iosApp = (over: Partial<DeviceFacts> = {}): DeviceFacts => ({ ...base, platform: "ios", nativeApp: true, iosDevice: true, canShareWeb: true, ...over });
const androidApp = (over: Partial<DeviceFacts> = {}): DeviceFacts => ({ ...base, platform: "android", nativeApp: true, androidMajor: 14, ...over });

const png = { blob: new Blob([new Uint8Array([1, 2, 3])], { type: "image/png" }), fileName: "echo-step-up-post.png", mimeType: "image/png" };
const mp4 = { blob: new Blob([new Uint8Array([1, 2, 3])], { type: "video/mp4" }), fileName: "echo-step-up-story.mp4", mimeType: "video/mp4" };

console.log("Save to Photos routes");
check("iOS app with the media plugin saves straight to Photos", () => assert.equal(pickSaveRoute(iosApp({ hasMedia: true })), "native_photos"));
check("iOS app without it (builds before 1.3.0) keeps the share sheet", () => assert.equal(pickSaveRoute(iosApp()), "share_sheet"));
check("iPhone Safari and the PWA keep the share sheet", () => assert.equal(pickSaveRoute({ ...base, iosDevice: true, canShareWeb: true }), "share_sheet"));
check("Android app 10+ with file-sharer saves straight to Pictures/Movies", () => {
  for (const v of [10, 11, 14, 17]) assert.equal(pickSaveRoute(androidApp({ hasFileSharer: true, androidMajor: v })), "native_photos", `Android ${v}`);
});
check("Android app 7–9 with file-sharer opens the share menu (no storage prompt)", () => {
  for (const v of [7, 8, 9]) assert.equal(pickSaveRoute(androidApp({ hasFileSharer: true, androidMajor: v })), "native_share", `Android ${v}`);
});
check("an unreadable Android version counts as old", () => assert.equal(pickSaveRoute(androidApp({ hasFileSharer: true, androidMajor: null })), "native_share"));
check("Android app without file-sharer behaves as before (download)", () => assert.equal(pickSaveRoute(androidApp()), "download"));
check("the iOS plugin never drives Android, and the reverse", () => {
  assert.equal(pickSaveRoute(androidApp({ hasMedia: true })), "download");
  assert.equal(pickSaveRoute(iosApp({ hasFileSharer: true })), "share_sheet");
});
check("desktop and Android browsers download", () => {
  assert.equal(pickSaveRoute({ ...base, canShareWeb: true }), "download");
  assert.equal(pickSaveRoute({ ...base, platform: "web", androidMajor: 14 }), "download");
});

console.log("Share routes");
check("Android app with file-sharer uses Android's share menu", () => assert.equal(pickShareRoute(androidApp({ hasFileSharer: true })), "native_share"));
check("Android 7–9 too (the share menu is the fallback there)", () => assert.equal(pickShareRoute(androidApp({ hasFileSharer: true, androidMajor: 7 })), "native_share"));
check("iOS (app, Safari, PWA) keeps the web share sheet", () => {
  assert.equal(pickShareRoute(iosApp({ hasMedia: true })), "share_sheet");
  assert.equal(pickShareRoute(iosApp()), "share_sheet");
});
check("without a share sheet, Share downloads (as before)", () => {
  assert.equal(pickShareRoute(androidApp()), "download");
  assert.equal(pickShareRoute(base), "download");
});

console.log("What the plugins are sent");
check("iOS photo: Media.savePhoto with only the path (no album, so add-only)", () => {
  assert.deepEqual(saveCallFor("ios", "file:///c/a.png", png), { plugin: "Media", method: "savePhoto", options: { path: "file:///c/a.png" } });
});
check("iOS video: Media.saveVideo with only the path", () => {
  assert.deepEqual(saveCallFor("ios", "file:///c/a.mp4", mp4), { plugin: "Media", method: "saveVideo", options: { path: "file:///c/a.mp4" } });
});
check("Android photo goes to Pictures/Kya & Co., video to Movies/Kya & Co.", () => {
  assert.equal(ANDROID_ALBUM, "Kya & Co.");
  assert.equal(androidRelativePath("image/png"), "Pictures/Kya & Co.");
  assert.equal(androidRelativePath("video/mp4"), "Movies/Kya & Co.");
  assert.deepEqual(saveCallFor("android", "file:///c/a.png", png), {
    plugin: "FileSharer", method: "save",
    options: { path: "file:///c/a.png", filename: "echo-step-up-post.png", contentType: "image/png", android: { relativePath: "Pictures/Kya & Co." } },
  });
  assert.equal(saveCallFor("android", "file:///c/a.mp4", mp4).options.android?.relativePath, "Movies/Kya & Co.");
});
check("Android share: the file alone, no title, text or subject", () => {
  const call = shareCallFor("file:///c/a.png", png);
  assert.deepEqual(Object.keys(call.options).sort(), ["contentType", "filename", "path"]);
});
check("the web share sheet gets the file alone", () => {
  assert.deepEqual(Object.keys(shareDataFor(new File([png.blob], png.fileName, { type: "image/png" }))), ["files"]);
});
check("a 'no' to photo access is recognized; other errors aren't", () => {
  assert.equal(isAccessDenied({ code: "accessDenied", message: "Access to photos not allowed by user" }), true);
  assert.equal(isAccessDenied(new Error("Access to photos not allowed by user")), true);
  assert.equal(isAccessDenied({ code: "filesystemError", message: "Unable to save image to album" }), false);
  assert.equal(isAccessDenied(null), false);
});
check("cache pieces are a multiple of 3 bytes (clean base64) and about 1 MB", () => {
  assert.equal(CHUNK_BYTES % 3, 0);
  assert.ok(CHUNK_BYTES > 900_000 && CHUNK_BYTES < 1_100_000);
});
check("Android's version is read from the web view's user agent", () => {
  assert.equal(androidMajorFrom("Mozilla/5.0 (Linux; Android 9; SM-G960F Build/PPR1; wv) AppleWebKit/537.36"), 9);
  assert.equal(androidMajorFrom("Mozilla/5.0 (Linux; Android 14; Pixel 8; wv) AppleWebKit/537.36"), 14);
  assert.equal(androidMajorFrom("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)"), null);
});

console.log("When the native call fails, it falls back to what happened before");
// An Android app build with file-sharer, where the plugin call fails (here
// because Node has no FileReader, so writing the cache file throws first). The
// result must be today's behavior, the web route, never an error.
{
  const g = globalThis as Record<string, unknown>;
  const clicks: string[] = [];
  g.window = { Capacitor: { isNativePlatform: () => true, getPlatform: () => "android", isPluginAvailable: (n: string) => n === "FileSharer" } };
  Object.defineProperty(globalThis, "navigator", { value: { userAgent: "Mozilla/5.0 (Linux; Android 8; wv)" }, configurable: true });
  g.document = { createElement: () => ({ click() { clicks.push("download"); }, remove() {} }), body: { appendChild() {} } };
  await check("Share on Android: a failed share menu falls back to the old route", async () => {
    assert.equal(await shareFile(png), "downloaded");
    assert.deepEqual(clicks, ["download"]);
  });
  await check("Save on Android 7–9: a failed share menu falls back to the old route", async () => {
    clicks.length = 0;
    assert.equal(await saveFile(png), "downloaded");
    assert.deepEqual(clicks, ["download"]);
  });
  await check("Save on Android 10+: a failed save tries the share menu, then the old route", async () => {
    clicks.length = 0;
    Object.defineProperty(globalThis, "navigator", { value: { userAgent: "Mozilla/5.0 (Linux; Android 14; wv)" }, configurable: true });
    assert.equal(await saveFile(mp4), "downloaded");
    assert.deepEqual(clicks, ["download"]);
  });
}

console.log(`\n${passed} passed`);
