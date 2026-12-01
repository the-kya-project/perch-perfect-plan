/**
 * Native guard for Save to Photos: fails, in plain words, if a plugin update or
 * a native file change could quietly move where cards are saved, ask to read
 * people's photos, or bring back a storage prompt.
 *
 *   npm run test:native-media
 *
 * Reads the installed packages (node_modules) and our native files only; it
 * doesn't build the app. After building, still check the merged Android
 * manifest (docs/share-card-save-to-photos.md, the store steps).
 *
 * Plain asserts, since the repo carries no test runner. Exits non-zero on failure.
 */
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

let passed = 0;
function check(name: string, fn: () => void) {
  try { fn(); passed++; console.log(`  ok   ${name}`); }
  catch (e) { console.error(`  FAIL ${name}`); console.error((e as Error).message); process.exitCode = 1; }
}
const read = (p: string) => readFileSync(p, "utf8");

// The versions we checked by hand. Updating one is a deliberate step: re-read
// its save code and manifest, update this list, and test on a phone.
const PINNED: Record<string, string> = {
  "@capacitor-community/media": "9.1.0",
  "@capgo/capacitor-file-sharer": "8.1.18",
  "@capacitor/filesystem": "8.1.6",
};

// Permissions that let an app READ the photo library. Google restricts them,
// and the app never reads photos.
const READ_PERMISSIONS = ["READ_MEDIA_IMAGES", "READ_MEDIA_VIDEO", "READ_MEDIA_VISUAL_USER_SELECTED", "READ_EXTERNAL_STORAGE"];

const pkg = JSON.parse(read("package.json")) as { dependencies: Record<string, string> };

console.log("Plugin versions");
for (const [name, version] of Object.entries(PINNED)) {
  check(`${name} is pinned to exactly ${version} in package.json`, () => {
    assert.equal(pkg.dependencies[name], version, `package.json has "${pkg.dependencies[name]}". Pin it to "${version}" (no ^ or ~), or re-check the new version and update this test.`);
  });
  check(`${name} ${version} is the version installed`, () => {
    const installed = JSON.parse(read(`node_modules/${name}/package.json`)).version;
    assert.equal(installed, version, `node_modules has ${installed}. Run npm ci, or re-check the new version and update this test.`);
  });
}

console.log("Where Android saves");
const sharer = read("node_modules/@capgo/capacitor-file-sharer/android/src/main/java/app/capgo/filesharer/FileSharerPlugin.java");
check("file-sharer still saves on Android 10+ through MediaStore into a folder we name", () => {
  for (const needle of ["Build.VERSION_CODES.Q", "saveWithMediaStore", "MediaStore.MediaColumns.RELATIVE_PATH", "MediaStore.MediaColumns.IS_PENDING", "\"relativePath\""]) {
    assert.ok(sharer.includes(needle), `FileSharerPlugin.java no longer has ${needle}. Cards might not land in Pictures/Kya & Co. or Movies/Kya & Co. any more.`);
  }
});
check("file-sharer still puts images in the Images collection and videos in Video", () => {
  assert.ok(sharer.includes("MediaStore.Images.Media.getContentUri") && sharer.includes("MediaStore.Video.Media.getContentUri"), "The collections changed.");
});
check("file-sharer's share still copies into the app's private cache (works on Android 7–9, no permission)", () => {
  assert.ok(sharer.includes("getContext().getCacheDir()") && sharer.includes("FileSharerProvider.getUriForFile"), "The share path changed. Re-check it on Android 7–9.");
});

console.log("Where iOS saves");
const media = read("node_modules/@capacitor-community/media/ios/Sources/MediaPlugin/MediaPlugin.swift");
check("the media plugin still saves photos and videos with add-only access", () => {
  assert.ok(/func savePhoto[\s\S]*?checkAuthorization\(permission: \.addOnly/.test(media), "savePhoto no longer asks for .addOnly.");
  assert.ok(/func saveVideo[\s\S]*?checkAuthorization\(permission: \.addOnly/.test(media), "saveVideo no longer asks for .addOnly.");
});
check("the media plugin still reports a 'no' as accessDenied (the app shows the Settings steps)", () => {
  assert.ok(media.includes('EC_ACCESS_DENIED = "accessDenied"'), "The denied code changed. Update isAccessDenied in src/lib/shareFileNative.ts.");
});

console.log("Permissions");
for (const name of Object.keys(PINNED)) {
  const manifest = `node_modules/${name}/android/src/main/AndroidManifest.xml`;
  check(`${name} adds no photo-reading permission on Android`, () => {
    const text = existsSync(manifest) ? read(manifest) : "";
    for (const perm of READ_PERMISSIONS) assert.ok(!text.includes(perm), `${manifest} asks for ${perm}.`);
  });
}
const appManifest = read("android/app/src/main/AndroidManifest.xml");
check("our Android manifest removes WRITE_ and READ_EXTERNAL_STORAGE (no storage prompt on Android 9 and below)", () => {
  // Android's manifest merger adds READ_EXTERNAL_STORAGE by itself ("IMPLIED")
  // whenever a library asks for WRITE, so both lines are needed.
  for (const perm of ["WRITE_EXTERNAL_STORAGE", "READ_EXTERNAL_STORAGE"]) {
    assert.ok(new RegExp(`<uses-permission\\s+android:name="android\\.permission\\.${perm}"\\s+tools:node="remove"\\s*/>`).test(appManifest), `The tools:node="remove" line for ${perm} is missing.`);
  }
  assert.ok(appManifest.includes('xmlns:tools="http://schemas.android.com/tools"'), "The tools namespace is missing.");
});
check("our Android manifest asks for no photo-reading permission", () => {
  for (const perm of READ_PERMISSIONS) assert.ok(!new RegExp(`<uses-permission[^>]*${perm}(?![^>]*tools:node="remove")`).test(appManifest), `AndroidManifest.xml asks for ${perm}.`);
});
const plist = read("ios/App/App/Info.plist");
check("Info.plist has the add-only photo text and never the full-access one", () => {
  assert.ok(plist.includes("<key>NSPhotoLibraryAddUsageDescription</key>"), "NSPhotoLibraryAddUsageDescription is missing.");
  assert.ok(!plist.includes("<key>NSPhotoLibraryUsageDescription</key>"), "NSPhotoLibraryUsageDescription (full library access) must not be added.");
});
for (const lang of ["en", "nl"]) {
  check(`the ${lang} InfoPlist.strings has the photo text`, () => {
    assert.ok(read(`ios/App/App/${lang}.lproj/InfoPlist.strings`).includes('"NSPhotoLibraryAddUsageDescription"'));
  });
}

console.log("Registered in the iOS build");
const capConfig = "ios/App/App/capacitor.config.json";
check("cap sync lists MediaPlugin, FileSharerPlugin and FilesystemPlugin (skipped until cap sync has run)", () => {
  if (!existsSync(capConfig)) { console.log("       (no ios/App/App/capacitor.config.json: run npx cap sync ios before archiving)"); return; }
  const list = (JSON.parse(read(capConfig)).packageClassList ?? []) as string[];
  for (const cls of ["MediaPlugin", "FileSharerPlugin", "FilesystemPlugin"]) assert.ok(list.includes(cls), `${cls} is missing from packageClassList. Run npx cap sync ios.`);
});

console.log(`\n${passed} passed`);
