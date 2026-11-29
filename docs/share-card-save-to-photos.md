# Share cards: Save to Photos

How "Save to Photos" and "Share" work on the share card screen (`/flock/journeys/<id>/card`), and the plan for the native build that saves straight to Photos.

## Why "Save Image" was missing on iPhone

The Share button called `navigator.share({ files: [card], title })`. On iOS, a title (or text, or a url) sent with an image makes the share sheet treat the whole thing as a document. It shows "PNG Image · 1.6 MB" with a file icon and leaves out Save Image. The file itself was fine (a real `File`, type `image/png`, a `.png` name). The fix, in PR #606, sends the file and nothing else.

The care app's Moments cards (`/birds/<id>/moments`) used the same share code and had the same problem. They're fixed by the same change.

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

## Plan: the native build (not started, waiting for Brittany's approval)

Nothing below is installed or changed yet. This needs a new App Store build and a new Play Store build.

### What it does

1. **Save to Photos saves straight to the photo library** in the iOS and Android apps, for images (PNG now) and videos (MP4, for the video share cards). There's no share sheet, and the app shows "Saved to your Photos."
2. **iOS asks only for "Add Photos Only" access** (write-only). It never asks to see the person's library.
3. **Share works in the Android app.** It opens Android's own share menu with the card (image or video) attached. Today it does nothing.
4. **Older app versions keep working.** People who haven't updated get exactly what #606 gives them. On iOS that's the share sheet with Save Image. On Android, nothing changes, because the old builds can't be fixed from the web.
5. **If someone says no to photo access,** the app explains where to allow it in Settings, with the approved copy, rather than failing silently.

### Recommended plugins

