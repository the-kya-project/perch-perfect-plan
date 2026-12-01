# Community on a desktop browser: audit

*Read-only audit, Nov 30, 2026. No app code was changed and nothing was committed or merged. The only new files are this report and the screenshots next to it.*

## The short version

- **The Community already has a basic desktop layout.** In a browser window 1024px or wider, the bottom bar becomes a 104px column of tabs on the right edge, the same look as the iPhone Duo column, and the content widens from about 450px to 672px. Below 1024px a desktop window gets the phone layout: a narrow column with the bottom bar.
- **It works, but it still looks like a phone app sitting in a big window.** At 1440px the content is a 672px strip with empty space on both sides. The tab column is pinned to the far right edge, about 330px away from the content. The menu is a slide-out drawer even though there's room to show it all the time. The new-post screen spreads its header across the full width (Cancel at the far left, Post at the far right) while the form stays narrow in the middle.
- **The Community draws two copies of the side column.** iPhone Duos and iPads get the real Duo column, decided in JavaScript. Desktop windows get a second copy that the Community draws itself, decided in CSS. They look the same but are separate code.
- **The app can tell "installed app" from "browser" reliably, but "installed PWA" is only checked inside the web-push code.** "Desktop or phone browser" is guessed from the browser's device name (its user-agent).
- **Recommendation:** use **one** wide-layout decision based on available space (extending `src/lib/duo.ts`), shared by Duo, iPad and desktop. On desktop, put the column on the **left** and grow it into a permanent sidebar on big screens. Turn full-screen tasks and bottom sheets into centered dialogs. Add a dismissible "Get the app" card that only desktop browser visitors see. All of it can stay inside Community code, so free users see nothing different.

---

## 1. How the app works out where it's running

The app tells three places apart. Each uses a different check.

| Where | How it's detected | Where the check lives |
|---|---|---|
| **The App Store / Play Store app** (Capacitor) | `window.Capacitor.isNativePlatform()`. The app reads the global object Capacitor adds to every page, so the website doesn't have to bundle Capacitor's code. | `isNativeApp()` in [nativeApp.ts](../../src/lib/nativeApp.ts:20). `nativePlatform()` returns "ios", "android" or "web". |
| **Installed to the home screen (PWA)** | `navigator.standalone` (iPhone Safari) or the `(display-mode: standalone)` media query | Only a private `isStandalone()` inside [push.ts](../../src/lib/push.ts:26). Nothing else in the app knows about it. |
| **Phone browser or desktop browser** | The browser's device name (user-agent): iPhone, iPad, Android, or "anything else = desktop". An iPad that calls itself a Mac counts as iOS when it has touch. | `detectWebPlatform()` in [storeLinks.ts](../../src/lib/storeLinks.ts:39). [appSurface.ts](../../src/lib/appSurface.ts) combines it with the native check into three answers: `native`, `mobile-web`, `desktop`. |
| **Screen space** (not device) | Media queries (see section 2). | [duo.ts](../../src/lib/duo.ts), Tailwind's `lg:` classes. |

### Where each check is used

