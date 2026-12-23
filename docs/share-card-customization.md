# Share card customization: plan

**Status:** approved by Brittany, Nov 29, 2026, with the decisions below. The spike is done (section 3, "Spike results"): video works on iPhone, and on Android at 720p on the emulator. A real Android phone still needs checking. Nothing else gets built until Brittany has seen the results. PR #609 (the 1.3.0 native build) stays held until every share card change is done, so one store build covers all of it.

**Mockup:** [`docs/flock/mockups/share-card-customization/mockup.png`](flock/mockups/share-card-customization/mockup.png) (source: `index.html` next to it). It's built on a screenshot of the real current screen ([`current.png`](flock/mockups/share-card-customization/current.png)), so the header, Post/Story chips, card, switches and buttons are the app's own. New parts are outlined in dashed orange.

---

## 1. What changes, in short

| | What it does |
|---|---|
| **Change the image** | A "Change" link opens a sheet: the bird's photos and clips, newest first, plus "Choose from your camera roll". The card starts with the bird's newest photo or clip. |
| **Adjust framing** | Drag to move and pinch (or a Zoom slider) to zoom the photo or clip inside the card's frame. Post and Story each keep their own framing. |
| **Save as a video** | When the card uses a clip, "Picture / Video" chooses the format. Video exports an MP4, with the card design around the clip, for Post (1080×1350) and Story (1080×1920). Clip sound is on by default, with a "Clip sound" switch to turn it off. |
| **Length** | Up to **30 seconds** of the clip. A longer clip shows a "Start at" strip to pick which 30 seconds. |

## 2. Where the pictures and clips come from

"The bird's record" means everything the household already has for that bird, read through the care app's own access rules (owner or household). Nothing new is shared and nobody else's media appears.

