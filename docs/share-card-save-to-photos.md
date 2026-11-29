# Share cards: Save to Photos

How "Save to Photos" and "Share" work on the share card screen (`/flock/journeys/<id>/card`), and the plan for the native build that saves straight to Photos.

## Why "Save Image" was missing on iPhone

**Corrected Nov 29, 2026, after testing in the iOS Simulator (iOS 26.5).** The first diagnosis was wrong: a title sent with the image does **not** hide Save Image.

**The real cause:** iOS leaves Save Image out of the share sheet when the app has no photo permission text (`NSPhotoLibraryAddUsageDescription` in `Info.plist`), and puts Print in its place. The App Store app (1.2.0) doesn't have that text, so the app never offers Save Image, however the web page shares. Safari has its own permission text, so on the website Save Image shows either way.

| Test (same 1.7 MB PNG) | Save Image shown? |
|---|---|
| Safari, file only | Yes |
| Safari, file + title | Yes |
| App web view, with `NSPhotoLibraryAddUsageDescription` | Yes |
| App web view, without it (today's App Store app) | **No** (Print instead) |

The header always reads "PNG Image · 1.7 MB" with a file icon. That's how iOS 26 shows any shared file, not a sign that something is wrong. Save Image sits in the bottom row of actions.

**What fixes it:** the 1.3.0 store build, which adds that text ([#609](https://github.com/the-kya-project/perch-perfect-plan/pull/609)). No web change can fix it in today's app. PR #606's change (the file alone, no title) does no harm and stays.

## What each button does now (PR #606, web only)

The code is `src/lib/shareFile.ts`. It takes any file (`{ blob, fileName, mimeType }`), so a video card (`video/mp4`) can use it later without a rewrite.

| Where | Save to Photos | Share |
|---|---|---|
| iOS app, today's builds | Opens the share sheet with only the image. The person taps Save Image | Share sheet with only the image |
| iPhone/iPad Safari, home-screen PWA | Same as the iOS app | Same as the iOS app |
| Desktop browsers | Reads "Save image" and downloads the PNG | Share sheet where the browser has one, otherwise a download |
| Android browser | Reads "Save image" and downloads the PNG to Downloads (Google Photos lists it under device folders) | Share sheet |
| Android app, today's builds | Reads "Save image" and tries a download. **Nothing happens**, because Android's in-app web view supports neither downloads nor the web share sheet. This was already broken before #606 | Same: nothing happens |

On iOS a web page can't put a file in Photos itself. So "Save to Photos" there opens the share sheet, and the line under the buttons says "Tap Save Image in the menu that opens to add the card to your Photos." The app can't tell which option was picked in the sheet, so it shows no "Saved" message afterwards.

---

## The native build (approved Nov 29; built in [#609](https://github.com/the-kya-project/perch-perfect-plan/pull/609), not released)

Built in [#609](https://github.com/the-kya-project/perch-perfect-plan/pull/609) (held for Brittany), on top of #606. Nothing has been archived, uploaded or submitted. It needs a new App Store build and a new Play Store build.

**What building it showed:**
- Android's manifest merger adds `READ_EXTERNAL_STORAGE` by itself whenever a library asks for `WRITE_EXTERNAL_STORAGE`, so `AndroidManifest.xml` removes both.
- The media plugin brings SDWebImage 5.21.7 into the iOS build.
- The routes live in `src/lib/shareFile.ts`, and the plugin calls in `src/lib/shareFileNative.ts`, which only the app loads.
- Nothing else in the app needs the storage permission. The current release has none, and Capacitor's camera and file chooser use the app's own folders.
- file-sharer's `share()` works on Android 7–9 from its code (no version branches, private cache, FileProvider). It isn't tested on a device, and if it fails, Share and Save fall back to today's behavior.

### What it does

1. **Save to Photos saves straight to the photo library** in the iOS and Android apps, for images (PNG now) and videos (MP4, for the video share cards). There's no share sheet, and the app shows "Saved to your Photos."
2. **On Android, saved cards stay when the app is uninstalled,** like any other picture. Images go to a "Kya & Co." album in the shared Pictures folder, and videos go to "Kya & Co." in the shared Movies folder.
3. **iOS asks only for "Add Photos Only" access** (write-only). It never asks to see the person's library.
4. **Share works in the Android app.** It opens Android's own share menu with the card (image or video) attached. Today it does nothing.
5. **The app never asks to read photos,** on either platform.
6. **Older app versions keep working.** People who haven't updated get exactly what #606 gives them. On iOS that's the share sheet with Save Image. On Android, nothing changes, because the old builds can't be fixed from the web.
7. **If someone says no to photo access** (iOS), the app explains where to allow it in Settings, with the approved copy, rather than failing silently.

### Recommended plugins

| Job | Plugin | Why |
|---|---|---|
| **iPhone:** save an image or video to Photos | **`@capacitor-community/media`** (9.1.0) | Saves photos (`savePhoto`) and videos (`saveVideo`). With no album named and only `NSPhotoLibraryAddUsageDescription` in `Info.plist`, iOS asks for **add-only** access. It supports Capacitor 8 (we're on 8.5.3) and ships a `Package.swift`, which our iOS project needs (it uses Swift Package Manager, `ios/App/CapApp-SPM`). Maintained by the Capacitor community. |
| **Android:** save an image or video to Photos, and share it | **`@capgo/capacitor-file-sharer`** (8.1.18) | Its `save()` uses Android's standard MediaStore approach: images go into the shared Pictures collection and videos into Movies, in a folder we name (`android.relativePath`), so they survive an uninstall. On Android 10 and later it needs **no permission at all**. Its `share()` opens Android's share menu with a real file attached, so it covers Share too, and we don't need `@capacitor/share`. It works with Capacitor 8 and ships a `Package.swift`. It's from Capgo, who also make the sign-in plugin we already use (`@capgo/capacitor-social-login`), and it was last published Nov 12, 2026. License MPL-2.0, which is fine for using it as it is. |
| Hand the file from the web page to the native side | **`@capacitor/filesystem`** (8.1.6, official) | Writes the card to the app's cache folder, so the plugins get a file path instead of one huge text string. This matters for videos (see "Risks"). |

**How the two save plugins compare on Android:**

| | `@capacitor-community/media` | `@capgo/capacitor-file-sharer` |
|---|---|---|
| Where Android saves | The app's own media folder (`Android/media/<app>/…`) | The shared Pictures and Movies folders, through MediaStore |
| Kept after uninstall | **No**, Android deletes the folder | **Yes** |
| Permission on Android 10+ | None | None |
| Album / folder name | Yes (`createAlbum`) | Yes (`android.relativePath`, e.g. `Pictures/Kya & Co.`) |
| Images and MP4 | Yes | Yes (picked from the file's type) |
| Share menu | No | Yes |
| Android 9 and below | Saves without a permission (app folder) | Writes to the public folder, but doesn't ask for the storage permission it needs, doesn't use our folder name, and doesn't tell the gallery about the file. See below |

So on Android, file-sharer does what you want and the media plugin doesn't. On iPhone, file-sharer's `save()` only opens the share sheet, so it can't save to Photos itself. **iPhone stays on `@capacitor-community/media`,** and Android uses file-sharer.

**Plugins I ruled out:**
- `@capgo/capacitor-photo-library` asks to read the photo library (`READ_MEDIA_IMAGES` and `READ_MEDIA_VIDEO`), which Google restricts.
- `@odion-cloud/capacitor-mediastore` supports only Capacitor 6, was last updated June 2025 and has no `Package.swift`.
- `@agorapulse/capacitor-mediastore` and `@cotecna/capacitor-mediastore` haven't been updated since 2023 and 2024.

**Our own Android code isn't needed,** because a maintained plugin covers it. If file-sharer were ever abandoned, the fallback is one small Kotlin file doing the same MediaStore save (about 60 lines), with a test. We'd only write that then.

### Android 9 and below (the storage permission)

- **Who it affects:** nobody today. In PostHog, the Android app was used by 24 people in the last 90 days (Nov 2026), all on Android 11 or later (11, 12, 13, 15, 16, 17). No one used it on Android 9 or below. The app supports Android 7 and up (`minSdkVersion 24`). Two people opened the website in a browser on Android 7 and 9, but this change is only for the app.
- **What Android 9 and below would need:** saving to the shared Pictures folder there needs the "storage" permission (`WRITE_EXTERNAL_STORAGE`), with a system prompt. **Android writes that prompt and we can't change it.** It reads roughly "Allow Kya & Co. to access photos, media, and files on your device?" with Deny and Allow. It sounds broader than what we do, which is a reason to avoid it.
- **Recommendation: no prompt.** On Android 9 and below, Save to Photos opens the share menu instead. Most phones list Google Photos or Gallery there ("Upload to Photos"). We also remove the plugin's `WRITE_EXTERNAL_STORAGE` line from the final app (`tools:node="remove"` in our `AndroidManifest.xml`). Then the Play listing shows no storage permission and nobody is ever asked. If old phones ever matter, we can revisit.
- **Copy:** this needs no new wording. The approved "Saved to your Photos." shows on Android 10 and later, and on 9 and below the share menu opens. Android shows no permission prompt and has no permission text for us to write.

### The app never asks to read photos

- **iOS:** only `NSPhotoLibraryAddUsageDescription` (add-only). Never `NSPhotoLibraryUsageDescription`, and never `getAlbums()`, which would ask for full access.
- **Android:** no `READ_MEDIA_IMAGES`, `READ_MEDIA_VIDEO`, `READ_MEDIA_VISUAL_USER_SELECTED` or `READ_EXTERNAL_STORAGE`. The packages ask for none of them. I checked the published Android manifests: media 9.1.0 adds nothing, and file-sharer 8.1.18 adds only `WRITE_EXTERNAL_STORAGE` for Android 9 and below, which we remove. The guard test below fails the build if any of them appears.

### How the web code changes

In `src/lib/shareFile.ts` (the off placeholder from #606):

- **Writing the file:** first, write the blob to the app's cache folder with Filesystem, in chunks (`writeFile`, then `appendFile` about 1 MB at a time). That way a long video never has to exist as one giant string. Delete it afterwards.
- `nativePhotoSaveAvailable()` is true when:
  - **iOS:** `nativePluginAvailable("Media")`.
  - **Android 10+:** `nativePluginAvailable("FileSharer")`. Check the registered name in `capacitor.config.json` when building.
- `nativeSaveToPhotos(file)`:
  - **iOS:** `Media.savePhoto({ path })` for images, `Media.saveVideo({ path })` for videos, with no `albumIdentifier` (that keeps it add-only). If the person said no, it returns `"denied"`, and the screen shows "Kya & Co. can't add photos yet" with the Settings steps.
  - **Android 10+:** `FileSharer.save({ path, filename, contentType, android: { relativePath: "Pictures/Kya & Co." } })`, or `"Movies/Kya & Co."` for video.
  - Either way it returns `"saved_photos"`, so the screen says "Saved to your Photos." Any other error falls back to the share route below.
- **Share in the Android app** (any Android version, plugin present): `FileSharer.share({ path, filename, contentType })`, with no title or text. On Android 9 and below this is also what Save to Photos does.
- **iPhone Share** stays the web share sheet with the file alone (#606). It already works, including for videos, and on old builds too.
- **Labels:** the Android app's Save button reads "Save to Photos" (not "Save image") once file-sharer is present.
- **Guards:** every call stays behind those `nativePluginAvailable` checks. Web code reaches every installed build at once, and calling a plugin a build doesn't have fails with "not implemented".

The web part can merge before the store builds are approved. Until people update, the checks are false and nothing changes for them.

### Tests, so a future agent can tell if it breaks

- **Web routing** (`scripts/share-file.test.ts`, `npm run test:share-file`, run in the iPhone hydration job): with the plugins stubbed as present, missing or refusing, on iOS, Android 9 and Android 10+, for PNG and MP4, it checks:
  - which route is picked;
  - that iOS never passes an album;
  - that Android passes `Pictures/Kya & Co.` or `Movies/Kya & Co.`;
  - that the share sheet never gets a title or text.
- **Native guard** (`scripts/native-media.test.ts`, `npm run test:native-media`, also in CI). It reads the installed packages and our native files, and fails with a plain message when:
  - a plugin version isn't the exact one we tested (the versions are pinned, not `^`);
  - file-sharer's Android save stops using MediaStore with `RELATIVE_PATH` and `IS_PENDING` (an update could quietly change where cards go);
  - any plugin's Android manifest adds a `READ_MEDIA_*` or `READ_EXTERNAL_STORAGE` permission;
  - our `AndroidManifest.xml` loses the `tools:node="remove"` line for `WRITE_EXTERNAL_STORAGE`;
  - `Info.plist` gains `NSPhotoLibraryUsageDescription` or loses `NSPhotoLibraryAddUsageDescription`.
- **After building** (part of the steps below, since CI doesn't build the app): check that the merged Android manifest has no `READ_MEDIA`, `EXTERNAL_STORAGE`, `AD_ID` or `ADSERVICES` entries.
- **On a phone:** checking that the card really lands in the gallery has to be done on a device (the steps below).

### Native file changes

- **`package.json`:** add `@capacitor-community/media`, `@capgo/capacitor-file-sharer` and `@capacitor/filesystem`, pinned to exact versions.
- **iOS:**
  - `ios/App/App/Info.plist`: add `NSPhotoLibraryAddUsageDescription` = "Kya & Co. saves the cards you make to your Photos." (approved). Do **not** add `NSPhotoLibraryUsageDescription`, which is full access.
  - `ios/App/CapApp-SPM/Package.swift` and `ios/App/App/capacitor.config.json`: rewritten by `npx cap sync ios`. Never edit them by hand.
- **Android:**
  - `android/app/src/main/AndroidManifest.xml`: add `xmlns:tools` and `<uses-permission android:name="android.permission.WRITE_EXTERNAL_STORAGE" tools:node="remove" />`.
  - No permission is added. Android has no permission text, so the iOS meaning doesn't need an Android version.
- **Version numbers:**
  - iOS: `MARKETING_VERSION` 1.2.0 → **1.3.0**, `CURRENT_PROJECT_VERSION` 13 → **14** (or one above the highest build in TestFlight).
  - Android: `versionCode` 4 → **5** (or one above the highest in Play Console), and `versionName` "1.0" → **"1.3.0"**, to match iOS.
- `AndroidManifest.xml` also removes `READ_EXTERNAL_STORAGE`, which Android adds on its own (see above).
- `en.lproj` and `nl.lproj/InfoPlist.strings` carry the permission text. Dutch: "Kya & Co. bewaart de kaarten die je maakt in je Foto's."

### Risks with our setup

1. **Remote-URL mode.** The apps load app.thekyaproject.com, so the new web code reaches old builds right away. Every plugin call must sit behind `nativePluginAvailable(...)`, as the plan does. Before archiving, check that `ios/App/App/capacitor.config.json` lists the new plugins in `packageClassList`, because Capacitor only registers plugins on that list (CLAUDE.md, Nov 5, 2026 sign-in bug). Also diff each plugin's JavaScript against the native versions already in the store (CLAUDE.md rule for plugin upgrades).
2. **The Facebook SDK hook.** Installing packages wipes the setting that keeps Facebook's SDK and its ad permissions out of the app. After `npm install`, `npx cap sync android` and `npx cap sync ios` must run before building, every time. Then check the Android bundle:
   - `unzip -l app-release.aab | grep -ci facebook` must print `0`.
   - The merged manifest must have no `AD_ID` and no `ADSERVICES` entries.
3. **R8 stays off** (`minifyEnabled false` in `android/app/build.gradle`). Nothing to do: with R8 off, no code shrinking can break the plugins. If R8 is ever turned on, the plugins need Capacitor's keep rules first.
4. **Plugin updates could change where cards go.** That's why the versions are pinned and the native guard test reads file-sharer's save code. Updating a plugin is a deliberate step, with the guard and a phone test.
5. **Two file providers on Android.** file-sharer brings its own (`${applicationId}.filesharer.fileprovider`), next to ours (`${applicationId}.fileprovider`). The names differ, so they don't clash. Check that the build doesn't complain about a duplicate provider.
6. **Large videos.** Both plugins accept a `data:` URL, but on Android that means one huge string crossing the bridge, which can crash older phones. That's why the plan writes the file in chunks first and passes only its path.
7. **Android 9 and below.** Covered above: the share menu instead of a save, with no prompt. Nobody uses the app on those versions today.
8. **App Review and Play policy.** Apple reads the photo permission text. Ours says exactly what the app does, and we never ask for full access. Google restricts reading photos, and we don't read them. The App Privacy and Data safety answers don't change: nothing is collected.

### Steps for Brittany (I'll walk you through each one)

**Before anything native:**
1. Approve this plan.
2. I build the web part on a new branch and open a PR. It changes nothing for today's builds. You review and merge it.

**Make the native builds** (on your Mac, with me in this chat):

3. I make the native changes on a branch:
   - install the three packages (pinned), then run `npx cap sync ios` and `npx cap sync android`;
   - add the `Info.plist` line and the Android `tools:node="remove"` line, and bump the version numbers;
   - add the two tests and run the Facebook and permission checks.

   You merge that PR.
4. In Terminal, in `~/perch-perfect-plan` on the latest `main`, run these one at a time:
   ```bash
   npm ci
   ```
   ```bash
   npx cap sync ios
   ```
   ```bash
   npx cap sync android
   ```

**iOS (TestFlight, then the App Store):**

5. Open `ios/App/App.xcodeproj` in Xcode. At the top, pick **Any iOS Device (arm64)** as the destination.
6. Check the numbers: click the App target, then **General**. Version should be **1.3.0**. Build should be **14**, or one higher than the highest build in TestFlight.
7. **Product → Archive.** When the Organizer opens, choose **Distribute App → App Store Connect → Upload** and keep the defaults.
8. In App Store Connect → TestFlight, wait for the build to finish processing (about 10 to 30 minutes). Then install it on your iPhone from the TestFlight app.
9. Test on your iPhone:
   - Save to Photos the first time: iOS asks "Add Photos Only"; allow it. The card is in Photos, and the app says "Saved to your Photos."
   - A second save: no question this time.
   - Turn access off in Settings → Kya & Co. → Photos, then save: you see the Settings steps.
   - Do all of this for Post and Story.
   - Share still shows Save Image.
10. In App Store Connect → the app → **+ Version** 1.3.0: pick build 14, write the "What's New" text (I'll draft it), and **Submit for Review**.

**Android (Play Store):**

11. Open the `android` folder in Android Studio and wait for it to finish syncing.
12. Check `android/app/build.gradle`: `versionCode` should be **5** (or one higher than the latest in Play Console → Release → App bundle explorer), and `versionName` **"1.3.0"**.
13. **Build → Generate Signed App Bundle → Android App Bundle**, with your upload key. That's the same key file and passwords as last time; Android Studio may remember them.
14. Before uploading, we run the two checks together:
    - the Facebook count is `0`;
    - there are no `AD_ID`, `ADSERVICES`, `READ_MEDIA` or `EXTERNAL_STORAGE` permissions (I'll show you the one command for this).
15. Play Console → **Testing → Internal testing → Create new release**: upload the `.aab`, add release notes, then **Save → Review release → Start rollout**. Install it on an Android phone from the internal testing link.
16. Test on Android:
    - Save to Photos puts the card in Google Photos, under a "Kya & Co." folder. There's no permission question.
    - Uninstall Kya & Co., reinstall it, and check the card is still in Google Photos.
    - Share opens Android's share menu with the card attached.
    - Do this for Post and Story.
17. When it works: in Play Console, **promote the release to Production**, or create a production release with the same bundle. Then send it for review.

**After both stores approve:** nothing else is needed. The web part is already live, and it turns itself on for people as they update.
