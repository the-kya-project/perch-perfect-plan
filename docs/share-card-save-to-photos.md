# Share cards: Save to Photos

How "Save to Photos" and "Share" work on the share card screen (`/flock/journeys/<id>/card`), and the native step still to do.

## Why "Save Image" was missing on iPhone

The Share button called `navigator.share({ files: [card], title })`. On iOS, sending a title (or text, or a url) together with an image makes the share sheet treat the whole thing as a document: it shows "PNG Image · 1.6 MB" with a file icon, and Save Image isn't offered. The file itself was fine (a real `File`, type `image/png`, a `.png` name). The fix sends the file and nothing else.

The care app's Moments cards (`/birds/<id>/moments`) used the same share code and had the same problem; they're fixed by the same change.

## What each button does now

The code is `src/lib/shareFile.ts`. It takes any file (`{ blob, fileName, mimeType }`), so a video card (`video/mp4`) can use it later without a rewrite.

| Where | Save to Photos | Share |
|---|---|---|
| iOS app, today's builds | Opens the share sheet with only the image; the person taps Save Image | Share sheet with only the image |
| iPhone/iPad Safari, home-screen PWA | Same as above | Same |
| Desktop browsers | Reads "Save image" and downloads the PNG | Share sheet where the browser has one, otherwise a download |
| Android browser | Reads "Save image" and downloads the PNG (it lands in Downloads, which Google Photos shows under device folders) | Share sheet |
| Android app, today's builds | Reads "Save image" and tries a download. Android's web view doesn't support either the share sheet or downloads, so **nothing happens**. This was already true of Share before this change. The native step below fixes it | Same |

On iOS a web page can't put a file in Photos itself, so "Save to Photos" there opens the share sheet and the hint under the buttons says to tap Save Image. The app can't tell which option was picked in the sheet, so it shows no "Saved" message afterwards; iOS shows its own.

## The native step (needs a new App Store and Play Store build)

Saving straight to Photos, with no share sheet, needs a native plugin. Our apps load app.thekyaproject.com remotely, so web changes reach every installed build at once, but a plugin only exists in builds made after it's added. The web code is ready for it: `nativePhotoSaveAvailable()` and `nativeSaveToPhotos()` in `src/lib/shareFile.ts` are the two places to fill in, and builds without the plugin keep using the share sheet.

1. **Pick the plugin.** `@capacitor-community/media` (its `savePhoto` and, for video cards later, `saveVideo`). Check it supports Capacitor 8 and that it can save from a data URL or a temporary file; if it needs a file path, write the blob to the cache folder with `@capacitor/filesystem` first.
2. **Install and sync.** `npm install @capacitor-community/media`, then `npx cap sync ios` and `npx cap sync android` (CLAUDE.md: always after any `npm install`, so the Facebook SDK stays out).
3. **iOS permission text.** Add to `ios/App/App/Info.plist`:
   `NSPhotoLibraryAddUsageDescription` = "Kya & Co. saves the cards you make to your Photos." (copy for Brittany to approve). Only the "add" permission is needed; the app never reads the library.
4. **Android permission.** Android 10 and later need no permission to add an image to the gallery through MediaStore. For Android 9 and earlier, add `<uses-permission android:name="android.permission.WRITE_EXTERNAL_STORAGE" android:maxSdkVersion="28" />` to `android/app/src/main/AndroidManifest.xml`, if the plugin asks for it.
5. **Fill in the web side** in `src/lib/shareFile.ts`:
   - `nativePhotoSaveAvailable()` returns `isNativeApp() && nativePluginAvailable("Media")` (check the plugin's registered name in `ios/App/App/capacitor.config.json`'s `packageClassList`).
   - `nativeSaveToPhotos()` calls the plugin and returns `"saved_photos"`, or `"denied"` when the person refused access. Any other error falls back to the share sheet or a download on its own.
   - The screen already shows "Saved to your Photos." and, on "denied", the Settings steps for iOS or Android.
6. **Test on a real iPhone and an Android phone:** first save (the permission prompt), a second save (no prompt), and saying no (the Settings message), for both Post and Story.
7. **Archive and submit** both store builds (bump `CURRENT_PROJECT_VERSION` on iOS). Builds already installed keep working through the share sheet until people update.