**Decisions (Brittany, Nov 29):**
1. **The starting image:** a big moment card starts with that moment's own clip or photo. If the moment has neither, it starts with the bird's newest item, never the profile photo just because it's the profile photo. Finished and day-one-vs-now cards start with the newest item (day one vs. now keeps its two clip stills).
2. **Extras:** build "Edit the card's words" (section 6, idea 1). Card color and journey day are skipped for now.

   **Both confirmed by Brittany, Dec 23, 2026, as built:** decision 1 (a big moment card starts with that moment's own clip or photo, otherwise the bird's newest item) and decision 2 (only editing the card's title is built; card color and the "Day 14" line stay skipped).

3. **Copy:** section 7 is on hold while Brittany reviews it. No Dutch until she sends approved English.

| Source | Kind | Where it lives |
|---|---|---|
| Profile photo | photo | `birds.photo_url` (`bird-photos`) |
| Moments | photo | `moments.photo_path`, `anchor_photos.photo_path` |
| Journal | photo | `journal_entries.photo_path`, image `journal_attachments` |
| Journey updates (ClipRecorder) | clip | `journey_updates.clip_ref` (`cfstream:` on Cloudflare Stream) |
| Care plan clips (ClipRecorder) | clip | `care_plans.clip_*_path` and `baseline_clip_path` (Cloudflare Stream; older ones in `bird-photos`) |
| Camera roll | photo or clip | the phone, through the system picker |

**Left out on purpose:** health check and droppings photos (`photo_logs`, `care_plans.baseline_droppings_path`), and journal PDFs. A droppings photo should never turn up on a share card.

**The default:** see decision 1 above. Big moment: that moment's clip or photo, otherwise the newest item. Every other card: the newest photo or clip across all those sources.

Each item in the sheet carries a small label ("Journal", "Moment", "Care plan", "Profile"), and clips show their length. The sheet shows 12 at a time, with "Show more".

## 3. How the video export works

### The options

| | **A. In the app (recommended)** | **B. On our server** |
|---|---|---|
| How | The phone decodes the clip, draws each frame into the card on a canvas, and encodes an MP4 (WebCodecs, through the open-source **Mediabunny** library). Fallback for phones without WebCodecs: record the canvas in real time with `MediaRecorder`. | The phone sends the card design and framing. A server function runs **ffmpeg** on the clip and stores the finished MP4 for the phone to download. |
| Speed | Usually faster than real time on recent phones. The `MediaRecorder` fallback takes as long as the clip. | About 15–60 seconds of server time per video, plus the upload and download. |
| Works in | iOS 26 Safari and app web view, and Android Chrome and app web view, but each needs checking in the spike (below). | Everywhere, the same way. |
| New infrastructure | None. One library (~100 KB), loaded only on the share card screen. | ffmpeg (~80 MB) inside our single Vercel function (every page would carry it), function time and memory limits, a new private storage bucket, a cleanup job, and account-deletion coverage. Camera-roll clips would have to upload first. Vercel caps request and response bodies at 4.5 MB, so files go through storage. |
| Privacy | Camera-roll clips never leave the phone. | Clips pass through our servers. |
| Cost | Nothing. | Vercel compute for every video. |
| Risks | Audio encoding (AAC) and HEVC/.mov decoding differ between web views, and memory is tight on old phones. | Cold starts, timeouts on long clips, and more to maintain without an engineer. |

**Recommendation: A, in the app,** after a short spike that proves it on the phones we support. B stays the fallback if the spike shows A can't produce sound or can't read iPhone clips reliably. Our setup leans hard toward A: the whole site is one Vercel function (nitro's Vercel preset), so ffmpeg would ride along on every page load, and we have no engineer to keep a render server healthy.

### The spike (first step of building, about one session)

On the iOS Simulator (iOS 26) and Safari, the Android emulator (Android 15) and Chrome, plus Brittany's iPhone through a preview:

1. **Get the clip's pixels.** For a Cloudflare clip, enable Stream's MP4 download for that video (`POST /stream/<id>/downloads`, server side) and fetch the signed `…/downloads/default.mp4`. Check that it can be read into a canvas, which needs CORS. Camera-roll files are already local.
2. **Encode** a 10-second 1080×1920 MP4 with H.264 video and AAC audio: WebCodecs first, then `MediaRecorder`.
3. **Read an iPhone HEVC .mov** from the camera roll.
4. **Check the result** saves to Photos (1.3.0 build) and plays in Instagram and Messages.

**Pass:** H.264 + AAC MP4 on all four. If audio fails on one, that platform gets a silent video with a note, or we switch to B. That's Brittany's call.

### Spike results (Nov 29, 2026)

**Method:** a standalone test page using Mediabunny 1.66.5. It made a 10 s card video with sound, decoded an iPhone-style HEVC `.mov` and composed the card around it, tried the `MediaRecorder` fallback, then shared or saved the result. Run on the iOS Simulator (iOS 26.5) and a fresh Android 15 emulator. Raw results: 53 runs, kept with the session notes.

| | iPhone Safari (Simulator) | iOS app web view (Simulator) | Android Chrome (emulator, Chrome 124) | Android app web view (emulator, WebView 124) |
|---|---|---|---|---|
| H.264 encode at 1080×1920 | ✅ | ✅ | ❌ not on the emulator | ❌ not on the emulator |
| H.264 encode at 720×1280 | ✅ | ✅ | ✅ | ✅ |
| AAC sound in the MP4 | ✅ | ✅ | ✅ | ✅ |
| Read an iPhone HEVC clip | ✅ | ✅ | ✅ (slow: software decoding) | ✅ (slow) |
| Card composed around a clip, as MP4 | ✅ 1080×1920 | ✅ 1080×1920 | ✅ 720×1280 | ✅ 720×1280 |
| 10 s card video, time to make | ~5 s | ~9 s | ~8.5 s (720p) | ~6 s (720p) |
| `MediaRecorder` fallback | ❌ hangs | ✅ MP4 | ❌ (WebM only) | ✅ WebM only |
| Share sheet offers Save Video | ✅ (saved to Photos) | ✅ with the 1.3.0 permission text, saved after the "add to your Photos" prompt with the approved wording | n/a | n/a (no web share sheet; file-sharer in #609) |

**What this means:**
1. **iPhone works end to end** in Safari and in the app, at full 1080×1920 with sound, faster than real time, including iPhone HEVC clips. Saving a video to Photos works in the app once it has the 1.3.0 permission text (the same as pictures; today's 1.2.0 app can't, as before).
2. **Android works at 720×1280 on the emulator, with sound.** The emulator has no hardware video encoder, and its software encoder stops at 720p. Real Android phones encode in hardware and usually go to 1080p or higher, but **that isn't confirmed on a real phone yet.**
3. **The fallback recorder isn't reliable** (it hangs in Safari, and Chrome makes WebM, which Instagram and Photos handle poorly). **Drop it:** WebCodecs is the only path.
4. **Not tested yet:**
   - fetching a real Cloudflare clip's MP4 download into the page (needs the Stream credentials, which only exist in Vercel and CI);
   - a real Android phone;
   - Brittany's real iPhone.

   All three get checked on the first build PR's Vercel preview, behind the Flock gate.

**Changes to the plan from the spike:**
- **Size ladder:** encode at 1080 wide (Story 1080×1920, Post 1080×1350). If the phone can't, use 720 wide (720×1280, 720×900), then 540. The phone picks the first size its encoder accepts (`VideoEncoder.isConfigSupported`), so slower phones still get a video. Instagram and WhatsApp accept 720p.
- **No `MediaRecorder` fallback.** If no H.264 encoder is available at all, Video is unavailable and the card saves as a picture.
- **Read frames in order** (Mediabunny's `canvases()` iterator), not by seeking per frame. The spike seeked per frame, which made the 10 s clip-to-card pass take ~30 s on iOS.
- **The recommendation stands: A, in the app.** The server option isn't needed.

### What the phone does (A)

1. **Clip in:** a Stream clip comes in as its MP4 download (cached for the session). A camera-roll file is used directly.
2. **Trim:** keep up to 30 seconds from the chosen "Start at".
3. **Each frame:** draw the card (the same `renderJourneyCard` layout, so a video and a picture look identical), then the clip frame inside the photo frame at the chosen framing.
4. **Sound:** the clip's audio, or none when "Clip sound" is off.
5. **Output:** an MP4 (H.264, AAC), about 6 Mbps for Story and 5 Mbps for Post. 30 seconds comes to roughly 20 MB.
6. **Progress:** "Making your video… 62%" with Cancel. The screen stays awake (Wake Lock) while it works.

### Why 30 seconds

- It fits everywhere people share: WhatsApp Status allows 30 s, an Instagram Story segment 60 s, and Reels and posts allow much longer.
- It keeps the file around 20 MB, comfortable for Messages, email and the save step.
- It keeps the export fast on older phones, and short enough to finish in one sitting even with the real-time fallback.
- Care plan clips are capped at 60 s and Flock journey clips can run to 20 minutes, so a start point is needed either way. 30 s is the longest that still meets all of the above.

## 4. Saving and sharing a video

It uses `src/lib/shareFile.ts` unchanged in shape. The video is just another `ShareableFile`:

- `{ blob, fileName: "echo-step-up-story.mp4", mimeType: "video/mp4" }`. `cardFileName` gets an extension argument (`.png` or `.mp4`).
- **Save to Photos:**
  - iOS 1.3.0: `Media.saveVideo` (in #609, the same add-only access).
  - Android 1.3.0 (10+): file-sharer saves to `Movies/Kya & Co.` (in #609; video picks Movies automatically).
  - iPhone Safari: the share sheet with the video alone (Save Video shows there).
  - Desktop: a download.
- **Share:**
  - iOS: the web share sheet with the video alone.
  - Android 1.3.0: file-sharer's share menu.
- **Large files:** #609 already writes files to the cache in 1 MB pieces, which handles a 20 MB video.
- **One small change to #609:** the iOS-app check from #610 (`saveUnavailableHere`) also hides "Save to Photos" for videos in 1.2.0. And `test:share-file` gets MP4 cases for every route (most already exist).

## 5. Native requirements (fold into 1.3.0 / #609)

| Need | Native change? | Status |
|---|---|---|
| Pick from the camera roll | **None.** A web file input opens Apple's photo picker (PHPicker) on iOS and Android's photo picker in the app. Neither needs a photo permission, and they work in the app today (ClipRecorder's upload uses the same input). | Works in 1.2.0 |
| Read the bird's photos and clips | None (web reads through our own API and Cloudflare) | Works in 1.2.0 |
| Camera / microphone | None new. We don't record on this screen, and the existing camera and microphone texts cover ClipRecorder. | — |
| Save a video to Photos | iOS: `Media.saveVideo` with add-only access, already in #609. Android: file-sharer to Movies, already in #609. | Needs 1.3.0 |
| Share a video | iOS: web share sheet. Android: file-sharer share, in #609. | iOS works in 1.2.0, Android needs 1.3.0 |
| File size | Chunked cache writes, in #609. Keep the 30 s cap. | In #609 |
| Keep the screen awake while exporting | Web Wake Lock works in iOS 18.4+ web views and Android Chrome. No plugin. | Web only |
| Content Security Policy | Add `https://videodelivery.net` to `connect-src` (today only its subdomains are listed), so the MP4 download isn't blocked once the policy is enforced | Web only |

**Conclusion: nothing new is needed in the native build beyond what #609 already has.** The spike re-checks this. If it finds a gap (say, a web view can't encode audio and needs a native encoder), that change goes into #609 before it ships.

### What works in today's 1.2.0 app with web changes alone

- **iOS 1.2.0:** change the image (bird's record and camera roll), framing, picture export, video export, and Share (to Instagram, Messages and so on).
  - **Not:** Save to Photos, for pictures or videos. The app has no photo permission text, so iOS leaves out Save Image and Save Video. #610 already shows only Share there.
- **Android 1.2.0:** everything up to the finished card, but Share and Save do nothing in today's Android app. That needs 1.3.0, as before.
- **Safari and desktop:** everything. Save to Photos goes through the share sheet (iPhone) or a download (desktop).

## 6. Other customizations (Brittany picked idea 1)

1. **Edit the card's words (approved, will be built):** change the title line, up to 60 characters, with "Reset". *Why:* people want to say it their way ("Echo finally stepped up for Dad!"). Today the words are fixed.
2. **Card color (skipped for now):** forest (today), light sage or cream. *Why:* a light card suits light photos and some people's feeds, and it keeps the brand while giving a choice.
3. **Show the journey day (skipped for now):** a "Day 14" line under the title. *Why:* progress is what people love to share, and the journey already knows the day count.

## 7. New copy (on hold: Brittany is reviewing the English; no Dutch until it's approved)

| Where | Copy |
|---|---|
| Image row | "{{name}}'s clip" / "{{name}}'s photo" · "Change" |
| Image row detail | "{{skill}} · {{date}}" (or "Journal · {{date}}", "Care plan · {{date}}", "Camera roll") |
| Framing row | "Adjust framing" · "Move and zoom so {{name}} isn't cut off" |
| Sheet title | "Choose a photo or clip" |
| Sheet line | "{{name}}'s photos and clips, newest first" |
| Sheet labels | "Journal", "Moment", "Care plan", "Profile" |
| Sheet buttons | "Choose from your camera roll" · "Show more" |
| Sheet, empty | "No photos or clips for {{name}} yet. Choose one from your camera roll." |
| Framing screen | Title "Adjust framing" · "Drag to move, pinch to zoom" · "Zoom" · "Reset" · "Done" · "Post and Story each keep their own framing." |
| Sound switch | "Clip sound" |
| Format | "Picture" · "Video" |
| Length | "Videos use up to 30 seconds of the clip." · "Start at {{time}}" |
| Making the video | "Making your video… {{percent}}%" · "Keep this screen open while it finishes." · "Cancel" |
| Video failed | "We couldn't make the video. Try again, or save it as a picture." |
| Clip too long to read | "This clip is too long to use. Pick a shorter one, or choose a start point." |
| Toast after a video save (1.3.0) | "Saved to your Photos." (already approved) |

Dutch follows once the English is approved.

## 8. Who it touches (what needs review before merging)

- **The share card screen** (`/flock/journeys/<id>/card`) is a Flock route, admins only while the Flock is closed. Every web part lands behind that gate, so current users see nothing until the Flock opens. These PRs could merge under the usual rules, but **I'll hold them for your review** since they change a screen you're actively testing.
- **The Moments page share card** (care app, everyone) is not changed by this plan. Bringing these options to Moments would be a separate decision, and that one would touch current users.
- **Reading the bird's record for the sheet:** read-only, through existing access rules. A new read function lists a bird's photos and clips for the household. Merging it applies it to production.
- **Update (PR 1, #616): no database change at all.** The read function below turned out unnecessary: the server reads the lists as the signed-in person (row-level security decides) and signs only files in the bird's or owner's folder, and clips bound in `clip_assets`. The note below stays as the rule for any later share card migration.
- **The database change is additive only.** The migration only **adds** one new read function (`share_card_media(bird)`, `SECURITY INVOKER`, so the existing row-level security decides what it returns).
  - It doesn't change, rename or remove any existing table, column, policy, trigger, function or data.
  - It adds no table, column or bucket, and writes nothing.
  - A `supabase/checks/` block pins this: the function returns only the caller's household birds' media and never `photo_logs` or droppings photos, and the free-user regression still passes.
  - Every PR with the migration says so in its description, under "Free-user impact".
- **Cloudflare:** enabling MP4 downloads on a clip when it's used for a video. Videos stay private, with signed links. (Check during the spike: Stream's pricing for downloads.)
- **1.3.0 (#609):** reaches everyone through the stores. Nothing new is planned for it beyond what's there, but it stays held until this is done, as you asked.

## 9. Build order (one PR each, all held for your review)

1. **Spike** (no app change): encode and read tests on the four platforms; results added to this doc. You pick A or B if anything fails.
2. **Change the image:** the read function, the sheet, the camera roll, and the newest item as default.
3. **Adjust framing:** drag, pinch and zoom; framing kept per size; the picture export uses it.
4. **Video export:** Picture/Video, Clip sound, Start at, progress and Cancel, and MP4 through `shareFile.ts`.
5. **Fold anything the spike found into #609**, rebase #609, then the store steps together.