| Job | Plugin | Why |
|---|---|---|
| Save an image or video to Photos (iOS and Android) | **`@capacitor-community/media`** (9.1.0) | One plugin for both photos (`savePhoto`) and videos (`saveVideo`) on both platforms, so video cards need nothing new. It supports Capacitor 8 (we're on 8.5.3). It ships a `Package.swift`, which our iOS project needs (it uses Swift Package Manager, `ios/App/CapApp-SPM`). On iOS, saving without an album asks for **add-only** access when `Info.plist` has only `NSPhotoLibraryAddUsageDescription`. It's maintained by the Capacitor community and was updated Nov 23, 2026. |
| Share a file in the Android app | **`@capacitor/share`** (8.0.3, official) | Ionic's own plugin. It opens Android's share menu with real files attached, and it also ships a `Package.swift`. |
| Hand the file from the web page to the native side | **`@capacitor/filesystem`** (8.1.6, official) | Writes the card to the app's cache folder, so the save and share plugins get a file path instead of one huge text string. This matters for videos (see "Risks"). |

**Not recommended:** writing our own native code (as we did for the Duo bridge). It would give the best Android result (see the first risk below), but it's code we'd have to maintain ourselves, with no engineer.

**On iOS, Share stays as it is** (the web share sheet with the file alone, from #606). It already works, including for videos, and it works on old builds too. Only Android gets native sharing.

### How the web code changes

In `src/lib/shareFile.ts` (the off placeholder from #606):

- `nativePhotoSaveAvailable()` becomes `isNativeApp() && nativePluginAvailable("Media")`.
- `nativeSaveToPhotos(file)`:
  1. Writes the blob to the cache folder with Filesystem, in chunks (`writeFile`, then `appendFile` about 1 MB at a time), so a long video never has to exist as one giant string.
  2. Calls `Media.savePhoto({ path })` for images or `Media.saveVideo({ path })` for videos, picked from the file's type.
     - **iOS:** no `albumIdentifier`. That's what keeps the access add-only. Never call `getAlbums()` on iOS, because that would ask for full library access.
     - **Android:** the plugin needs an album. On first use, create one called "Kya & Co." (`createAlbum`), then find its identifier with `getAlbums()`.
  3. Deletes the cache file and returns `"saved_photos"`.
  4. Returns `"denied"` when the plugin reports that the person refused access. The screen then shows "Kya & Co. can't add photos yet" with the Settings steps. Any other error falls back to the share sheet (iOS) or the download, as today.
- New `nativeShareAvailable()` = Android app with `nativePluginAvailable("Share")`. When it's true, `shareFile()` writes the file to the cache folder and calls `Share.share({ files: [uri] })`, with no title or text. The Android app's Save button then reads "Save to Photos" instead of "Save image".
- Every call stays behind those `nativePluginAvailable` checks. Web code reaches every installed build at once, and calling a plugin a build doesn't have fails with "not implemented".
- Tests: the unit and e2e tests stub the plugins (present, missing, denied) and check that each route is picked for each case, including MP4.

The web part can merge before the store builds are approved. Until people update, the checks are false and nothing changes for them.

### Native file changes

- `package.json`: add `@capacitor-community/media`, `@capacitor/share` and `@capacitor/filesystem`.
- `ios/App/App/Info.plist`: add `NSPhotoLibraryAddUsageDescription` = "Kya & Co. saves the cards you make to your Photos." (approved). Do **not** add `NSPhotoLibraryUsageDescription`, which is full access.
- `ios/App/CapApp-SPM/Package.swift` and `ios/App/App/capacitor.config.json`: rewritten by `npx cap sync ios`. Never edit them by hand.
- Android: **no new permission and no permission prompt.** The plugin saves to the app's own media folder, which needs no permission on any Android version we support (7 and up). That means no Android permission wording is needed. If testing shows otherwise, the wording uses the same meaning as iOS. `android/app/src/main/res/xml/file_paths.xml` already shares the cache folder, which `@capacitor/share` needs. No change there.
- Version numbers:
  - iOS: `MARKETING_VERSION` 1.2.0 → **1.3.0**, `CURRENT_PROJECT_VERSION` 13 → **14** (or one above the highest build in TestFlight).
  - Android: `versionCode` 4 → **5** (or one above the highest in Play Console), and `versionName` "1.0" → **"1.3.0"**, to match iOS.

### Risks with our setup

1. **Android: saved cards live in the app's own media folder.** The plugin saves to `Android/media/com.…/Kya & Co.`. Google Photos and gallery apps show the folder. But Android deletes it if the person uninstalls Kya & Co., and their saved cards go with it. That's how this plugin avoids asking for a permission. The alternative is our own small piece of Android code that saves to the shared Pictures and Movies folders, which survive an uninstall. That's more to build and maintain. **Decision for Brittany:** accept this, or ask for the custom Android code.
2. **Remote-URL mode.** The apps load app.thekyaproject.com, so the new web code reaches old builds right away. Every plugin call must sit behind `nativePluginAvailable(...)`, as the plan does. Before archiving, check that `ios/App/App/capacitor.config.json` lists `MediaPlugin` and `SharePlugin` (and `FilesystemPlugin`) in `packageClassList`, because Capacitor only registers plugins on that list (CLAUDE.md, Nov 5, 2026 sign-in bug). Also diff each plugin's JavaScript against the native versions already in the store (CLAUDE.md rule for plugin upgrades).
3. **The Facebook SDK hook.** Installing packages wipes the setting that keeps Facebook's SDK and its ad permissions out of the app. After `npm install`, `npx cap sync android` and `npx cap sync ios` must run before building, every time. Then check the Android bundle:
   - `unzip -l app-release.aab | grep -ci facebook` must print `0`.
   - The merged manifest must have no `AD_ID` and no `ADSERVICES` entries.
4. **R8 stays off** (`minifyEnabled false` in `android/app/build.gradle`). Nothing to do: with R8 off, no code shrinking can break the plugins. If R8 is ever turned on, the plugins need Capacitor's keep rules first.
5. **Large videos.** Both platforms accept a `data:` URL, but on Android the plugin decodes the whole thing in memory. A 30 MB video becomes about a 40 MB string crossing the bridge, which can crash older phones. That's why the plan writes the file in chunks first and passes only its path.
6. **Play Store photo policy.** Google restricts apps that ask for `READ_MEDIA_IMAGES` or `READ_MEDIA_VIDEO`. This plan asks for neither, and the plugin's Android manifest adds no permissions (checked in 9.1.0). After building, check the merged manifest for any `READ_MEDIA_*` or `*_EXTERNAL_STORAGE` permission. If one appears, remove it before uploading.
7. **App Review.** Apple reads the photo permission text. Ours says exactly what the app does, and we never ask for full access, so this should be routine. The App Privacy answers don't change: nothing is collected.

### Steps for Brittany (I'll walk you through each one)

**Before anything native:**
1. Approve this plan, and decide on Android risk 1.
2. I build the web part on a new branch and open a PR. It changes nothing for today's builds. You review and merge it.

**Make the native builds** (on your Mac, with me in this chat):

3. I make the native changes on a branch:
   - install the three packages, then run `npx cap sync ios` and `npx cap sync android`;
   - add the `Info.plist` line and bump the version numbers;
   - run the Facebook and permission checks.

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
    - there are no `AD_ID`, `ADSERVICES`, `READ_MEDIA` or `EXTERNAL_STORAGE` permissions.
15. Play Console → **Testing → Internal testing → Create new release**: upload the `.aab`, add release notes, then **Save → Review release → Start rollout**. Install it on an Android phone from the internal testing link.
16. Test on Android:
    - Save to Photos puts the card in Google Photos, under a "Kya & Co." folder.
    - Share opens Android's share menu with the card attached.
    - Do this for Post and Story.
17. When it works: in Play Console, **promote the release to Production**, or create a production release with the same bundle. Then send it for review.

**After both stores approve:** nothing else is needed. The web part is already live, and it turns itself on for people as they update.