**"Is this the native app?" (`isNativeApp` / `nativePlatform`)**
- **Startup:** adds the `native-app` class to the page so the status-bar strip appears ([sw-register.ts:218](../../src/lib/sw-register.ts:218), [styles.css:236](../../src/styles.css:236)).
- **Push notifications:** native push in the app, web push in browsers. The two never both register ([push.ts](../../src/lib/push.ts), [pushNative.ts](../../src/lib/pushNative.ts), [scans.settings.tsx](../../src/routes/_authenticated/scans.settings.tsx:141)).
- **Sign-in:** native Google and Apple sheets in the app, the web flow in browsers. Apple sign-in is hidden in the Android app ([nativeOAuth.ts](../../src/lib/nativeOAuth.ts), [app-signin-return.tsx](../../src/routes/app-signin-return.tsx), [account.security.tsx](../../src/routes/_authenticated/account.security.tsx:40), `appleSignInAvailable`).
- **Sharing and saving files:** the native share sheet vs. a browser download ([shareFile.ts](../../src/lib/shareFile.ts), [$birdId.export.tsx](../../src/routes/_authenticated/birds/$birdId.export.tsx:173), the share card's Android wording in [flock.journeys.$journeyId.card.tsx](../../src/routes/_authenticated/flock.journeys.$journeyId.card.tsx:249)).
- **Vet summary:** "Save as PDF" (print) only appears in browsers ([$birdId.vet-summary.tsx](../../src/routes/_authenticated/birds/$birdId.vet-summary.tsx:327)).
- **Billing:** the Flock card step never shows inside the native app ([BillingCardStep.tsx:32](../../src/components/flock/BillingCardStep.tsx:32)).
- **Universal links / opening links in the app:** [appLinkNative.ts](../../src/lib/appLinkNative.ts). The "Open in the Kya & Co. app" bar shows only on iPhone browsers ([openInApp.ts](../../src/lib/openInApp.ts:52), [OpenInAppBar.tsx](../../src/components/OpenInAppBar.tsx)).
- **App version and plugins:** [nativeAppInfo.ts](../../src/lib/nativeAppInfo.ts).
- **Analytics and error tags only** (no visible effect): sign-up platform ([attribution.ts](../../src/lib/attribution.ts)), error reports ([errorReporting.ts](../../src/lib/errorReporting.ts)), clip uploads ([ClipRecorder.tsx](../../src/components/ClipRecorder.tsx)), Flock events ([flockAnalytics.ts](../../src/lib/flockAnalytics.ts:151)), and the email-check screen ([CheckEmailView.tsx](../../src/components/CheckEmailView.tsx)).
- **iPhone Duo hinge:** the native DuoBridge plugin, iOS app 1.2+ only ([duoNative.ts:74](../../src/lib/duoNative.ts:74)).

**"Installed PWA?" (`isStandalone`):** used once, to explain that iPhone web push only works after installing to the home screen.

**"Native, phone browser or desktop?" (`useAppSurface`):**
- The Home checklist's reminders step ([HomeChecklist.tsx](../../src/components/HomeChecklist.tsx)).
- The Home push banner, shown only in the app ([HomePushBanner.tsx](../../src/components/HomePushBanner.tsx:81)).
- The "Get the app" row in Account, shown only on phone browsers ([account.index.tsx:135](../../src/routes/_authenticated/account.index.tsx:135)).
- `/get` and `/get-app` send iPhones to the App Store and Android to Play. A desktop gets a chooser page with a QR code ([storeRedirectHandler.server.ts](../../src/lib/storeRedirectHandler.server.ts)).

**What this means for desktop:** nothing in the Community currently checks for "desktop browser". `/flock` isn't on the "open in app" list ([appLinks.ts](../../src/lib/appLinks.ts:69)), so even an iPhone browser gets no app prompt there.

---

## 2. How layouts respond to screen size

### The Duo "space, not device" rule

[duo.ts](../../src/lib/duo.ts) decides when the navigation moves from the bottom bar into a side column. In browsers, the PWA and older app builds, it looks at **available space** rather than the device. The column shows when the screen is **all** of:

1. **landscape;**
2. **at least 848px wide.** Two panes split at the middle each need 320px, and the right pane also loses the 104px column: half the width minus 104 ≥ 320;
3. **at least 500px tall.** A phone held sideways is about 440px tall at most, so a regular iPhone never gets the column;
4. **touch-first** (`hover: none` and `pointer: coarse`). **This line keeps desktop windows out on purpose:** "desktop windows keep today's layout however they're sized."

In the iOS app 1.2+, the native plugin reports which edge the system bar is on, so the folded cover screen can get the column too ([duo.ts:48](../../src/lib/duo.ts:48)).

When the rule matches, the signed-in layout ([route.tsx:195](../../src/routes/_authenticated/route.tsx:195)) does two things:
- It adds `duo` (and `duo-two-pane`) to the page, with `data-duo-rail="left|right"`. The CSS in [styles.css:313](../../src/styles.css:313) uses these to make room for the 104px column (`--duo-left`, `--duo-right`) and to split two-pane screens at the middle (`.duo-split`, `.duo-pane`).
- It renders [DuoRail.tsx](../../src/components/DuoRail.tsx): Back or Close at the top, tabs at the bottom. When space is short, the tabs step down from comfortable to tight to icons only, then scroll (`useTabFit`). On `/flock`, for admins, the column leaves an empty tab slot that the Community fills with its own tabs.

The decision runs in JavaScript. During the server render and the first moment in the browser there's no column, so the first render matches the server (no hydration error).

### Breakpoints in use

The app uses very few. Outside the generic UI kit (`src/components/ui/`), the Tailwind width classes (`sm:` 640px, `md:` 768px, `lg:` 1024px) appear in only a handful of files: the onboarding screens, the logo, two Flock screens and `FlockShell`. Almost everything is a **phone column with a maximum width** (`max-w-md`, 448px), centered on wider screens.

| Width | What a desktop window shows today |
|---|---|
| Under 1024px | Phone layout: a 448px column in the middle, bottom bar 448px wide. |
| 1024px and up, **Community only** | `FlockShell` hides the bottom bar and draws its own 104px column on the right ([FlockShell.tsx:157](../../src/components/FlockShell.tsx:157)). Header and body widen to 672px (`lg:max-w-2xl`). |
| 1024px and up, **care app** | Still the phone layout, with the bottom bar across the bottom middle. |

Touch devices are different: an **iPad held sideways (1024×768) matches the Duo rule** and gets the real Duo column (screenshots in `ipad-1024/`). An iPad held upright (768px wide) gets the phone layout.

### Which screens already have a wide layout

Built for two panes (the Duo split): Home, the bird page, weight, the health check, the care plan and walkthrough, sits, the sitter view, account, bird settings, Explore and articles, plus a handful of flows (new bird, concern, farewell, handoff, admin lists). See [src/components/duo/](../../src/components/duo/). **These only appear on touch screens**, never in a desktop window.

In the Community, only the five main screens (Feed, spaces, Journeys, Library, Chapter) use the shared `FlockHeader` and `FlockBody`, the frames that widen at 1024px. Most of the other 52 Community screens use their own frame and stay phone-width at every size. That includes post detail, journey pages, member profiles, events, library items and settings (`FlockSubPage` and per-screen frames). New post uses a 576px form (`max-w-xl`) under a full-width header. The side menu is a 360px drawer. Add something and the other sheets are 448px bottom sheets.

---

## 3. The community screens today

The screenshots use the app's built-in test setup: a made-up admin account and four sample posts I added. Nothing real was used. Most areas are empty in the test data, so Journeys, Library and Chapter show their empty states.

| Folder | What it is |
|---|---|
| [laptop-1440/](laptop-1440/) | Desktop browser, 1440×900, mouse |
| [window-1024/](window-1024/) | Desktop browser, 1024×768, mouse |
| [ipad-1024/](ipad-1024/) | Touch tablet held sideways, 1024×768 (iPad-like) |

Each folder holds `01-feed`, `02-journeys`, `03-library`, `04-new-post`, `05-space-flock-talk`, `06-chapter`, `07-side-menu`.

### At 1440px (laptop)

- **Feed** ([01-feed.png](laptop-1440/01-feed.png)): post cards in a 672px column, centered in the space left of the tab column (from about 332px to 1004px). The forest header band runs the full width, but the menu tile, wordmark and bell stay inside the 672px strip. Roughly 330px of empty mist on the left and 330px between the content and the tabs. Readable, but it looks like a phone layout blown up. Post cards read well at this width, so the width itself is fine. The problem is the empty space around it.
- **Journeys / Library / Chapter** ([02](laptop-1440/02-journeys.png), [03](laptop-1440/03-library.png), [06](laptop-1440/06-chapter.png)): same frame. Chapter's sub-tabs (Posts, Events, Resources, Members) stretch across the full 672px. The Library's search and Filters fit naturally. With real content, Library and Journeys are where a grid would help most: they're lists of visual cards.
- **New post** ([04-new-post.png](laptop-1440/04-new-post.png)): no tab column (it's a full-screen task). The header spans the whole window, so **Cancel sits at the far left and Post at the far right, about 1,380px apart**, while the form is a 576px strip in the middle. This is the weakest screen on desktop.
- **A space (Flock talk)** ([05](laptop-1440/05-space-flock-talk.png)): the Feed frame with a "Feed ×" chip under the title. Fine.
- **Side menu** ([07-side-menu.png](laptop-1440/07-side-menu.png)): a 360px forest drawer slides over a dimmed page. It works, but on a laptop there's plenty of room to show this menu all the time. It also repeats destinations that are already in the tab column (Feed, Journeys, My birds).

### At 1024px (desktop window)

The same layout, tighter ([window-1024/](window-1024/)). The content column starts 124px from the left, and the tab column sits right next to it on the right. This is the width where the current design looks most at home. Below 1024px the window switches to the phone layout.

### At 1024px (touch tablet)

Visually almost identical to the desktop window ([ipad-1024/](ipad-1024/)), but drawn by different code: the page gets the Duo `duo duo-two-pane` classes and the real Duo column ("Primary" navigation) with the Community's tabs inside it. On New post the iPad keeps the column; the desktop window doesn't. That confirms the two-copies problem: today the two copies happen to match, but nothing keeps them matched.

---

## 4. Recommendation

### Principle: one wide-layout decision, shared by Duo, iPad and desktop

Don't build a separate desktop app shell. The Duo work already has the right building blocks: a column that replaces the bottom bar, CSS variables that make room for it, a two-pane split, and a way for Community screens to put their own tabs into the column. Desktop needs a few more answers to "how wide, and which edge".

**Step 1: one source of truth for the wide layout.** Extend [duo.ts](../../src/lib/duo.ts) with a desktop branch, separate from the existing touch rule:

| Screen | Column | Edge | Two panes |
|---|---|---|---|
| Phone, phone held sideways | none (bottom bar) | n/a | no |
| iPhone Duo / iPad sideways (today's rule, unchanged) | 104px | right (or the system's edge) | yes |
| Desktop window 1024–1279px (mouse) | 104px | **left** | where a screen has one |
| Desktop window 1280px+ (mouse) | **expanded sidebar ~240px** (labels beside icons, plus the side menu's spaces, chapter and account) | **left** | yes |

On a desktop the left edge is what people expect (it's where every social and productivity site puts navigation). There's no camera or status bar to avoid, which was the reason the Duo column goes right. The code already supports a left column (`data-duo-rail="left"`, `--duo-left`).

Then delete the Community's own copy of the column (`DesktopColumn` in [FlockShell.tsx](../../src/components/FlockShell.tsx:157)) so the desktop column and the Duo column can never drift apart.

**Step 2: keep it safe for free users.** The Flock rules say the shared shell must look and behave identically for non-admins. So the first version should switch the desktop column on **only on `/flock` paths while `flock_enabled()` is true**, exactly as the Duo column already does (`flockRail` in [route.tsx:212](../../src/routes/_authenticated/route.tsx:212)). The care app's desktop layout can follow later as its own project, reusing the same rule.

**Step 3: avoid flicker and hydration errors.** The Duo rule is decided in JavaScript after the page loads, so for a split second a desktop page would show the phone layout and then jump. For desktop, decide **in CSS** where possible: plain media queries like `(min-width: 1024px) and (hover: hover)`, the way `FlockShell`'s `lg:` classes work today. That way the server's page already has the right layout. Use JavaScript only for what CSS can't do, such as moving Back into the column.

### What each screen should do on desktop

- **Feed, spaces, Chapter:** keep a single reading column of **about 600–680px**. That width is right for posts, so don't stretch cards wider. Center it in the space beside the sidebar, and line the forest header up with it so the menu, title and bell sit above the content. At 1280px+, an optional **right-hand column** (your chapter's next event, Today's idea, open votes, your journeys) would fill the empty space usefully. That's a design decision for Brittany, not something to invent in code.
- **Journeys and Library:** these are lists of visual cards, so they're the screens that gain the most from a **2–3 column grid** on wide screens. The Library series page and a resource page could use the existing two-pane split: the episode list on the left, the episode on the right.
- **Post detail, journey pages, member profiles, events:** at minimum, give them the same widened frame as the main screens. Most are phone-width at every size today. Post detail plus comments is a natural two-pane screen.
- **New post, Post an update, journey setup, and other full-screen tasks:** on desktop, open them as a **centered dialog** about 600px wide over the current page, with Cancel and Post in the dialog's own header. If a dialog isn't wanted, at least limit the header to the form's width so Cancel and Post sit right above the form.
- **Add something, Flag, Spaces and other bottom sheets:** on desktop, show them as centered dialogs, or as a small popover next to the gold + button. A sheet sliding up from the bottom of a laptop screen feels out of place.
- **Side menu:** on desktop 1280px+, it **becomes the expanded sidebar** (step 1), so the menu tile and drawer disappear. At 1024–1279px, keep the drawer and the menu tile.
- **Mouse and keyboard details:** hover states on cards and tabs, visible keyboard focus rings, Escape to close dialogs (sheets already do this), and pointer cursors. Clip recording should be checked with a laptop webcam.

### What should differ between the browser and the installed apps

| | Native app | Installed PWA | Phone browser | Desktop browser |
|---|---|---|---|---|
| Layout | space rule (Duo, phone) | space rule | space rule | space rule (desktop branch) |
| "Get the app" prompt | never | never | the existing "Open in the app" bar (iPhone). Worth adding Android → Play, and adding `/flock` to the app-link list once the Flock opens. | **new:** a small dismissible card ("Get the Kya & Co. app for daily care", approved Nov 30, 2026; see DESIGN_SPEC.md decision 4), with a QR code to `/get-app` (which already shows desktops a chooser with a QR code). Show it in the sidebar or the right column, not as a bar that covers content. Remember the dismissal on the device. |
| Push | native | web push | web push / app | web push works on desktop, so keep offering it |
| Billing card step | hidden (store rules) | shown | shown | shown |
| "Save as PDF" / print | hidden | shown | shown | shown |

To support this, make the "installed PWA" check a shared helper next to `isNativeApp()` (today it's hidden inside `push.ts`), and add it to `useAppSurface` as a fourth answer (`installed-web`), so the banner can say "show only to desktop browsers that aren't installed". Decide the banner's wording and rules once, in one helper, so the care app can reuse it later.

### Suggested order of work

1. **Groundwork, no visible change:** the shared PWA check and an `installed-web` surface; the desktop branch in `duo.ts` with tests; remove FlockShell's duplicate column in favor of the shared one (left edge on desktop).
2. **Frames:** widen every Community screen's frame to match the main five; line up the header; dialogs for full-screen tasks and sheets on desktop.
3. **Sidebar at 1280px+:** the side menu becomes a permanent sidebar.
4. **Layouts per screen (needs mockups):** the Journeys and Library grid, two-pane post detail and library series, and the optional right column.
5. **"Get the app" card** for desktop browsers (needs copy approval).

Each step can stay behind the Flock gate. The e2e Community check should add the 1440 and 1024 desktop sizes next to its phone and Duo sizes. The screenshot setup used for this audit (a scratch copy of the e2e Flock helpers with a desktop size added) shows how.

### Things to decide before design starts

- Is the desktop sidebar **left** (recommended) while the Duo column stays right?
- Should the 1280px+ layout have a **right column**, and what goes in it?
- Should full-screen tasks become **dialogs** on desktop, or stay pages with a narrower header?
- The **"Get the app" card**: its wording, where it sits, and whether it comes back after being dismissed.
- When should the **care app** get the same desktop treatment? It's a shared-shell change, so it needs the free-user evidence the Flock rules ask for.
