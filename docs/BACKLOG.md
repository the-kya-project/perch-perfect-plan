# Backlog: the build list

This is the **single ordered build list** for everything before the Flock opens, and the list overnight agents work from. The rules for working it unattended are in CLAUDE.md, "Working the backlog unattended".

> **How the continuous runs work.** An agent session starts every hour on Brittany's Mac, builds the highest item below it's allowed to build, and finishes; only one runs at a time. It merges its own PR only when current users would see nothing different, and holds everything else for Brittany. Every run is recorded in [`docs/agent-log.md`](agent-log.md) (what happened, newest first), and anything for Brittany to read, decide or approve is in [`docs/REVIEW_QUEUE.md`](REVIEW_QUEUE.md). The full rules: CLAUDE.md, "Working the backlog unattended".
>
> UI for the Flock features in [`docs/flock/specs/feature-specs.md`](flock/specs/feature-specs.md) must match the mockups in [`docs/flock/mockups/`](flock/mockups/). Small differences are OK when the real app's components call for them, but list them in the PR and the review queue.

- **There is no opening date.** Brittany opens the Flock when the waitlist is full and everything below is done, and she'll say when. Nothing here, or in code, copy or docs, names an opening date, a code-freeze date, a free-season end or a payments date.
- **Order is priority, then dependencies.** An agent takes the highest item marked **Overnight alone: yes** that has no open PR and whose dependencies are all merged.
- **"Overnight alone"**:
  - **yes**: an agent can build it to a reviewable PR without asking anything partway through. The agent merges it itself only when CLAUDE.md's merge rules all pass (current users see nothing different); otherwise it holds the PR for Brittany. Anything under "Needs Brittany" still needs her explicit approval in that PR.
  - **no**: it needs her before work starts.
  - **after spec**: it waits for her written spec (see "Waiting on Brittany's spec").
- **Sizes:** S = less than one session, M = about one session (one PR), L = two to three, XL = four or more.
- **Health features** always ship behind their own off switch, with every value in the vet-content settings file (item 1.2) marked "draft, pending vet review". Nothing new that tells an owner something about their bird's health reaches real users until an avian vet approves it. The live daily health check, care weight trend, emergency guides and passing guidance are approved by Brittany and stay as they are (Nov 23, 2026).
- **Mark an item done in this file in the same PR that finishes it** (move it to "Done" at the bottom with the PR number).

Where these items came from, with the detail behind each: `docs/flock/opening-scope.md`.

---

## Ready to build

**Community on desktop (CD1–CD9).**

**First in the queue (Brittany, Nov 30, 2026).** CD1–CD9 come before everything else in this list, in order, one at a time. That includes 2.6–2.8 below: their "a run picks this even though its PR is open" notes now apply only after CD9 is done. When CD1–CD9 moved here, nothing in 2.6–2.8 was mid-build (2.6 is built and held for review; 2.7 and 2.8 have no code yet), so nothing was left unfinished.

Spec: [`docs/desktop-audit/DESIGN_SPEC.md`](desktop-audit/DESIGN_SPEC.md) (approved by Brittany, Nov 30, 2026). Background: [`docs/desktop-audit/REPORT.md`](desktop-audit/REPORT.md). Approved mockups: [`docs/desktop-audit/mockups/`](desktop-audit/mockups/) (open the `.dc.html` files as HTML for exact colors, sizes and spacing). Build in this order, one PR per item. Match the mockups visually but build with the existing components and `K` tokens, never the mockup HTML.

Rules for every CD item:
- **Behind the Flock gate.** The desktop layout applies only on `/flock` paths while `flock_enabled()` is true. Free users, the care app, phones, the native apps, the iPhone Duo and iPads look and behave exactly as they do on `main` (a CD item never changes them; 2.8's iPad polish is its own held PR, and if it merges first, "as on `main`" includes it). Every PR shows screenshots at phone (iPhone 13), Duo (951×669, touch), 1024×768 and 1440×900, before and after, and has the "Free-user impact" section.
- **Agents may merge** under the normal merge policy (CLAUDE.md, "When a run may merge its own PR"): it's invisible to current users.
- **No placeholder content from the mockups:** nothing in [brackets], no sample bird names, no sample library items, no sample counts. Use real data or hide the element.
- **No new backend.** If part of the spec needs backend work that isn't already built, leave that part out and say so in the PR (and in the review queue's "Decisions agents made"). Known case: the Feed's header search (there is no post search yet).
- **New copy** goes in the review queue's "Copy that merged", before and after, as usual.
- **The e2e Community check** (`e2e/flock.shell.ts`) gets 1440×900 and 1024×768 desktop sizes (mouse, no touch) in CD1, and each later item adds its own desktop assertions there.

### CD4 The Feed's desktop layout and right-hand column
- **Mockup:** `Main.dc.html`
- **Done means:** on desktop, the forest header band holds the page title, lined up with the content; the feed column is about 640px wide and overlaps the band; under the journey story circles, an "Ask a question, share what worked, or say hello" prompt opens New post. At 1280px+, a right-hand column with Today's idea (`flock_todays_idea()`), your chapter's next event, and your journeys, each card hidden when it has no real data (the "Get the app" card comes in CD9). The spaces (`?space=`) use the same layout. **Header search is left out**: there is no post search backend; say so in the PR.
- **Size:** M
- **Depends on:** CD3
- **Overnight alone:** yes
- **Needs Brittany:** nothing (merge under the normal policy).

### CD5 Tasks and sheets as centered dialogs on desktop
- **Mockup:** `NewPost.dc.html`
- **Done means:** on desktop (1024px+, mouse), New post opens as a 600px centered dialog over the dimmed page, with Cancel, the title and Post inside its own forest header, and the same fields as today (post to, optional title, body, Add photos, attach a bird, the location note, the moments switch). Escape and Cancel close it, and focus returns to what opened it; a direct link to `/flock/post/new` still works. The same dialog treatment for Post an update, journey setup and the bottom sheets (Add something, Flag, Spaces). Phones, Duo and iPad keep today's full screens and sheets.
- **Size:** L
- **Depends on:** CD3
- **Overnight alone:** yes
- **Needs Brittany:** nothing (merge under the normal policy).

### CD6 The Journeys grid page
- **Mockup:** `Journeys.dc.html`
- **Done means:** on desktop, the header with the description line and a lime "Start a journey" button; "Your journeys" at the top, two across, each with "Post an update"; below, a three-column grid of journey cards (cover, skill tag, "[Bird] is learning [skill]" from real data, member and species), with "Member journey" kept on member-supplied skills. The Following / Everyone switch uses the existing `journey_following` and `journey_feed` reads; if either can't serve the grid as designed, leave the switch out and note it in the PR. Free-account limits and the "Part of the Flock" sheet work as today.
- **Size:** M
- **Depends on:** CD3
- **Overnight alone:** yes
- **Needs Brittany:** nothing (merge under the normal policy).

### CD7 The Library filter panel and grid
- **Mockup:** `Library.dc.html`
- **Done means:** on desktop, search moves into the header; the Filters sheet becomes a left-hand checkbox panel (multi-select type and subject, plus sort) using the app's existing `LIBRARY_SUBJECTS` and types, never the mockup's samples; the chosen filters show as removable tags above a three-column card grid. The same URL parameters and `flock_library_search_many` as today, so links and the phone's Filters sheet keep working.
- **Size:** M
- **Depends on:** CD3
- **Overnight alone:** yes
- **Needs Brittany:** nothing (merge under the normal policy).

### CD8 The widened frame for every other Community screen
- **Done means:** every other Community screen (post detail, comments, journey pages, member profiles, events, library items and series, places, pods, challenges, votes, settings and the rest) uses the same widened desktop frame and the sidebar or column, so nothing stays phone-width on desktop. Hover states on cards and nav items, visible focus rings, pointer cursors. A list in the PR of every screen checked at 1024 and 1440.
- **Size:** L
- **Depends on:** CD3
- **Overnight alone:** yes
- **Needs Brittany:** nothing (merge under the normal policy).

### CD9 The "Get the app" card (desktop browsers only)
- **Approved (Brittany, Nov 30, 2026):** decision 4 in `docs/desktop-audit/DESIGN_SPEC.md`. The card's job is getting desktop members to download the app for daily care; it never suggests the Community doesn't work in a browser.
- **Done means:** a card titled exactly "Get the Kya & Co. app for daily care", body exactly "Weigh-ins, health checks, and reminders work best on your phone.", a QR code, and a "Not now" button. **Placement:** at 1280px and wider, the last card in the right-hand column (CD4); from 1024px to 1279px, one small card at the bottom of the Feed; never under 1024px. **Dismissal:** "Not now" hides it on that device for 30 days; after that it can come back once; a second "Not now" hides it on that device for good (local storage, wrapped so a blocked store just shows the card; the rule unit-tested). **Tracking:** the QR code links to `/get-app?utm_source=flock&utm_medium=desktop_card`. Shown only when `useAppSurface` says `desktop` (never `native`, `installed-web` or a phone browser). The QR code is generated in the app with `qrcode-generator`, the library `/get-app`'s own chooser page already uses (`src/lib/storeChooserPage.server.ts`), so there's no third-party request; if it's a server-only import today, load it lazily so it adds nothing to the bundle for non-admins. The card's wording is pre-approved, so it needs no review-queue entry as long as it matches exactly; any other new copy in CD9 still goes in `docs/REVIEW_QUEUE.md` ("Copy that merged").
- **Size:** S
- **Depends on:** CD1, CD4
- **Overnight alone:** yes
- **Needs Brittany:** nothing (merge under the normal policy, like CD1–CD8, as long as the card uses exactly the approved wording).

**Community navigation redesign (CR1–CR14).**

Spec: [`docs/specs/community-navigation-redesign.md`](specs/community-navigation-redesign.md). Approved mockups: [`docs/specs/mockups/community-redesign-mockups.html`](specs/mockups/community-redesign-mockups.html) (screens Final-01 to Final-11). Build in this order. Match the mockups visually but build with the existing components and `K` tokens, never the mockup HTML; names, counts and bracketed titles in them are samples. Each PR shows its screen next to the mockup. Everything is behind `flock_enabled()` (admins only) except CR10, which adds one switch to the care side's moment sheet under the shared-code rule. Every item lists its new copy in the review queue; CR11 and CR12 were replaced by the guidelines walk-through (#584, Done), and so is CR13 (#591, Done): Brittany chose flagging, built from the walk-through's mockups 04–06.

**From "Later" (Brittany, Nov 30, 2026).** Build in this order, after CR14. 2.6 to 2.8 are held for Brittany's review, whatever the merge rules would allow; 2.9 may merge on its own when the merge rules pass.

### 2.6 A dead session on an open screen goes to sign-in
- **Done means:** when the session dies while a signed-in screen is open (the dashboard today empties its bird cards and stays put), the reader is sent to `/auth` with the path they were on kept, and lands back on it after signing in. Covered by a test that ends the session on an open screen.
- **Size:** S–M
- **Depends on:** none
- **Overnight alone:** yes
- **Needs Brittany:** her review before merge (it changes what current users see). Held for her.

### 2.7 Vet summary PDF that works in the native apps
- **Done means:** the vet summary's export button works in the iPhone and Android apps, using the react-pdf version from commit `43fd077` (`src/lib/vetSummaryPdf.tsx` and its part of `birds/$birdId.vet-summary.tsx`; `@react-pdf/renderer`), brought up to date with today's vet summary, so the button is no longer hidden there. The commit is still fetchable by its branch's last commit, without restoring the branch: `git fetch origin 638ac057448b3ba0901ec8ee00d7a59e4ea526e3` (checked Nov 30, 2026). Take only the PDF parts; the rest of that commit is old work. The PDF loads only when someone exports, never in the main bundle.
- **Size:** M
- **Depends on:** none
- **Overnight alone:** yes
- **Needs Brittany:** her review before merge (a care-app screen), and a check on a real phone. Held for her.
- **Package approved (Brittany, Nov 30, 2026, [on #623](https://github.com/the-kya-project/perch-perfect-plan/pull/623#issuecomment-7278205374)):** a run may add `@react-pdf/renderer` for 2.7 (`npm install @react-pdf/renderer@^4`, committing `package.json` and `package-lock.json`). Load it only when someone exports (a dynamic `import()`), never in the main bundle.
- **Build it on #623, not a new PR.** #623 is this item's held PR, opened before the package was approved. The next run picks 2.7 even though #623 is open (Brittany's exception to "no open PR", for this item only): merge `main` into its branch `agent/2.7-vet-summary-pdf-20261130` in a separate copy, build there, update #623's description, and keep it held for her review and a phone check. Never open a second PR for 2.7.
- **Built on #623 (Dec 1, 2026, Brittany's session):** the package merged in #640 and the PDF is built on #623, held for her review and a phone check. Don't rebuild it; moves to "Done" when #623 merges.

### 2.8 iPad landscape polish
- **Done means:** the `screens:duo` pages look intentional at both iPad sizes (`ipad-air-sideways`, 1180 × 820, and `ipad-pro-sideways`, 1366 × 1024, in `e2e/duo.screens.ts`): the weight log card no longer stretches too wide, there's no empty space beside the Home list, the side column has no long empty middle on tall screens, and text is no longer phone-sized. Before and after screenshots at both sizes in the PR. Phones and the Duo look exactly as before.
- **Size:** M
- **Depends on:** none
- **Overnight alone:** yes
- **Needs Brittany:** her review of the screenshots before merge. Held for her.
- **Unblocked (Brittany, Nov 30, 2026):** runs may use the Playwright browsers already on the Mac (CLAUDE.md, "Building and testing"); she's changing the hourly job's settings so they can. **Build on #624's branch, not a new PR.** #624 is this item's held PR, opened when the browsers couldn't start. A run picks 2.8 even though #624 is open (Brittany's exception to "no open PR", for this item only): merge `main` into its branch `agent/2.8-ipad-landscape-20261130` in a separate copy, take the before screenshots, build, take the after screenshots at both iPad sizes, put them in #624, and keep it held for her review. If a browser still won't start, say so in #624 and stop; never build it blind. Never open a second PR for 2.8.

---

## Needs Brittany before work starts

### Share card customization (photo or clip, framing, video)
- **Done means:** the share card can use any photo or clip from the bird's record or the camera roll (newest by default), the framing can be moved and zoomed per size, and a clip card saves as an MP4 (up to 30 s, clip sound with a switch) through `shareFile.ts`. Plan: `docs/share-card-customization.md`.
- **Size:** L (spike done Nov 29, then three PRs)
- **Depends on:** #606 (merged); #610 and #609 for the app parts
- **Overnight alone:** no (the plan needs Brittany's approval first)
- **Needs Brittany:** approve the plan, the copy, the big-moment default and which extra ideas to build. #609 ships only after this.

### 2.5 The sitter preview never stalls after a release
- **Done means:** the Nov 2 bug can't happen. The sitter preview catches up to a new release before it opens, and recovers a stalled frame. Checked in the iPhone Simulator with the app left open across a release (see the "Sitter preview stale-session test" memory).
- **Size:** M
- **Depends on:** 2.3 (and 2.4 if that's approved)
- **Overnight alone:** no (needs a hands-on Simulator check)
- **Needs Brittany:** the Simulator test with her, and merge.

---

## Waiting on Brittany's spec

**Agents never start items here early.** Each would wait for a short written spec from Brittany: what a member sees, what an admin does, and what's out of scope. Nothing is waiting right now: the approved specs are in [`docs/flock/specs/feature-specs.md`](flock/specs/feature-specs.md).

---

## Lowest priority (after everything else)

Nothing right now.

---

## Before billing opens

Billing merged switched off (`BILLING_ENABLED` off, Stripe test mode only). **Trial-first billing (1.24, Nov 30, 2026) replaces "free now, bill later":** every member is a Stripe subscription from the day they join, trialing with no card, and a trial that ends without a card pauses. Before it's turned on for anyone:

- [x] ~~Merge 1.24~~: merged Nov 30, 2026 (#628), switched off and in Stripe test mode. The migration applied to production on merge.
- [ ] Approve the trial reminder email copy (and the new billing screen wording) in `docs/REVIEW_QUEUE.md`, "Copy that merged", #628. Brittany is reviewing it separately; it stays English only until then, with Dutch after.
- [ ] Answer the Apple checkout question in `docs/REVIEW_QUEUE.md`, "Decisions agents made", #628: how iPhone signups fit trial-first billing, and whether the US storefront may still link to web checkout (and at what fee) before the iPhone paywall (1.22) is built.
- [ ] Set the trial settings at opening (`admin_set_billing_trials`: rolling or fixed, the season's length or end, the standard trial, Kya's Crew in the season).
- [ ] Add `payment_method.attached` to the test-mode billing webhook's events. Keep Stripe's own 7-day trial email off (Brittany, Nov 30).
- [x] ~~Test with a Stripe test clock~~: done in #628's test-mode walkthrough, all ten cases passing (`scripts/billing-walkthrough.ts`). It found and fixed one bug: resuming a paused membership left its first invoice unpaid.
- [ ] Before the Flock opens: an end-to-end test where Stripe itself delivers webhook events to the deployed app. A test-mode webhook endpoint pointed at a preview (with Vercel's Protection Bypass for Automation) or production URL, with real signature verification (`STRIPE_BILLING_WEBHOOK_SECRET`), confirming that trial start (`customer.subscription.created`), the trial ending soon (`customer.subscription.trial_will_end`), card added (`checkout.session.completed` in setup mode and `payment_method.attached`), paused, resumed and payment failed (`invoice.payment_failed`) all reach `/api/public/stripe/billing` and update access correctly. The #628 walkthrough called the handler directly with real Stripe test objects, so it didn't cover Stripe's delivery or the signature check against a real endpoint.
- [ ] Opening the Flock now needs billing on: with free-season rows retired, Flock access for new members comes only from their Stripe trial. Going live (a live Stripe key) is a code change Brittany approves.
- [x] ~~Build the founder release job.~~ Not needed with trial-first billing: a founder's trial pauses, and the price is lost only if the membership is canceled (1.24).
- **Decided (Brittany, Nov 30, 2026): no production read-only test account.** Brittany tests in the live app herself. Don't add a checklist item for the `PROD_READONLY_EMAIL` / `PROD_READONLY_PASSWORD` secrets. The read-only production check in `.github/workflows/free-user-regression.yml` stays in place but unused; don't delete it.
- [x] ~~**Confirm the daily trial-reminder job is scheduled in production**~~ Confirmed by Brittany (Nov 30, 2026): `billing-trial-reminders-daily` is scheduled and active in production, daily at 14:20 UTC. Original note: (`billing-trial-reminders-daily`, 14:20 UTC, from `20261130150000_billing_trial_first.sql`). The read-only role can't see `cron`, so check in the Supabase SQL editor on project `koyqdyamazuuwvqbttnj`: `select jobname, schedule, active from cron.job where jobname = 'billing-trial-reminders-daily';` (expect one active row, `20 14 * * *`). If it's missing, the migration's schedule block found no `onboarding-emails-daily` job; schedule it with `select cron.schedule('billing-trial-reminders-daily', '20 14 * * *', $$select private.call_cron_hook('/api/public/hooks/trial-reminders', '{}'::jsonb)$$);`. It does nothing while `BILLING_ENABLED` is off.
- [ ] Save the test-mode Customer Portal setup in Stripe.
- [x] ~~Run two test checkouts: one normal, one in the free season's last 49 hours.~~ The save-the-card checkout for the season's last 49 hours is gone (1.24).
- [ ] Have a native speaker read the Dutch.
- [ ] Run two test checkouts during a test free season, one with a "20% off for 3 months" promotion code and one with a "once" code, to see whether Stripe counts the months from when the card is added or from the first charge (1.17, #543).
- [x] ~~Build 1.21~~: replaced by 1.24 (rescue codes are now a Stripe trial of the partner's length with no card; gift holders get a trial at least as long as the gift).
- [ ] Build 1.22: membership in the iPhone and Android apps. **Built, held for Brittany (#638)**: Apple and Google in-app purchase through RevenueCat, switched off (`IAP_ENABLED` + `BILLING_ENABLED`) and sandbox only in code. It ships in the same release as web billing: Apple's rule 3.1.3(b) lets the iPhone app honor web memberships only while the same plans can also be bought through Apple. Before submitting the build, add the account-deletion line for store subscribers (below).
- [ ] **Your checklist for in-app membership (1.22).** Only you can do these. Never paste a key or secret into chat: each one goes straight into the dashboard named here. Product IDs must be typed exactly as written.

  **A. App Store Connect: agreements (appstoreconnect.apple.com)**
  1. **Business** (left menu, called "Agreements, Tax, and Banking" in older layouts): check that the **Paid Apps** agreement says **Active**. If it says "New" or "Pending", open it and accept.
  2. On the same page, check that **Bank Accounts** and **Tax Forms** (the U.S. form W-9) are filled in and approved. A new bank account takes 1–3 business days to verify.
  3. Small Business Program: open developer.apple.com → **Account** → **Membership details** and check it says "App Store Small Business Program: Enrolled" (15% instead of 30%). If not, enroll at developer.apple.com/app-store/small-business-program (about 2 weeks).

  **B. App Store Connect: the subscriptions**
  1. **Apps** → **Kya & Co.** → left menu **Monetization** → **Subscriptions** → **Subscription Groups** → **+**. Reference name: `The Flock`. Add a group display name ("The Flock") under **App Store Localization**.
  2. In the group, **Create** four subscriptions (Reference name / Product ID / Duration):
     - `Flock yearly` / `kya_flock_annual` / 1 year
     - `Flock monthly` / `kya_flock_monthly` / 1 month
     - `Kya's Crew yearly` / `kya_crew_annual` / 1 year
     - `Kya's Crew monthly` / `kya_crew_monthly` / 1 month
  3. **Levels** (the group's upgrade order; level 1 is the highest): 1 Kya's Crew yearly, 2 Kya's Crew monthly, 3 Flock yearly, 4 Flock monthly.
  4. For each subscription:
     - **Subscription Prices** → **Add Subscription Price** → United States. Pick: Flock yearly **$300.00**, or $299.99 if $300.00 isn't in the list; Flock monthly **$30.00**, or $29.99; Crew yearly **$444.00**, or $443.99, or the nearest price below if neither is listed; Crew monthly **$45.00**, or $44.99. Let Apple set the other countries. Write down the four you picked and tell Claude, so the backlog and the review queue match.
     - **App Store Localization**: a display name and a one-line description.
     - **Review Information**: a screenshot of the purchase screen (from a sandbox build, step G).
  5. **Introductory Offers** on each subscription (this is where the trial length lives, and where you change it):
     - Offer 1: **Free**, **6 months**, all countries. Start date: opening day. End date: the day the opening season ends.
     - Offer 2: **Free**, **2 weeks**, starting the day the opening season ends, no end date.
     - Apple gives each person one introductory offer per subscription group, counted from the day they start. App members always get a **rolling** trial, even when the web uses one fixed end date (`billing_trial_settings`, `trial_mode = 'fixed'`).
  6. **App Information** → **App Store Server Notifications**: paste RevenueCat's notification URL (step D4) into both **Production Server URL** and **Sandbox Server URL**, Version 2.
  7. **Users and Access** → **Integrations** → **In-App Purchase** → **Generate In-App Purchase Key**. Name it `RevenueCat`, download the .p8 file once, and keep it for step D2. Note the **Key ID** and the **Issuer ID** shown on that page.
  8. **Users and Access** → **Sandbox** → **Test Accounts** → **+**: make two testers, one with Country **United States** and one with **Netherlands**. Each needs an email address that isn't an Apple ID yet; a plus address works (yourname+sandbox-us@...).

  **C. Google Play Console (play.google.com/console)**
  1. **Setup** → **Payments profile**: check a payments profile is linked, with bank and tax info complete.
  2. **Kya & Co.** → **Monetize with Play** → **Products** → **Subscriptions** → **Create subscription**, four times (Product ID / Name):
     - `kya_flock_annual` / Flock yearly. Base plan ID `p1y`, **Auto-renewing**, billing period **1 year**, price **$300.00**.
     - `kya_flock_monthly` / Flock monthly. Base plan ID `p1m`, **1 month**, **$30.00**.
     - `kya_crew_annual` / Kya's Crew yearly. Base plan ID `p1y`, **1 year**, **$444.00**.
     - `kya_crew_monthly` / Kya's Crew monthly. Base plan ID `p1m`, **1 month**, **$45.00**.
     Google takes exact prices, so all four match. Set the other countries from the US price, then **Activate** each base plan.
  3. On each base plan, **Add offer** twice (this is where the trial length lives):
     - Offer ID `season`. Eligibility: **New customer acquisition**, "Never had any subscription". One phase: **Free trial, 6 months**. Activate it on opening day.
     - Offer ID `standard`. Same eligibility, **Free trial, 14 days**.
     While both are active the app offers the longer one, because RevenueCat picks the best free trial. **On the day the opening season ends, deactivate `season`**: Google can't schedule it the way Apple can.
  4. **Setup** → **License testing**: add your Google account and any testers. Their purchases are free test purchases.
  5. **Setup** → **API access**: link a Google Cloud project, create a **service account** with Play Console permissions **View financial data** and **Manage orders and subscriptions**, and download its JSON key once for step D3.
  6. **Monetization setup** → **Real-time developer notifications**: paste the Pub/Sub topic RevenueCat shows (step D3).

  **D. RevenueCat (app.revenuecat.com)**
  1. Create a project, **Kya & Co. (sandbox)**. A separate test project keeps previews away from production, as CLAUDE.md requires. The production project comes when billing goes live.
  2. **Project settings** → **Apps** → **+ App Store**: Bundle ID `com.thekyaproject.app`. Upload the .p8 file from B7, with its Key ID and Issuer ID.
  3. **+ Play Store**: package name `com.thekyaproject.app`. Upload the service account JSON from C5, and turn on **Google developer notifications** (copy the topic into C6).
  4. On the App Store app's page, copy the **Apple Server Notification URL** into B6.
  5. **Product catalog** → **Products**: import the four App Store products and the four Play products. The Play ones appear as `kya_flock_annual:p1y` and so on.
  6. **Product catalog** → **Entitlements**: create `flock` (attach all eight products) and `kyas_crew` (attach the four Crew products).
  7. **Product catalog** → **Offerings** → make `default` the **current** offering, with packages: **Annual** → kya_flock_annual (both stores), **Monthly** → kya_flock_monthly, a custom package `crew_annual` → kya_crew_annual, and `crew_monthly` → kya_crew_monthly.
  8. **Integrations** → **Webhooks** → **+ Add webhook**: URL `https://<the preview URL>/api/public/revenuecat/webhook` for sandbox testing. **Authorization header value**: a long random string you make up (for example from a password manager). Environment: **Sandbox**.
  9. **Project settings** → **API keys**: here are the **public app-specific keys** (`appl_…` for iOS, `goog_…` for Android) and a **secret API key** (create a v1 secret key named "Kya server").

  **E. Vercel (vercel.com → pet-sitter → Settings → Environment Variables)**: add these to the **Preview** scope only, for sandbox testing, from the RevenueCat sandbox project. Nothing goes in Production until billing goes live.
  - `REVENUECAT_IOS_KEY`: the `appl_…` public key
  - `REVENUECAT_ANDROID_KEY`: the `goog_…` public key
  - `REVENUECAT_SECRET_KEY`: the secret API key (mark it **Sensitive**)
  - `REVENUECAT_WEBHOOK_SECRET`: the Authorization header value from D8 (Sensitive)
  - `IAP_ENABLED` = `true` and `BILLING_ENABLED` = `true` (Preview only)

  **F. Xcode, once**: open `ios/App/App.xcodeproj` → target **App** → **Signing & Capabilities** → **+ Capability** → **In-App Purchase**, if it isn't already listed.

  **G. Then tell Claude.** Claude makes a sandbox test build pointed at the preview (`KYA_CAP_SERVER_URL`), and walks you through buying, restoring, cancelling and a refund with the sandbox tester on your iPhone and an Android phone.

### 1.24 Trial-first billing: a Stripe subscription from the day you join
Brittany's decision (Nov 30, 2026). **Merged Nov 30, 2026 (#628), switched off with `BILLING_ENABLED` and Stripe test mode only.** Replaces the "free now, bill later" model (free-season rows converted to Stripe later, the card-collection step, the founder release job) with one path.
- **The model:**
  - Joining creates a Stripe customer and subscription at once, trialing, with no card (`startMembershipTrial`, `src/lib/billing.functions.ts`; no default payment method, `trial_settings.end_behavior.missing_payment_method = 'pause'`).
  - A trial that ends with no card **pauses**. Adding a card (a card-only Checkout, or the Customer Portal) resumes the same subscription and charges that day.
  - Flock access from billing comes only from the Stripe status the webhook writes: trialing or active yes; past_due until the period's end; paused, unpaid, canceled no. The care app is never gated.
  - Trial settings are configuration (`public.billing_trial_settings`, `admin_set_billing_trials`): rolling (N months from each join, default 6) or fixed (one end for everyone) for the opening free season, a standard trial after it (default 14 days), and Kya's Crew in the season (default on, Brittany to confirm).
  - Founding 50: the $15 price with the same opening trial and no card; only for open claims, at most 50; promotion codes never apply.
  - Rescue codes: approval no longer creates a row; the adopter's trial is on the regular Flock plan for the partner's `trial_months` (default 6, `admin_rescue_partner_trial`).
  - Promotion codes: at signup (`/flock/join?promo=`) or on Membership during the trial, regular Flock and Kya's Crew only; they stack with the trial and apply once paid billing starts. Stripe enforces "first-time order only" when the code is made that way in the Dashboard.
  - Reminders 30 and 7 days before a trial ends with no card (the 30-day one skipped for trials under 30 days): in the app (Membership and the Feed) and by email from the daily hook `trial-reminders`.
  - Every failed payment on a founding membership emails Brittany (once per invoice).
- **Retired:** free-season rows from `flock_join()` (it now answers `member` or `trial_needed`), the founding claim's undated row (the one in production is deleted by the migration; it never granted anything), rescue rows on approval, the save-the-card checkout for the season's last 49 hours, the "add your card before the season ends" card step. A trigger refuses new `free_season`, `founding` or `rescue` rows. Gifts, comps and chapter leads are unchanged.
- **Done means:** `20261130150000_billing_trial_first.sql`; `npm run test:billing` (no-card signup, rolling and fixed ends, pause and resume, founding cap and promo exclusion, rescue trials, promo stacking, access by status, reminders); `supabase/checks/billing_trials_checks.sql` plus the updated billing, opening, grants, rescue, gift and founding checks; docs updated (this file, `docs/flock/payments-plan.md`, CLAUDE.md).
- **Size:** L
- **Overnight alone:** no (payments)
- **Decided (Brittany, Nov 30, 2026):** Kya's Crew switch on (final call at opening); Stripe's own 7-day trial email off; founders keep the $15 price while paused.
- **Still open (in "Before billing opens" above):** approval of the reminder email copy and screen wording, the Apple checkout question, and the end-to-end test with Stripe delivering signed webhooks to a deployed app.

### 1.21 No card until the free months end: rescue adopters and gift holders (replaced by 1.24)
**Replaced by 1.24 (Nov 30, 2026).** Trial-first billing covers it: rescue adopters get a no-card Stripe trial of their partner's length, gift holders a trial at least as long as their gift, and a trial that ends with no card pauses instead of a 7-day grace week. The approved copy below stays for reference; 1.24's screens reuse the card step and need their own read.
Brittany's decisions: rescue adopters on Nov 28, 2026, gift holders and the follow-ups below on Nov 29, 2026.
- **The rule:**
  - A member who joins with a rescue partner code (1.16) isn't asked for a card during their six free months.
  - A member who redeems a gift isn't asked for a card when they redeem it. They're asked only when the gift is about to end.
  - About 7 days before the free months end, both get a friendly reminder to add a card so they keep their Flock membership.
  - If no card is on file when the free months end, they get 7 days' grace with full access and a gentle reminder. After that the membership pauses. Their birds, posts, journeys and badges stay saved, and adding a card turns everything back on. The free care app works the whole time.
  - Nothing here ever charges anyone without a card they added themselves. It must work for founders, rescue codes and gifts, and never combine with a founding spot.
  - **Follow-ups (Nov 29, 2026):** founders get the same 7-day grace. The reminder also goes out as an email. A card added after the free months end is charged right away, with no 14-day trial. Adding a card has to work in the iPhone and Android apps too, which is its own full build (1.22). `is_flock_member()` may change to count the grace days. The 14-day hand restore for founders still counts from the free season's end.
  - **Later on Nov 29, 2026 (#615):**
    - The 14-day trial for new members after the free season is card-free: 14 days of access on our side, then the same reminder, grace week and pause (payments plan, 6f). There's no Stripe or Apple trial.
    - Brittany approved the mockups and the copy (round 2, complete sentences). The copy is in [`docs/flock/specs/app-billing-copy.md`](flock/specs/app-billing-copy.md). The mockups are `Gift-*`, `Rescue-CardStep` and `New-*` in [`docs/flock/mockups/billing/v2/`](flock/mockups/billing/v2/), shown next to the approved originals on [`compare-app-billing.html`](flock/mockups/billing/compare-app-billing.html).
    - Every "[free season end]" on the card step, checkout, "You're all set" and Membership becomes the member's own end date.
- **Done means:**
  - The card step and "Add your card" prompts never appear for a member whose current access comes from a rescue row (`source = 'rescue'`) or a redeemed gift, until 7 days before that row ends.
  - From 7 days before the end, a reminder card shows on Membership and on the Feed, with "Add a card" and "Not now". "Not now" hides it for 2 days.
  - A card added before the end starts the subscription at $0 today, with the first charge on the day the free months end (`trial_end` = the row's end, the same pattern as the free season).
  - A card added after the free months end (during grace or while paused) is charged right away. There's no 14-day trial, gift holders included.
  - With no card at the end there are 7 days' grace with full access and the grace banner. Day 8 onwards is the paused screen. Nothing is deleted or hidden from the member's own view of their data, and adding a card restores access at once. The paused member can still read their own posts and journeys and keep using the care app.
  - No code path creates a Stripe subscription, invoice or charge without a card the member added in the card step. A check proves it: a rescue or gift member with no card, run past the end and through grace, has no Stripe customer, subscription or charge.
  - Founders get the same 7-day grace after the free season ends: full access, the founding spot held, and the grace banner. The founder release job runs when the grace ends instead of at the free season's end, and releases only founders who still have no card. Brittany can still restore a released founder by hand within 14 days of the free season's end, so 7 days remain after grace (decided Nov 29, 2026). A founding claim never gets rescue months (already refused by `place_rescue_grant`). A gift held by a founder never extends, replaces or re-opens the founding price.
  - Grace is counted by `is_flock_member()` (approved by Brittany, Nov 29, 2026): it counts a rescue row, a redeemed gift or a founding membership with no card for 7 days past its end. A `supabase/checks/*_checks.sql` block proves care flows are unchanged and nothing else about who counts as a member moves.
  - **Email:** at the same time as the reminder card, the people it goes to show up on a no-card list in `/admin/members` and `/admin/founding` (CSV with first name and email; rescue, gift and founder separately), so Brittany can send the reminder from Brevo herself. The app sends no email (see the payments plan, "Emails").
  - In the iPhone and Android apps, the reminder, grace banner and paused screen show too. Their button opens the in-app purchase from 1.22 once that build is live. Until then, phones show the same screens with the web link.
  - Everything stays behind `BILLING_ENABLED` and Stripe test mode. English wording below (approved by Brittany first), Dutch later in a separate pass. Pinned by `npm run test:billing` and a new `supabase/checks/*_checks.sql` block.
- **Wording:** approved (round 2, Nov 29, 2026) in [`docs/flock/specs/app-billing-copy.md`](flock/specs/app-billing-copy.md), sections 1, 2 and 6–9: the gift and rescue card step, checkout, "You're all set" and Membership lines, the reminder, the grace period, the paused screen and the Feed banners, in English with a Dutch draft. It replaces the earlier draft reminder, grace and paused wording from #613. Still draft, from #613, not covered by round 2:
  - **Card step line after the free months have ended:** "You'll be charged {price} today. You can cancel any time."
  - **Grace banner, founders:** "Your free season has ended. Add a card by {date} to keep your founding spot and your $15 price. You haven't been charged."
  - **Reminder email (Brittany sends it from Brevo; rescue and gift versions):** subject "Your free months in the Flock end on {date}" (gift: "Your gift membership ends on {date}"). Body "Hi {first name}, your free months in the Flock end on {date}. Add a card to keep the Flock going for you: your journeys, your chapter and everything you've shared. You won't be charged before {date}, and you can cancel any time." Button "Add a card". Last line "If you'd rather not, there's nothing to do. Your birds and the care app stay free."
  - **On phones, before 1.22:** "Add a card at app.thekyaproject.com to keep your membership."
- **Size:** L
- **Depends on:** 1.14 and 1.14a (billing and the card step), 1.16 (rescue codes), gifts (done). The in-app button depends on 1.22.
- **Overnight alone:** no (payments)
- **Needs Brittany:**
  - The main wording is approved (round 2). Still to approve: the four #613 lines above (the card step line after the free months, the founder grace banner, the email, the phone line).
  - A native speaker's read of the Dutch.
  - Her OK to merge.

### 1.22 Membership in the iPhone and Android apps (full build)
**Built Dec 1, 2026 (#638), held for Brittany: switched off and sandbox only.** Brittany changed the direction (Dec 1, 2026), and it replaces two earlier decisions below:
- **No web-checkout links in the apps**, US included (this replaces 1.22a's US link-out).
- **Google Play billing on Android** (this replaces 1.22c's "no payment in the Android app").

Each app sells only through its own store, via RevenueCat. The web keeps Stripe. One membership per person: store purchases write the same `entitlements` rows, and the web and app each send members who pay the other way to where they manage it. Founders, rescue codes and Stripe promo codes stay web-only. Trials are the stores' introductory offers (6 months for the opening season, 14 days after), rolling only. Code: `src/lib/storeBilling.ts`, `src/lib/storeWebhook.ts`, `src/lib/iap.ts`, `src/components/flock/StoreMembership.tsx`, `/api/public/revenuecat/webhook`, `20261201100000_store_billing.sql`. Tests: `npm run test:store-billing`, `supabase/checks/store_billing_checks.sql`. Brittany's setup checklist is under "Before billing opens".

Brittany's decision (Nov 29, 2026): adding a card has to work in the apps, not only on the web (#613). Later the same day she set the direction below and approved its mockups and copy (#615). Today the card step never runs in the native apps (CLAUDE.md, "Flock billing"). That line is updated as part of this build, which also needs a new App Store and Play Store build, archived after `npx cap sync` (see CLAUDE.md, "Conventions and gotchas") and shipped early enough that most people have it before billing opens. The same rules apply as on the web: no charge without the member starting it, free months and grace counted the same, and nothing combined with a founding spot.

**Direction (Brittany, Nov 29, 2026):** app members see the same billing screens she approved for the web (the 1.14a card step and checkout, and the 1.15a Kya's Crew options), not a separate paywall. Only how the screens end differs:

| Where | How the screens end | Allowed? (rules checked Nov 29, 2026) |
|---|---|---|
| Web | Stripe Checkout, as today | Yes |
| iPhone, US storefront | **"Add my card" opens our web checkout in Safari.** From the day the member's free time ends, "Pay with Apple" sits beside it at the same size. | The link is allowed while the court order stands, but **Apple still expects its own purchase to be offered too** (3.1.1, 3.1.3(b)). Apple made Patreon add in-app purchase next to web checkout (deadline Nov 1, 2026). Apple may also stop the link being more prominent than its own button. |
| iPhone, every other storefront (the Netherlands) | **Apple's payment sheet** | Yes. An EU web link is also allowed (Apple's EU terms since Oct 1, 2026: 10% in the Small Business Program, Apple's disclosure sheet, a 12-month commitment, iOS 26.2+), but the mockups don't use it. |
| Android, US | **No pay button:** a "Finish on the website" note with the address as plain text | Linking out means enrolling in Google's external content links program: 10% on every subscription and renewal, the Play Billing Library in the app, Google's information screen, and reporting each purchase and renewal to Google. **Not worth it yet.** A "consumption-only" app may say where to buy as long as nothing is a link or button (Google's Payments policy FAQ). |
| Android, everywhere else | The same note | Yes, with no link or button. In the EEA, Google's external offers program would allow a link (10%), with the same native work. |

**Rules checked Nov 29, 2026:**
- **Apple:**
  - The App Review Guidelines were updated Oct 16, 2026; 3.1.1(a), 3.1.3 and 3.1.3(b) are as above.
  - The paywall has to show the plan's name and length, the full price billed (most prominent; a monthly breakdown smaller), what it provides, the trial terms if any, a way to restore purchases, a way to manage or cancel, and links to Terms of Use and the Privacy Policy, on our own screen. Apple's sheet alone isn't enough.
  - Free trials come in fixed lengths from the purchase day (3 days, 1–2 weeks, 1, 2, 3 or 6 months, 1 year), once per subscription group, so Apple can't charge on a date we choose.
  - Apple's billing grace period for failed renewals is 3, 16 or 28 days (not 7).
- **The US court case:**
  - The Ninth Circuit (Dec 11, 2025) upheld the contempt finding but reversed the ban on any fee for web-link sales, and sent the fee question back to the trial court.
  - The Supreme Court took Apple's appeal on June 30, 2026 (No. 25-1311, limited to the contempt standard). Argument is Jan 11, 2027, and there's no stay.
  - In August 2026 Apple asked the trial court for 15% on US web-link sales (10% on renewals, 5% in the Small Business Program). There's no ruling, and no fee applies until there is.
- **Google:**
  - Since Oct 29, 2025, Play Billing isn't required for US users. The external content links and alternative billing programs started Dec 9, 2025, with reporting and fees from Oct 1, 2026.
  - The March 2026 Epic–Google request to change the injunction was withdrawn in July 2026. The original injunction still applies.
  - Since June 30, 2026, in the US, UK and EEA, Play Billing costs 15% on subscriptions (10% service + 5% billing), and web links cost 10%.
  - Outside the US and EEA, Section 4 of the Payments policy still bars links or buttons to other payment methods.

**Fallback if Apple wins its appeal:** the US web link is a per-storefront setting from the start (on for the US only).
- A fee comes back near the Small Business rate (about 5%): keep the link. It still costs less than Apple's 15%, and we report web sales to Apple as required.
- The link is restricted again or the fee nears Apple's own cut: switch the US setting off. US iPhone members then get the Netherlands screens (Apple's sheet only). Members already paying on the web keep paying there.

No new screens either way.

#### 1.22a App billing screens: mockups and spec
- **Status:** mockups and copy approved by Brittany (Nov 29, 2026); the copy is round 2: every line in [`docs/flock/specs/app-billing-copy.md`](flock/specs/app-billing-copy.md), word choices as written), and the mockups match it. The Dutch is drafted in the same file and waits for a native speaker's read. Draft mockups in [`docs/flock/mockups/billing/v2/`](flock/mockups/billing/v2/), each shown next to its approved original on [`compare-app-billing.html`](flock/mockups/billing/compare-app-billing.html). Every changed screen is a copy of the approved one with only wording or the pay button swapped. Held for Brittany's OK.
- **What's in them:**
  - **iPhone US:** the approved card step, with "Opens our checkout in Safari" under the button. Back in the app, the approved "Confirming your card" screen, unchanged.
  - **iPhone outside the US:**
    - the card step with Apple's prices in the local currency, the yearly price shown first ("€299.99/yr", then "About €25 a month"), as Apple requires;
    - How it works: "Start with your Apple ID. Apple charges your first payment today", then "After that", then "Cancel anytime" in iPhone Settings;
    - "Continue with Apple" instead of "Add my card · $0 today";
    - "Paid with your Apple ID · Restore purchases · Terms of Use · Privacy Policy" instead of "Secure checkout with Stripe";
    - Apple's sheet (drawn for reference), "You're all set", and Membership with "Manage in Settings".
  - **Android:** the same screens, ending with "Finish on the website" and the address as plain text.
  - **Gift holders and rescue adopters (all platforms):** every "[free season end]" becomes "[your free months end]" on the card step, checkout, "You're all set" and Membership. See 1.21.
  - **Apple and dates:** "$0 until [date]" isn't possible with Apple. So outside the US the Apple button opens on the day the member's free time ends (the reminder shows a greyed-out "Start with Apple on [end date]"), and the 7-day grace period gives them a week to start. The alternative, a one-month Apple trial offered a month ahead, charges each person on their own date and uses up their one Apple introductory offer, so it's not recommended.
  - **New screens:** the reminder 7 days before free time ends, the 7-day grace period, and the paused membership. Each comes in versions for the web, iPhone in the US, iPhone elsewhere and Android (1.21).
- **Done means:**
  - Brittany approves the mockups.
  - A short spec (`docs/flock/specs/app-billing.md`) records the per-storefront rules above, the copy in English and Dutch, and the states: founders, gift and rescue, free season, subscribed on the web, subscribed through Apple, past due, restore found nothing, purchase cancelled, Ask to Buy pending.
  - The approved screens replace the drafts.
- **Size:** M
- **Overnight alone:** no
- **Needs Brittany:**
  - the mockups and copy are approved (Nov 29);
  - in the US, whether "Pay with Apple" appears only once free time ends (as drawn) or from the start, with "Apple charges today";
  - outside the US: decided, the Apple button waits for the end date. The 14-day trial is card-free on our side, so there's no Apple trial;
  - whether to try Apple's EU web link in the Netherlands later.

#### 1.22b App billing: build, switched off and sandbox only
- **Done means:**
  - **The screens:** the approved 1.14a/1.15a screens show inside `/flock` in the iPhone and Android apps (Membership only, never the care app), with the 1.22a endings. The ending is chosen by the App Store storefront (StoreKit's storefront country, not the account's address) on iPhone, and by platform on Android.
  - **The US web link:** opens our checkout in the system browser (never an in-app web view) with a short-lived sign-in hand-off, then returns to "Confirming your card". It's a per-storefront setting (`IAP_LINK_OUT_STOREFRONTS`, default `US`).
  - **Apple in-app purchase through RevenueCat:** `@revenuecat/purchases-capacitor`, guarded by `nativePluginAvailable("Purchases")`. Older builds without it show "Update the app to join from your iPhone". RevenueCat is configured only after sign-in, with `app_user_id` = the Supabase user id.
  - **The RevenueCat webhook:** `/api/public/revenuecat/webhook`, with its own secret and a 503 while off. It re-reads the customer on every event and records each event once in `billing_events`. It writes the **same `entitlements` records as Stripe**:
    - `source = 'apple'`, `external_ref` = the original transaction id;
    - the plan from the product;
    - `giving_rate`;
    - `will_renew`, `cancel_at_period_end`, `current_period_end`;
    - status as in the payments plan's events table.
  - **`syncMyPurchases`** after a purchase and a restore.
  - **Account deletion and settings:** the line telling iPhone subscribers to cancel in Apple's settings (5.1.1(v)).
  - **Who sees the Apple button:**
    - the free season, gift holders and rescue adopters: from the day their free time ends (Brittany's rule; Apple can't wait for a date);
    - founders: never (web only, decision h7);
    - Kya's Crew: no trial.
  - **Android:** sells nothing and links nowhere; the "Finish on the website" note only.
- **Off and sandbox only:**
  - Nothing runs unless `IAP_ENABLED` is exactly `true` **and** `BILLING_ENABLED` is on.
  - The webhook refuses any event that isn't from the `SANDBOX` environment, in every deployment. Going live is a code change Brittany approves.
- **Tests:**
  - `npm run test:iap`: storefront → ending (US link, others Apple, Android note); the Apple button's dates for the free season, gift and rescue; founders get nothing; event fixtures.
  - `supabase/checks/iap_checks.sql`: an Apple row and a Stripe row behave the same in `is_flock_member()`; free-season, gift and rescue rows are untouched.
  - A sandbox purchase, restore, cancel and refund on a real iPhone, recorded in the PR.
- **Free-user impact:** none. Everything is inside `/flock`, and the plugin loads only there.
- **Size:** L
- **Depends on:** 1.22a approved, 1.21, and Brittany's setup (below)
- **Overnight alone:** no
- **Needs Brittany:**
  - the setup below;
  - a sandbox test on her own iPhone;
  - her go-ahead to merge, since it ships in a native build;
  - which Apple billing grace period to use for failed renewals: 3, 16 (the plan's choice) or 28 days.

#### 1.22c Android: Google Play's rules and a recommendation
- **Recommendation: no in-app payment and no Google enrollment for now, in any country.**
  - The Android app shows the approved screens ending with "Finish on the website" and the address as plain text, which Google allows everywhere.
  - Members who pay on the web use the Flock in the app.
- **Revisit when** Android members are a real share of paying members. Then compare:
  - Play Billing through the same RevenueCat project (15%, `source = 'google'`, already allowed);
  - the US external content links program (10%, Play Billing Library 8.2.1+ via a native plugin, Google's information screen, reporting every purchase and renewal to Google);
  - in the EEA, the external offers program (10%).
- **Done means:** this recommendation, or Brittany's alternative, is written into `docs/flock/payments-plan.md`, replacing h14's "confirm Google Play's rules".
- **Size:** S
- **Overnight alone:** no
- **Needs Brittany:** the decision.

### What Brittany sets up herself (for 1.21 and 1.22)
- **App Store Connect agreements:** the Paid Apps agreement, banking and tax forms (1–3 business days to verify the bank). Small Business Program enrollment, for 15% (about 2 weeks). It also lowers any future US web-link fee.
- **App Store Connect products and prices:**
  - a subscription group "The Flock" with four auto-renewing products: Flock monthly, Flock yearly, Crew monthly, Crew yearly;
  - US prices of $29.99 / $299.99 (or exact $30 / $300), Crew's matching prices, and Apple's local prices for the Netherlands (check the euro amounts shown);
  - no introductory offer, now or later. Trials are card-free Stripe trials on our side (Brittany, Nov 29, 2026; trial-first billing 1.24, Nov 30), so Apple never needs a trial;
  - the Billing Grace Period (3, 16 or 28 days);
  - Server Notifications V2 pointed at RevenueCat;
  - an In-App Purchase key;
  - sandbox tester accounts, one for the US storefront and one for the Netherlands.
- **RevenueCat account:**
  - a project and the iOS app (bundle id, the In-App Purchase key);
  - the four products, entitlement `flock`, one offering;
  - the webhook URL and its secret in Vercel (`REVENUECAT_WEBHOOK_SECRET`), and the public SDK key (`REVENUECAT_IOS_KEY`), sandbox only until going live.
- **Offer codes**, made in App Store Connect to mirror the Stripe codes in use (the table in the payments plan, section d): free months on all four plans, reduced monthly on the monthly plans, a reduced first year on the yearly plans. There's no founding code. Lengths are fixed and whole months only.
- **Legal:** the Terms of Use (EULA) link (Apple's standard EULA or our own `/terms`) in App Store Connect and on the screens, and the privacy line about payment processors (part of 1.5).
- **Google Play:** nothing for now. Enrolling in a program is only needed if 1.22c changes.
- **Release:** submit the iOS build with the products attached. Allow a week for a first-subscription rejection and resubmission.

---

## Last: when Brittany decides to open

The launch PR itself (1.18) is already merged dark. What's left before opening is the items below, then switching it on.

### 1.18 The launch PR (PR C): built, merged dark, switched on at opening
- **Status:** built and merged dark in #493. The switch (`flock_settings.members_open`) is off and opening day isn't set, so only admins can open the Flock. Nothing more to build or merge for it: at opening it's switched on with SQL (step 8 below), after opening day is set and 1.5 is live.
- **What #493 did:** the "Join the Flock" screen with a required "I'm 18 or older" confirmation and the community guidelines, both stored (`flock_agreements`); `flock_enabled()` true for members once the switch is on; the Community button as the entry point; the free-user regression check asserting nothing changes while it's off, plus a switch-on part that checks what a free account sees and that joining gives exactly one free-season membership.
- **The Community button is the only entry point.** No promotional Community invite card on Home or anywhere else for free users: Brittany decided this on Nov 19, 2026, because it feels too salesy. Don't add one back.
- **Size:** L (done)
- **Overnight alone:** no
- **Needs Brittany:** switching it on is the launch decision.

### 1.5 Legal pages
- **Done means:** `/terms` and `/privacy` carry Brittany's approved community, billing and age text (from `docs/legal/drafts/2026-11-flock-legal-update.md`), plus D2.2's three weather-reminder changes to `/privacy` (Brittany, Nov 28, 2026: they go out with this update, not on their own). The post-deletion wording goes live only once 1.3 has.
- **Size:** M
- **Depends on:** the final legal text, 1.3
- **Overnight alone:** no
- **Needs Brittany:** the legal text.

### 1.19 Content loading
- **Done means:**
  - Today's ideas are `ready` for the first two weeks after opening.
  - The 14 journey skills (descriptions and safety notes) are approved.
  - The Library's opening items, the chapter collections' listings and the Start here posts are in.
- **Size:** Brittany's time
- **Depends on:** content approval
- **Overnight alone:** no
- **Needs Brittany:** all of it.

### D1.3 Weight baseline alerts on for everyone
- **Done means:** the vet-approved values are in the settings file and the switch is on for everyone.
- **Size:** S
- **Depends on:** D1.2 (#549), the vet's sign-off
- **Overnight alone:** no
- **Needs Brittany:** the vet's approval and her go-ahead.

---

## When Brittany says we're opening

1. Brittany picks **opening day** and the **free season's end**, and sets the **payments timeline** (when cards are asked for, when billing starts, when the iPhone paywall appears). Then update `docs/flock/payments-plan.md` to match.
2. Fill in both settings on production in one step (Brittany, in the Supabase SQL editor):
   - `select public.admin_set_flock_dates('<opening> America/New_York', '<end> America/New_York');`

   The database refuses an opening day without an end, so the two always go in together. Unstarted founding and gift grants re-date themselves.
3. Check that the founding, gift and redeem pages now say "The Flock is free for everyone until {date}.", that the membership screen shows the end date, and that the founding page's "all 50 claimed" box follows opening day. Emails don't read the settings: check their wording by hand.
4. **Dry run on production** with admin accounts: join → post → journey → report → block → kill switch, on web, iPhone, iPad and Duo.
5. **Name reviewers** for `/admin/review`.
6. **Community guidelines walk-through merged:** Brittany's final guidelines are live through the walk-through (`/flock/agree`, replacing CR11 and CR12), and only one guidelines version is in use, so members agree once.
7. **Code freeze:** no merges for the days around opening, apart from fixes Brittany approves.
8. Brittany drafts the opening emails in Brevo and updates the website (Webflow). Nothing is scheduled to send on its own.
9. **Open:** switch on 1.18 with `select public.admin_set_flock_members_open(true);` (opening day from step 2 must be set first; `false` turns it off again and members keep their memberships). Then check the free-user regression check and save-error alerts that morning.
10. Health features without vet approval stay switched off. Everything else opens.

---

## Later (deferred, still applies)

### Push
- **Foreground notifications show nothing on iOS.**
  - Handle `pushNotificationReceived` in `src/lib/pushNative.ts` and show it in-app (a toast or an inbox badge).
  - Needs a native build on both platforms.
- **Android push has never been tested on a real device.** Install from Play internal testing (create a tester list first), enable push, confirm a notification arrives.
- **Duplicate notifications with both the PWA and the store app installed.** Simplest fix: remove the PWA. Only write code if real users hit it.

### Native app
- **Share cards: save straight to Photos (images and MP4) and share in the Android app.** Built in [#609](https://github.com/the-kya-project/perch-perfect-plan/pull/609) (held): iPhone `@capacitor-community/media` ("Add Photos Only" access); Android `@capgo/capacitor-file-sharer` (shared Pictures and Movies folders, kept after uninstall, no permission on Android 10+, the share menu on 9 and below); storage permissions removed; iOS 1.3.0 (14), Android 5 / 1.3.0; `test:share-file` and `test:native-media`. **Needs Brittany:** merge after #606, then the archive, TestFlight, Play upload and submission steps with help.
- **Deep links for email links.** The code is built. Still to do, in order:
  1. Android app-signing SHA-256 into `ANDROID_APP_SIGNING_SHA256`.
  2. Associated Domains on the Apple identifier, then regenerate the profiles.
  3. `links.thekyaproject.com` on Vercel.
  4. New store builds.
  5. `EMAIL_CLICK_ORIGIN`.
  6. Turn off Brevo click tracking for transactional sends.
  7. Test in Apple Mail and Gmail.

  (Vercel, Apple and Brevo steps are Brittany's.)
- **`appendUserAgent: 'KyaApp'`** takes effect with the same store build.
- **"Open settings" button when push is denied.** Needs a plugin such as `capacitor-native-settings` and a store build. The UI is ready (`canOpenSettings` in `scans.settings.tsx`).
- **Duo cover screen side column.** The native app needs to report which screen it's on (`useDuoMode()`), and it needs a native build. Approved design: the "Proposed: Home folded (cover screen)" artboard.
- **Sign in with Apple, overlapping requests.**
  - Extend `patches/@capgo+capacitor-social-login+<version>.patch`, so the Apple provider keeps a handler per request.
  - Test on a real iPhone.
  - Needs a native build.

### iPhone Duo: half-folded ideas (not now)
- **Weigh station:** with the phone half-folded, the bird's photo shows on top and a number pad on the bottom, weighing the whole flock hands-free.
- **Tripod mode:** filming hands-free. Needs native camera work and a store build.

### Security / infrastructure
- **CSP is still report-only.** Read the `[csp-report]` lines in Vercel runtime logs, add any hosts that are really needed, then switch to enforcing. Never flip it blind.

### Product
- **1.12 Flock insights.** On hold (Brittany, Nov 28, 2026): a later idea, not on the build list. Spec: [Flock insights](flock/specs/feature-specs.md#flock-insights-112) · Mockup: [`SpecInsights.dc.html`](flock/mockups/SpecInsights.dc.html). Already decided: Diet conversion shows no typical length, anywhere (no number, no range and no "usually takes" line), because it could read as health guidance (Brittany, Nov 24, 2026). Nothing is to be built until she reopens it; then it needs her before work starts.
- **1.10a Short clips as challenge entries.** Decided (Brittany, Nov 24, 2026, on #547): not now. Challenge entries are a few sentences plus up to four photos. Clips would need clip support on Flock posts first (Cloudflare Stream uploads, the clip limits, playback and the "never the player's own error" handling, as journey clips have). Not to be built until she asks for it; then it needs her before work starts.
- **1.9 Pre-approval for more spaces.** Decided (Brittany, Nov 22, 2026): pre-approval stays on Do good only, as it works today. No other space waits for review, and nothing here is to be built unless she reopens it.
- **The onboarding quickstart is shelved.** Finished work is parked on `origin/redesign/onboarding-quickstart`. Don't resume it without asking.

### Release / store
- **Android still shows "Kya" on the launcher.** The fix is committed in `strings.xml` and rides along with the next Android build. Bump `versionName` to match iOS then.
- **App Store Connect rejection emails go somewhere unread.** Point App Review notifications at a mailbox that's read (Brittany, in App Store Connect).

### Housekeeping
- **Run `test:no-home-screen` in CI** once QA credentials can be stored as a secret.
- **`appstore-screenshots/` is untracked.** Decide: commit, Git LFS, or keep out. It's left undecided on purpose.

---

## Dropped (do not build)

- **D5.1 Weekly recap by push** (dropped by Brittany, Nov 23, 2026; PR #524 closed without merging). Push notifications are only for things the owner needs to act on, and a recap only reports what happened. The existing 10- and 30-day check-in nudges stay exactly as they are.

---

## Done

- **CD3** The Community's permanent sidebar in desktop windows 1280px and wider (behind `flock_enabled()`, admins only; PR [#639](https://github.com/the-kya-project/perch-perfect-plan/pull/639)): a 260px forest sidebar on the left (`src/components/flock/FlockSidebar.tsx`, mockup `Sidebar.dc.html`) replaces the left column, the bottom bar, the header's menu tile and the drawer: the wordmark and the bell with its unread count, a gold Add (today's Add something), Community guidelines, Feed, the three spaces with their lines, Journeys, your chapter (hidden with none), Library, Events, My birds (Home, Sits) and the account row (`/flock/you`). The drawer's badges (`flock_menu_counts()`); the lit item in `#d6ebc4` with forest text; hover, focus rings, pointer cursors. It rides on the CD2 column's claim, so full-screen tasks, phones, the Duo, iPads, the native apps and non-admins are unchanged; under 1280px the column comes back. The header keeps only its title next to it. e2e: the sidebar at 1440×900 (order, badges, lit item, Add, spaces vs Feed, narrowing to the column), the column at 1024×768, neither on phone and Duo.
- **CD2** The Community's left tab column in desktop windows (behind `flock_enabled()`, admins only; PR [#637](https://github.com/the-kya-project/perch-perfect-plan/pull/637)): FlockShell's `DesktopColumn` is gone and the authenticated layout draws `DuoRail`'s wide column on `/flock` (no Duo column) while the Flock shell claims it (`WideRailSlots`, `html.duo-wide`). 1024px and wider it's on the right exactly as before (an iPad held upright, a touch tablet); in a desktop window (`data-duo-rail="left"`, `--duo-left`) it's a 104px column on the left: the menu button at the top (today's drawer), then Feed, Journeys, the gold +, Library, My birds, with hover tint, focus rings and pointer cursors; the header drops its menu tile there. Until CD3 the column also shows at 1280px and wider. Full-screen tasks keep their own screen. The Duo column, phones and non-admins unchanged. e2e: desktop 1440/1024 assertions, plus phone and Duo.
- **CD1** Groundwork for the Community on desktop, nothing on screen changed: the desktop branch of the layout rule in `src/lib/duo.ts` (`resolveDesktopLayout`, `useDesktopLayout`, `DESKTOP_QUERY` / `DESKTOP_SIDEBAR_QUERY`: none under 1024px, `column` at 1024–1279px, `sidebar` at 1280px+, only for a mouse-first window, `(hover: hover) and (pointer: fine)`, touch laptops included (Brittany, Nov 30, 2026), never iOS/iPadOS WebKit (`-webkit-touch-callout`, so iPads with or without a trackpad keep today's layout) and never the native shell), the same rule as the CSS variants `desk:` and `desk-wide:` in `src/styles.css`; `isInstalledPwa()` in `src/lib/nativeApp.ts` (push uses it); `useAppSurface` answers `installed-web`, and its callers switch on the new `phoneWeb` so they behave as before. Tests: `npm run test:desktop-layout` (also run by `test:duo`), and 1440×900 and 1024×768 in `e2e/flock.shell.ts` asserting today's layout. Screenshots taken from Brittany's session (no visible change); merged on her word once touch laptops got the desktop rule: [#633](https://github.com/the-kya-project/perch-perfect-plan/pull/633).
- **1.24** Trial-first billing, switched off (`BILLING_ENABLED`) and Stripe test mode only: every Flock member is a Stripe subscription from signup, trialing with no card; a trial that ends with no card pauses and a card resumes it; access only from the Stripe status; trial settings as configuration; founding $15 with the same trial, capped at 50, no promo codes; rescue trials of the partner's length; promo codes stacking with the trial; 30- and 7-day reminders (in the app and by email); failed founding payments alert Brittany. Retired the free-season, founding-claim and rescue entitlement rows (the one undated founding row in production was deleted; the claim and its $15 price are kept). Stripe test-mode walkthrough: ten of ten. Open items are under "Before billing opens". Merged Nov 30, 2026: #628.
- **2.9** Delete the `_to_delete/` folder: checked read-only (Nov 30, 2026) that it still holds only `index.lock.stale`, 0 bytes; the delete command (`rm -r ~/perch-perfect-plan/_to_delete`) is under "Held for Brittany" in the review queue for her to run on the Mac, since runs never change the main folder. The `.gitignore` line stays: [#625](https://github.com/the-kya-project/perch-perfect-plan/pull/625).
- **CR14** Dutch for the redesign: Dutch in `src/locales/nl.jsonc` for the 77 lines CR1–CR10 added and the 5 CR1 changed ("Learn together" → "Flock talk", in the space, its line, its empty state and the guidelines), in the Flock's existing Dutch ("Flock", "Flock talk" and "Do good" stay as names; "afdeling", "traject", "bron"), stamped in `.i18n-meta.json` the way `npm run i18n:translate` stamps them, so the next translate run keeps them. The 11 old Dutch lines for English CR1–CR5 removed are gone. Listed English next to Dutch in `docs/translations/nl-2026-11-29-community-redesign.md`. Approved by Brittany (Nov 30, 2026), with "Flock talk" staying in English in Dutch, like "Do good"; merged on her word: [#621](https://github.com/the-kya-project/perch-perfect-plan/pull/621).
- **Share card customization** (asked for by Brittany; plan `docs/share-card-customization.md`, #612): change the picture (#616), adjust framing (#617), save as a video (#618), all merged and behind the Flock gate; edit the card's words, held for Brittany: #619. Provisional English, no Dutch yet.
- **CR10** Share a moment with the community (care side; behind `flock_enabled()`, admins only): the Add a milestone sheet on a bird's Moments page gets "Also share with the community" (off by default) above Save, only for a new moment, while the cached gate is on, for a Flock member or admin (`flock_my_access()`) who owns the bird and shows it in the Flock (`offersMomentShare`, `src/lib/flockMomentShare.ts`). The switch is Flock code, lazy-loaded (`src/components/flock/MomentShareSwitch.tsx`); the page imports only `FLOCK_ENABLED_QUERY` and reads it from the cache without fetching, so free accounts load and call nothing new. On, the vet nudge runs on the words first; after the moment saves, `shareMomentToFlock` (`src/lib/flockMomentShare.functions.ts`) reads the moment as the caller, checks they own the bird, copies its photo into their `flock-posts` folder with the metadata taken out (`stripJpegMetadata`), and creates the post as the caller through `flock_post_create` in Flock talk: the moment's title, "[Bird]'s [title]", the photo and the bird. A failure keeps the moment, says "Your moment is saved. We couldn't share it with the community." and records a `save_errors` row (`flock_moment_share`). No database change. Pinned by `npm run test:flock-shell` and `e2e/flock.shell.ts`. Held for Brittany's merge (shared care code): [#608](https://github.com/the-kya-project/perch-perfect-plan/pull/608).
- **Share cards: Save to Photos** (asked for by Brittany): the share sheet gets the PNG alone (no title), so iOS offers Save Image; the share card screen has Save to Photos (the share sheet on iOS, a download as "Save image" elsewhere) and Share, for Post and Story, through `src/lib/shareFile.ts` (any file type, ready for video). The Moments cards get the same share fix. Pinned by `e2e/flock.shell.ts`. Merged on Brittany's word: [#606](https://github.com/the-kya-project/perch-perfect-plan/pull/606).
- **Share cards: Share only in the iOS app until 1.3.0** (asked for by Brittany): today's iOS app has no photo permission text, so iOS leaves Save Image out of the share sheet; builds without the media plugin show one Share button and no Save hint. Pinned by `e2e/flock.shell.ts`: [#610](https://github.com/the-kya-project/perch-perfect-plan/pull/610).
- **Share cards: Save to Photos** (asked for by Brittany): the share sheet gets the PNG alone (no title), so iOS offers Save Image; the share card screen has Save to Photos (the share sheet on iOS, a download as "Save image" elsewhere) and Share, for Post and Story, through `src/lib/shareFile.ts` (any file type, ready for video). The Moments cards get the same share fix. Pinned by `e2e/flock.shell.ts`. Held for Brittany: [#606](https://github.com/the-kya-project/perch-perfect-plan/pull/606).
- **CR9** Library search and filters (behind `flock_enabled()`, admins only), from Final-06-Library and Final-07-Filters: the two chip rows are gone; a search field and a forest Filters button with a lime count of the filters on; the sort line ("Newest first", "Oldest first", "A to Z"); the Filters sheet (Type and Subject as multi-select chips, Sort as one choice, Clear all, "Show N resources" with a live count, applied only on Show; Escape, Close, a tap outside or a swipe down close it without applying); the filters on as removable chips with Clear all; a two-column grid of tiles (cover or the type's pale color, the small vet badge on the cover, TYPE · SUBJECT, the title up to two lines; series fold into one tile as before). The URL holds lists (`?type=guides,videos&subject=diet&sort=oldest`) and old single values still read. New `flock_library_search_many(p_q, p_types, p_topics, p_sort)` (SECURITY INVOKER; `flock_library_search` kept; `20261129073000_flock_library_search_many.sql`). Pinned by `supabase/checks/flock_library_search_many_checks.sql`, `npm run test:flock-shell`, `e2e/flock.shell.ts` and the free-user regression's direct reads: [#603](https://github.com/the-kya-project/perch-perfect-plan/pull/603).
- **CR8** Save a post to the bird's moments (behind `flock_enabled()`, admins only): with one of your own birds attached to a new post, "Save to [bird]'s moments too" (checked by default; not on edits, pod check-ins or challenge entries) also adds a custom moment to that bird: the post's title, or the body's first 60 characters; today's date; the first photo, copied by the server from `flock-posts` into the bird's `journal-photos` folder. `saveFlockPostToMoments` (`src/lib/flockPostMoments.functions.ts`) checks you wrote the post and inserts the moment as you, so the owner-only moments policy decides. Linked by the new nullable `moments.flock_post_id` (unique, not a foreign key; `20261129060000_moments_flock_post.sql`), so a post is saved once and its page says "Saved to [bird]'s moments". A failure leaves the post up, says "Your post is up. We couldn't save it to [bird]'s moments." and records a `save_errors` row (`flock_post_moment`). Pinned by `supabase/checks/moments_flock_post_checks.sql`, `npm run test:flock-shell` and `e2e/flock.shell.ts`. Held for Brittany's OK (a column on a care table): [#602](https://github.com/the-kya-project/perch-perfect-plan/pull/602).
- **CR7** New post screen (behind `flock_enabled()`, admins only): `PostCompose` redrawn from Final-04-Post and Final-05-PostFilled: a forest header with Cancel, the serif "New post" and a gold Post ("Send for review" for Do good), POST TO as a 2×2 grid of tiles in the mockup's order (Flock talk, Start here, Do good, your chapter; three with no chapter), each with its dot, name and line and a check when selected; one white writing card with your avatar and name, the serif title, the body, 84px photo thumbnails with ×, the attached bird's box with Remove, then Add photos and Attach a bird side by side; the lock note under it. Editing, Do good review, vet nudge, hourly limits, pod check-ins and challenge entries work as before. `K.chapterDot` added. Saving to moments is CR8. Pinned by `e2e/flock.shell.ts`: [#601](https://github.com/the-kya-project/perch-perfect-plan/pull/601).
- **CR6** Add something sheet (behind `flock_enabled()`, admins only): the center plus opens the sheet from Final-03-Add with three rows. "Weigh & check your flock" (gold) opens the care app's `/check` and remembers care as the mode, so the app stays in care. "Post to the community" opens `/flock/post/new`, with `?space=` when the Feed has a space chosen. "Post a journey update" lists your open journeys ("[Bird] · [skill]"): one goes straight to its `/flock/journeys/$journeyId/post`, several expand into one choice each, none reads "Start a journey" and opens `/flock/journeys/start`. Focus wraps inside the sheet; Escape, a backdrop tap, Close and a swipe down close it. Pinned by `e2e/flock.shell.ts`: [#600](https://github.com/the-kya-project/perch-perfect-plan/pull/600).
- **CR5** Feed: From the spaces (behind `flock_enabled()`, admins only): the Feed's space chips and "Share something with the Flock" prompt are gone (posting is the center plus; the chapter's Posts tab keeps its prompt). A space chosen from the side menu (or `?space=`) is the title ("Flock talk", "Do good", "Start here") with a "Feed ×" chip back to everything, and shows only its posts (Do good keeps its votes and results). The whole Feed reads: Journeys row, Try today, badges, challenges, votes, the weigh reminder, journey moment cards, then "From the spaces" with `PostCardCompact` cards ("[Space] · [time]", bold title, the body clamped to 3 lines, the first photo as a 92px square with "+N", Great job and Comment in moss, the ··· options sheet from CR13); tapping a card opens the post, which shows it in full. Pinned by `e2e/flock.shell.ts`: [#599](https://github.com/the-kya-project/perch-perfect-plan/pull/599).
- **CR4** Feed: Journeys row and Try today (behind `flock_enabled()`, admins only): the Feed opens with "Journeys" and See all, then story circles: "Your journey" with a gold plus (no open journey → `/flock/journeys/start`; otherwise the "Post an update for…" sheet), journeys you follow, then community journeys with a clip to fill the row (your skills first; never your own or a "Just me" one), a moss ring while a clip is unseen, each opening the story viewer. Then the amber Try today card (the idea's photo or category icon, the idea in bold, Tried it / See how everyone did) in place of Today's idea card, then the other cards as before. A chosen space hides both. The old "Journeys you follow" rings are gone. `journey_story_seen`, `journey_story_mark_seen`, `journey_story_row` (`20261129040000_flock_story_row.sql`), pinned by `supabase/checks/flock_story_row_checks.sql` and `e2e/flock.shell.ts`: [#598](https://github.com/the-kya-project/perch-perfect-plan/pull/598).
- **CR3** Menu badges and the header dot (behind `flock_enabled()`, admins only): the side menu's Start here, Flock talk, Do good, Journeys and "[chapter] chapter" rows show a lime count of what's new since you last opened them (hidden at zero, "9+" past nine; Events has none), and the header's menu tile has a lime dot ("Menu, new activity") while any is above zero. `flock_seen` + `flock_mark_seen(area)` (set by the Feed with a space, Journeys, the story viewer and Chapter) and `flock_menu_counts()` (others' live posts per space, updates on followed journeys, your chapter's posts and newly live upcoming events; visibility, moderation and blocks as the screens; your own never count; capped at 10; 7 days back for an area never opened), `20261129013000_flock_menu_counts.sql`. Pinned by `supabase/checks/flock_menu_counts_checks.sql`, `npm run test:flock-shell` and `e2e/flock.shell.ts`: [#597](https://github.com/the-kya-project/perch-perfect-plan/pull/597).
- **CR2** Side menu (behind `flock_enabled()`, admins only): the header's menu tile opens the forest drawer in the mockup's order (Final-02-Menu): Community guidelines, Feed, the Spaces box (Start here, Flock talk, Do good, each with its dot and line), the Journeys, "[chapter] chapter" and Events tiles, My birds (Home, Sits) and the account section (your avatar and name, "Your profile and posts", Notifications, Settings); no badges yet (CR3). A real dialog: focus moves in and wraps, Escape, a backdrop tap and a swipe left close it, focus returns to the menu tile. Events opens your chapter's Events tab, or `/flock/events` ("Events are coming soon") with no chapter. Member profiles list posts (`flock_member_posts`, `20261128230000_flock_member_posts.sql`, `supabase/checks/flock_member_posts_checks.sql`), so "Your profile and posts" shows yours, pending ones included. Pinned by `e2e/flock.shell.ts`: [#594](https://github.com/the-kya-project/perch-perfect-plan/pull/594).
- **CR1** Community bottom bar and header (behind `flock_enabled()`, admins only): the bar is Feed, Journeys, a raised gold Add something button (an empty sheet until CR6), Library, My birds, the same five in the Duo and wide-window column; Chapter is off the bar and chapter, event and member pages light no tab. Every `FlockHeader` has the menu tile (opening nothing until CR2), the Kya & Co. wordmark, the Updates bell with a lime dot while notifications are unread (`flock_notifications_unread()`), and the title below; the Spaces button and avatar are gone (the Feed's space chips stay until CR5). `K.gold` and `K.limeLight` added. "Learn together" is **Flock talk** (`flock.space.learn`; the slug stays `learn`) with its new line and empty state, and in the guidelines text (`src/flock/guidelines/content.ts`, from #584); the tests and CLAUDE.md match. With the Spaces button gone, the guidelines page has no in-app link until CR2's menu row (#584 had put it at the top of the Spaces sheet "until CR2's drawer"). Dutch for the new and changed lines waits for CR14. Pinned by `npm run test:flock-shell` and `e2e/flock.shell.ts`: [#589](https://github.com/the-kya-project/perch-perfect-plan/pull/589).
- **CR13** Post options: flag and block, replaced by the walk-through's flagging (mockups `docs/mockups/flock-guidelines-agreement/` 04–06; Brittany chose flag, Nov 28, 2026), behind `flock_enabled()`: one options sheet from every ··· on someone else's post, comment, journey update or member skill ("Flag this …", "Block [name]"; your own keep Edit and Delete), the flag sheet (Harmful or unkind · Goes against Kya care standards · Spam or selling · Something else, an optional note, "Send to the Kya team") and "Thanks for looking out". Replaces PostMenus' report actions, ReportSheet and "Block and report". New reasons `harmful` and `care_standards` added alongside the old ones (`20261128220000_flock_flag_reasons.sql`, `supabase/checks/flock_flag_reasons_checks.sql`). Merged on Brittany's OK (Nov 28, 2026): #591.
- **CR11, CR12** Community guidelines page and agreement screen, replaced by the guidelines walk-through (behind `flock_enabled()`): the three-screen walk-through at `/flock/agree` (approved mockups `docs/mockups/flock-guidelines-agreement/` 01–03, plus a close button on screen 1) before anything else in the Flock, for everyone until they agree to the current version; the full guidelines page at `/flock/guidelines` with Brittany's final text, linked from the top of the Spaces sheet until CR2's drawer. One agreement only: `flock_guideline_agreements` at `current_guidelines_version()` = 1; the join step's checkbox is retired and `flock_join()` needs the join record (chapter, 18+) plus the walk-through agreement. Posts, comments, community-journey updates and sharing a journey need the agreement (BEFORE INSERT trigger). `20261128180000_flock_guideline_agreements.sql`, `20261128210000_flock_join_uses_walkthrough.sql`, `supabase/checks/flock_guideline_agreements_checks.sql`, `npm run test:flock-shell`, `e2e/flock.shell.ts`. Merged on Brittany's OK (Nov 28, 2026): #584.
- **D2.2** Weather cards, behind their own switch (`care_features.weather_cards`, off; `select public.admin_set_care_feature('weather_cards', 'admins');`): an optional "Home ZIP or postcode" on Account (US ZIP, or a Dutch postcode kept as its 4 digits; `home_postcodes`, own row only, deleted with the account), turned into the middle of its area from files in the app so WeatherKit never sees the ZIP; the server fetches each area's daily forecast from Apple WeatherKit at most once a day and shares it (`weather_forecasts`, service role only). Home shows "Hot day ahead" when today's high is 90°F / 32°C or more and "Cold night ahead" when tonight's low is 32°F / 0°C or less, in the seasonal card's spot, with the same "Got it" for the day; with no ZIP, no forecast or any failure, the seasonal card as before; with the switch on and no ZIP, the "Add your home ZIP or postcode" prompt, with its own "Got it" that hides it for good (`weather_prompt_dismissals`). English only. The ZIP and postcode files are built (US: Census ZCTA Gazetteer; Netherlands: GeoNames, CC BY 4.0; `npm run weather:postcodes`). The privacy line goes out with 1.5. `20261128190000_weather_cards.sql`, `supabase/checks/weather_cards_checks.sql`, `npm run test:weather-cards`. Merged on Brittany's OK (Nov 28, 2026): [#581](https://github.com/the-kya-project/perch-perfect-plan/pull/581). **Built, not launched:** Brittany looked at it as admin on Nov 28, 2026, then had the switch turned back to `off`. It stays off, admins included, until she decides to launch it, and never past admins before 1.5 is live with the weather privacy line.
- **1.13b** Care badges free users can earn, behind their own switch (`care_features.care_badges`, off; `select public.admin_set_care_feature('care_badges', 'admins');`): Steady scale (a weigh-in on 4, 12 or 52 weeks in a row), Daily check-in (7 or 30 days in a row), Plan ready and Sitter ready, each per bird and counting past care. The bird page gets a "Badges" row, a one-time "Here's what you've already earned" and a "Badge earned" card for each new one; `/birds/<bird>/badges` shows earned and unearned with how to earn each. Rewards the habit only; no Flock code or navigation for free users. `20261128160000_care_badges.sql`, `supabase/checks/care_badges_checks.sql`, `npm run test:care-badges`, `npm run test:care-badges:screens`. Held for Brittany's approval (screenshots, wording, vet packet): [#572](https://github.com/the-kya-project/perch-perfect-plan/pull/572)
- **1.20f** Co-carers read comments on their bird's journeys (Brittany's answer to #562's question, Nov 26, 2026): a bird's household (owner or co-carer) reads the comments, replies and comment photos on that bird's journeys without a Flock membership, with the same moderation, block and "Just me" rules; they can't comment, reply, react, report or block, and the comment screen shows no box, reaction button, Reply or menu for them. `20261126180000_journeys_cocarer_read_comments.sql` (`private.flock_household_reads`; `flock_comments_for`, `flock_comment_counts` and `flock_media_refs` rewritten from their live definitions), `supabase/checks/journeys_cocarer_comments_checks.sql`, `e2e/flock.shell.ts`. [#569](https://github.com/the-kya-project/perch-perfect-plan/pull/569)
- **1.16** Rescue partner codes, behind `flock_enabled()`: one reusable code per partner rescue with an optional use limit (`rescue_partners`), the adopter's form (bird's name, species, adoption date; `rescue_redemptions`), "being confirmed", then a welcome once an admin approves. An approval gives six months in the Flock, free (source `rescue`, plan `comp`, never billed), from the free season's end or at once if it has ended, queued with gifts. One per account (a declined one can try again), never with a founding spot, no payment, no seat counting. "Have a rescue code?" on the Join screen and the redeem page; `/flock/rescue`; admins add, edit and pause partners on `/admin/rescues` and approve or decline there or in `/admin/review` → Rescues. `20261126130000_flock_rescue_codes.sql`, `supabase/checks/flock_rescue_codes_checks.sql`, `npm run test:flock-shell`, `e2e/flock.shell.ts`. Merged on Brittany's OK (Nov 26, 2026): #565.
- **1.15a** Kya's Crew on the Membership card step, switched off with billing (`BILLING_ENABLED`) and Stripe test mode only, from the approved mockups (`CrewCardStep.dc.html`, `CrewCardStepYearlySelected.dc.html`): "Pick your membership", the Flock's Yearly and Monthly tiles, then a Kya's Crew box (its benefits, "Crew memberships help support free Flock access for rescue adopters", Crew yearly with "Save $96" worked out from the prices, Crew monthly). Picking Crew turns the giving panel to "Kya's Crew gives back more" and 25%, adds the rescue-adopter line under "What your membership keeps", and makes the button "Join Kya's Crew · $0 today". The save-the-card sentence has its own Crew lines ("Kya's Crew, {{price}} a year/month…"). Crew shows only when both Crew prices are set; otherwise the card step is exactly as before. Membership and "You're all set" name Crew and say 25%. English only. Pinned by `npm run test:billing`. Held for Brittany (payments): #563.
- **1.20e** Journeys redesign, tests and docs (the last part; 1.20 is done): a new `supabase/checks/journeys_redesign_checks.sql` checks the spec's three promises end to end: a free account starts all 14 skills, privately and with no milestone rows, and sees no community content through any read the app uses (feeds, journey pages, updates, big moments, Today's cards and rings, How others did it, finisher tips, Skills from the Flock, clips, comments) and can't follow, react, comment or start a member skill, with each read first shown working for a member; Diet conversion pauses the same with and without milestone rows (a new journey and a pre-redesign one fed the same weigh-ins give the same weight check after each, the same pause, the same refusal to finish as learned and the same vet-confirmed resume); a "Just me" journey reaches nobody outside its household (a member, a free account, an admin, a stranger) while the household sees and posts on it. `e2e/journey-fixture.json` now holds the 1.20a draft text (old milestones kept only as `history_milestones`), the e2e mock gives new journeys no milestones and drops the milestone functions, and `npm run test:flock-shell` checks the fixture matches the migration. Flock analytics: `flock_journey_started` carries `from_member_skill` (no milestone counts), new `flock_journey_update_posted` (`big_moment`, `is_question`), `flock_journey_finished` fires on both endings with `how`, and `flock_journey_milestone_reached` is retired (`docs/flock/analytics.md`). Stale milestone comments in the journey checks updated; CLAUDE.md's Journeys section rewritten for the new design: #562.
- **1.20d** Journeys redesign, Diet conversion rework (behind `journeys_enabled()` and the Flock gate): the starting weight is its own state, `private.diet_starting_weight` (the average of the weigh-ins in the first week after the start, at the bird's usual weigh-in time; set once that week is over and had a weigh-in, or once a vet-confirmed resume re-based it), so nothing depends on milestone 1. `journey_weight_check` reads it and returns `start_set` / `start_set_at`, with the weight rules unchanged line for line; `journey_weigh_reminders` counts from the same week; the "I'll call" vet reminder shows once the starting weight is set (it was "from milestone 2", which new journeys never reach). Every `journey_settings` number unchanged; the lory/lorikeet block kept; the finish stays "[Bird] is on the new diet" with no known skill. The eclectus alert is built above the vet card behind a new health switch, `diet_eclectus_alert` (off), draft until a vet approves it; unknown species get none. The one safeguard line that said "every step" now says "the whole journey", and the out-of-date "For Flock members, this uses the bird's own baseline alerts." is removed (draft). Brittany's decisions (Nov 25, 2026): a first week with no weigh-ins leaves the starting weight unset, as before; the eclectus alert stays off until a vet approves it. `20261125030000_diet_starting_weight.sql`; pinned by `supabase/checks/diet_weight_rules_checks.sql`, `health_rules_checks.sql`, `npm run test:health-rules`, `npm run test:flock-shell` and `e2e/flock.shell.ts`. Approved by Brittany (Nov 25, 2026): #560.
- **1.20c** Journeys redesign, member skills (behind `journeys_enabled()` and the Flock gate): "Your own skill" is a name (up to 60) and an optional description (up to 500) with no steps (`CUSTOM_MIN`, `CUSTOM_MAX`, `MILESTONE_MAX` and the step rules gone), and suggests "Start [skill] instead" when the name is one of the 14. "Skills from the Flock" (members, from Pick a skill) searches other members' custom community journeys that have an update, with no review; each is labeled "Member-supplied journey" wherever it appears ("A member shared this skill. It hasn't been reviewed by The Kya Project."). "Start this skill" copies the name and description for your bird and records the source (`journeys.source_journey_id`); starting it again opens the open copy; "Started from [bird]'s journey" links back while the source is visible. Member skills are reported through `flock_report` (subject type `journey`), hidden at the threshold, and reviewed in `/admin/review`; blocks, lapsed memberships and "Just me" leave them out through `journey_viewable` (`20261125010000_journeys_member_skills.sql`). Pinned by `supabase/checks/journeys_member_skills_checks.sql`, `npm run test:flock-shell` and `e2e/flock.shell.ts`. Copy for Brittany's read in the review queue: #559.
- **1.20b** Journeys redesign, screens (behind `journeys_enabled()` and the Flock gate): the Journeys tab ("Your journeys", active and paused first, then finished; "Start something new"; "From the Flock" for members), Pick a skill (all 14 in one list: Handling and health, Foundations, Food, Tricks; "[Bird] already knows this" still startable), the skill page and setup (description, video when there is one, safety notes, "How others did it" with finisher tips and community journeys, or the "Part of the Flock" sheet for free accounts; then only how often and who sees it), the journey page (Day N, the skill folded under the header, "[Bird] learned it!", no steps), Post an update ("This was a big moment", "Ask the Flock", the vet nudge on every caption, no milestone question), and the finish ("[Bird] learned [skill]!", or "[Bird] is on the new diet"). Today's journey cards are big moments and "learned it" finishes, and the rings show the latest clip and Day N; share cards are made from a big moment. Journey challenges show no milestone progress (`flock_challenge_rows`); finishing was already "learned it" by the end day. New reads in `20261124230000_journeys_screens.sql` (`journey_moment_cards`, `journey_following_latest`, `journey_big_moments`, `journey_skill_journeys`, `journey_vet_sign_tiers`), pinned by `supabase/checks/journeys_screens_checks.sql`, `npm run test:flock-shell` and `e2e/flock.shell.ts`. "Your own skill" keeps its old screen until 1.20c; Diet conversion's own screens wait for 1.20d: #554.
- **1.11** Buddy pods: starting a template journey offers "Pair me with buddies working on this too"; the journey waits ("We're finding your buddies", Leave the waitlist) and is placed at once into an open pod on the same journey with room, own chapter first, or a new pod forms once 3 compatible members wait (from the chapter when 3 there are). Members who've blocked each other are never placed together; up to 2 pods at once, counting open pods and waitlist places. The pod page shows names, photos, shown birds and where each member is on the journey, as a pill (Working on it, Learned it, Happy where we are; never from a "Just me" journey outside the household, which shows "Journey kept private"), the weekly in-app "How did … go?" check-in, the pod's own feed (Flock posts in the `pod` space, so reactions, comments, reports, blocks and photos work as for posts, never on Today) and a quiet Leave pod. "You finished!" when your journey ends either way (learned it or happy where we are). The pod closes once every member has finished or left, with no buddy group, and stays readable to the members who were in it, like any ended pod (Brittany, Nov 24, 2026: no "Keep going together?" and no buddy groups, since too many groups would pile up). The hourly `flock-pods-hourly` job closes finished pods, dissolves pods with fewer than 2 active members over 3 weeks (activity includes finishing the journey; unfinished members are offered a new pod, with a link to read the old one) and places waiters. Admins: `/admin/pods` (from "Manage pods" on Flock settings → Buddy pods): the waitlist, every pod, Move and Dissolve (`20261124070000_flock_buddy_pods.sql`, then `20261124235900_flock_pods_no_groups.sql` for Brittany's Nov 24 decisions and the 1.20a journeys redesign; `src/lib/flockPods.ts`). Pinned by `supabase/checks/flock_pods_checks.sql`, `npm run test:flock-shell` and `e2e/flock.shell.ts`. Merged in #548; the follow-up (no buddy groups, stage pills, "finished" includes happy where we are) is held for Brittany's copy read and merge.
- **1.20a** Journeys redesign, data and migration (`20261124190000_journeys_skills_data.sql`): the 14 templates' text rewritten as drafts through `admin_update_journey_template` (description in `purpose`, the spec's safety notes, tips cleared, diet conversion's five protective lines moved into its safety notes, nail trims' notes unchanged); `journey_templates.video_ref` (none yet); every skill startable by everyone; new journeys get no milestone rows and a custom journey needs only a name, with an optional `custom_description`; `journeys.source_journey_id` for 1.20c; `journey_finish(journey, 'learned' | 'happy_where_we_are')` (diet conversion adds no known skill), and `journey_reach_milestone` no longer finishes anything; `journey_updates.is_big_moment` through `journey_post_update`'s `p_big_moment`. The 2 existing journeys keep everything and carry on. Pinned by `supabase/checks/journeys_skills_data_checks.sql` and the updated journey checks. Brittany approved the migration and asked for it to merge (Nov 24, 2026): #552.
- **1.17** Promotion codes: the subscription Checkout offers Stripe's code field for the regular Flock plans and Kya's Crew, never the founding price (`promotionCodesAllowed`), and the billing webhook takes off any discount that reaches a founding subscription another way (`discountsToRemove`). A code stacks with a trial (the trial first, then the code on the paid invoices). Worked examples and the Apple offer codes for the iPhone paywall are in `docs/flock/payments-plan.md` section d. Brittany approved it (Nov 24, 2026): the worked examples match what she meant, and the webhook may remove discounts from founding memberships. Switched off with `BILLING_ENABLED`, test mode only, nothing in the Stripe Dashboard touched; pinned by `npm run test:billing`. The test checkout that shows how Stripe counts a code's months is under "Before billing opens": #543.
- **1.14a** Card step and checkout design, switched off with billing (`BILLING_ENABLED` off, web only, never in the iPhone or Android app): the screens from the nine approved mockups in [`docs/flock/mockups/billing/`](flock/mockups/billing/), namely the card step during and after the free season (member and founder), branded Stripe Checkout with the "You won't be charged until" line, the confirming screen, "You're all set" for members and founders, Membership with plan, first charge date and the card's last four, and the past-due alert that opens the Customer Portal; English and Dutch. Giving is only ever shown as "20%". Brittany approved the screens and the Dutch (Nov 24, 2026); what's left before billing opens is under "Before billing opens": #533.
- **1.10** Challenges: admins write a Journey or Standalone challenge (title, description, a journey template or a list of prompts, start and end days, the whole Flock or one chapter) at `/admin/challenges`; one at a time per audience, and no food or diet templates. An open one is a card on Today and Journeys; members join with a bird and choose whether their entries may be featured. Entries (a few sentences and up to four photos) are Flock posts in their challenge's own feed, under the post rules for visibility, blocks, reactions, comments and reports. Finishing (every prompt, or the journey finished by the end day) shows "You finished!" and awards Challenge champ. After the end day the feed stays readable; admins pin an entry and write a wrap-up featuring entries only with permission. No winners, prizes or rankings (`20261124033000_flock_challenges.sql`, `src/lib/flockChallenges.ts`). Brittany's decisions (Nov 24, 2026): the unmocked screens and the copy approved as built; no clips for now (1.10a, under "Later"); an entry needs a few words even with a photo; journey challenges stay (noted in 1.20b): #547.
- **D1.2** The weight baseline on the weight page, behind the `weight_baseline` health switch (off; set it to `admins` for Brittany's account): the usual range for the latest weigh-in's kind or "still learning", a one-time "We've learned [Bird]'s usual weight" card, and one alert card at most (sudden drop confirmed, weight has shifted, hard loss, weigh again, keep an eye on this, worth watching), all observational, with no "call your vet". Brittany's Nov 23 decisions are in `WEIGHT_BASELINE_RULES` (draft): personal levels from each bird's wobble with their limits, 10-day re-weighs, the 14-day "keep an eye" window, the sudden drop (10%, 7% under 100 g, at least 2 g, confirmed within 3 days). The owner's optional ideal weight range (`bird_ideal_weights`, its own field on the weight page, never shown to sitters) only quiets the two lower alerts and their "weigh again". The hourly job `weight-baseline-shadow-hourly` logs what the baseline would have said about every weigh-in, for every bird, with and without the ideal range, to `weight_baseline_shadow` (service role only), after the fact so it never blocks a weigh-in (`20261124110000_weight_baseline_shadow.sql`, `src/lib/weightBaselineShadow.ts`). Pinned by `npm run test:weight-baseline`, `npm run test:health-rules` and `supabase/checks/weight_baseline_shadow_checks.sql`. Held for Brittany (health wording, the vet packet, a production migration and cron job): #549.
- **1.15** Kya's Crew, switched off with billing and test mode only: plans `crew_monthly` / `crew_annual` (the `entitlements` plan check widened), prices from Stripe (`STRIPE_PRICE_CREW_MONTHLY` / `_YEARLY`), counted by `is_flock_member()`, 25% giving recorded on the row (`entitlements.giving_rate`, 20% for other paid rows), and no trial (`20261123203000_kyas_crew.sql`, `supabase/checks/crew_checks.sql`, `npm run test:billing`). No card step offers Crew yet (1.15a). Brittany's decisions (Nov 23, 2026): Crew pays nothing until the free season ends, like every member; sponsored seats aren't tracked at all, because that's marketing language, and rescue adopters always get in free. Held for Brittany (payments, the plan check): #535.
- **1.13a** Flock badges: First steps, Journey finisher (1, 3 and 10), Trick star, Good neighbor, Voice of the Flock and Challenge champ (shown, not yet awarded: 1.10 adds its rule to `private.flock_badge_levels`). `flock_my_badges` works out and records what a member has earned when they open the Flock; the first time, their history is recorded together and Today shows one "Here's what you've already earned" (two or more), then a "Badge earned" card for each new badge or level. The Badges screen (`/flock/you/badges`, from Flock settings) shows earned ones in color and the rest in gray with how to earn each. Profiles show them as pills beside Founder and Chapter lead through `flock_member_badges`, which counts only community journeys and leaves everything out when hidden ("Show my badges on my profile." on Edit profile) or blocked either way. No points or rankings. Brittany's final art since #566 (`public/badges/`, `src/lib/badgeArt.ts`, which also holds 1.13b's care art) (`20261124013000_flock_badges.sql`, `src/lib/flockBadges.ts`). Pinned by `supabase/checks/flock_badges_checks.sql`, `npm run test:flock-shell` and `e2e/flock.shell.ts`: #546.
- **1.7** "Make a share card" on a big moment (built on a reached milestone's celebration; 1.20 moves it to the "This was a big moment" update), a finished journey (its page) and Day one vs. now opens `/flock/journeys/<id>/card`: a post (1080×1350) or story (1080×1920) PNG in the Flock's forest and lime with the bird's photo (two clip stills for Day one vs. now), the bird's name (on, can be turned off), the journey, the milestone or "Finished!", the date, the member's name only if added, and "Kya & Co. · thekyaproject.com". Share opens the share sheet, or downloads on the web. Photos are redrawn into a fresh PNG, so no metadata. Only the bird's household can make one (`canMakeJourneyCard`, and `getJourneyCardPhotos` checks `is_mine`). Reuses the Moments card's canvas and share code (`src/lib/journeyCard.ts`, `src/lib/momentCard.ts`). Pinned by `npm run test:flock-shell` and `e2e/flock.shell.ts`: #544.
- **1.4** The daily `flock-purge` hook first runs `flock_moderation_purge` (`20261123193000_flock_removed_purge.sql`, service role only): posts and comments a reviewer removed 180+ days ago move, with the comments under them, into 1.3's `flock_deleted_items` already due, so the same run deletes them and their photos; reports closed 180+ days ago are deleted. Removed journey updates stay as they are and are not deleted after 180 days (Brittany, Nov 23, 2026). Pinned in `supabase/checks/flock_moderation_checks.sql` and `npm run test:flock-purge`. Approved and merged by Brittany (Nov 23, 2026): #534.
- **2.4** Every update reload (the version check's and the service worker's alike) first expires Vercel's Skew Protection pin (`__vdpl`) with a POST to the new `/api/public/unpin`, waiting at most 3 seconds, then reloads, so the reloaded page gets the new build's files; Skew Protection stays on and no Vercel setting changed (option B). Pinned by `npm run test:release-check`: #531 (held for Brittany's merge; 2.5's Simulator check covers it hands-on).
- **1.14** Billing foundation, switched off (`BILLING_ENABLED` must be exactly `true`) and Stripe test mode only, enforced in code: `billing_customers`, `billing_events`, `entitlements.product_id` / `will_renew` / `cancel_at_period_end`, `founding_claims.released_at` / `forfeited_at`, and the service-role functions the webhook writes through (`20261123180000_billing_foundation.sql`, `supabase/checks/billing_checks.sql`); the webhook `/api/public/stripe/billing` (`STRIPE_BILLING_WEBHOOK_SECRET`, re-reads each subscription, idempotent on the event id); the card step on Membership (`/flock/you/membership`, $0 until the free season's end, founders get $15, never in the native app); `npm run test:billing`. Held for Brittany (payments): #525. Approved and merged by Brittany (Nov 23, 2026), PR #525.
- **1.8** Do good voting and the founding vote: an open vote is a card on Today and at the top of Do good (founders-only ones only for founders, with a Founders pill). Members vote once, and it's final (enforced in the database), seeing only how many have voted. The vote shares the donation: every choice gets a guaranteed 10%, the rest is split by share of the votes, always totalling 100%, evenly if no one votes, and results always show. Founders-only votes (Q&As, chapters) have no donation and show plain percentages and the top choice. Admins write drafts (question, description, 2–8 choices with a logo or photo, audience, close date), open, close early, extend, announce and see counts at any time at `/admin/votes`; nobody can see how a member voted. Matches Brittany's approved mockups in `docs/flock/mockups/voting/`. Behind the Flock gate; nothing seeded (the first votes are Brittany's content): #529.
- **1.3** Deleting a post or comment moves it, with the comments under it, into `flock_deleted_items`, so it's hidden from everyone at once, the author included. The daily job `flock-deleted-purge-daily` (`/api/public/hooks/flock-purge`) deletes it and its photos for good 180 days later. Deleting an account removes its held items at once. Pinned in `supabase/checks/flock_posts_checks.sql` and `npm run test:flock-purge`. Approved and merged by Brittany (Nov 23, 2026): #522.
- **D2.1** Home shows the day's card from the seasonal calendar (D3) under the Today list: the reader's own date, read after the page loads; their language; US or Dutch holidays from the account's home time zone. Behind its own switch, `today_cards` in `public.care_features` (off / admins / everyone). Redesigned Nov 23 with illustrations, tints, labels, an end date and a per-account "Got it" (`public.today_card_dismissals`). Pinned by `npm run test:today-card`, `supabase/checks/care_features_checks.sql` and `supabase/checks/today_card_dismissals_checks.sql`. Approved and merged by Brittany: #523. Switched on for everyone on Nov 23, 2026: for admins at 12:08 PM Eastern, where Brittany checked the card on her own account, then for everyone at 12:09 PM Eastern. Brittany decided to skip the before-and-after Home screenshots this item called for before going to everyone.
- **2.3** Every open production page (not a frame) asks `/api/public/version` which build is live, on launch, hourly and on each return to the foreground (including the native app's `resume`), through a hidden frame so Skew Protection's pin can't hide a release; a newer build reloads quietly at a safe moment or waits behind "A new version is ready", once per build: #520 (approved and merged by Brittany, Nov 23, 2026).
- **D1.1** `computeWeightBaseline` (`src/lib/weightBaseline.ts`): each bird's normal by meal state (the median of the last 90 days' weigh-ins of that kind, leaving out the last week; range 10th–90th percentile), "still learning" until 7 weigh-ins over 14 days, the three tiers and the free hard weight-loss alert (which also works while still learning), never on one weigh-in (a re-weigh must agree) and never under 2 g. Every number is in `WEIGHT_BASELINE_RULES`, draft. The replay (`npm run weight-baseline:replay -- <export>`, export query `docs/reports/weight-history-export.sql`) counts how often each tier would have fired per bird. Pinned by `npm run test:weight-baseline`. Nothing in the app calls it yet (D1.2). Held for Brittany (health content, and the replay of real history, which she runs): #521.
- **1.6** Chapter collections: the Resources tab lists Avian vets, Rescues, and Shops and services as directory cards (tappable phone and website, the "community picks, not endorsements" line, an invitation in empty groups); members suggest a place, which shows to nobody but the chapter's lead and admins until approved in `/admin/review` → Places; leads (own chapter) and admins (any chapter) add, edit, reorder and remove listings at `/flock/places`, with when each was last updated. Behind the Flock gate; nothing seeded (the starter listings are Brittany's content): #528.
- **2.2** `/api/public/version` returns `{ "build": "<commit>" }` with `no-store`; `src/lib/releaseCheck.ts` holds the pure rules (which pages check, when, what counts as a newer build, update now or later behind the banner, one reload per build), pinned by `npm run test:release-check`. Nothing calls them yet (2.3): #519.
- **D3** `src/lib/seasonalCalendar.ts`: 22 dated cards covering every day of the year (7 seasons, 15 holidays and moments, including heat, cold, fireworks, candles, holiday foods and travel; some US-only or Netherlands-only), each with a rule for its days and an English and Dutch title and body in `src/locales/seasonal.*.jsonc`; `npm run test:seasonal-calendar` checks every rule resolves in every year through 2075, every day has a card, and every card exists in both languages. Approved and merged by Brittany: #516.
- **1.2** `src/lib/healthRules.ts` lists every health threshold and phrase list, each "draft, pending vet review" with its source, plus the language keys for each area's wording; `npm run test:health-rules` checks the code against it and `supabase/checks/health_rules_checks.sql` checks the database; every health feature has its own switch in `public.health_features` (the live ones start at everyone and aren't wired to it yet); the vet packet (opening-scope B7) points at the file: #515.
- **2.1** The startup guard is the first script in every app page's `<head>` (added by the server entry, right after the charset) and keeps a list of the page's code files for the error screen. The missing-file reset runs 30 times on WebKit in CI: #514 (approved and merged by Brittany).
- **2.4a** `docs/skew-protection.md`: what Vercel's Skew Protection does, the four options and what each means for current users and for 2.4 and 2.5: #509.
- **0.5** The review queue is reached from Flock settings (reviewers only, with the waiting count), and every item shows its author, space and date: #508.
- **0.4** Sign-ups that start on the /get or /get-app desktop page are credited to the link that brought them: #505.
- **0.3** The translation check passes and runs in the iPhone hydration job; the 85 Library phrases are in the English catalog, the 2 stale keys are gone, and the Dutch gaps on the clip recorder, gift, gift thank-you and redeem pages are filled: #500 (Brittany approved the Dutch, Nov 22, 2026). The Flock's missing Dutch keys still wait for her decision on a Dutch Flock.
- **P1** The stored free-season end is cleared, and opening day can't be set without it (`admin_set_flock_dates`): #497.
- **P2** The founding, gift and redeem pages read opening day and the free season's end (`getFlockPublicDates`): #497.
- **P3** The founding page's "all 50 claimed" box follows opening day: #497.
- **P4** Gift emails can be scheduled any day from today through 90 days ahead: #496.
- **0.1** #377 (diet type labels): already done on main by #378, Oct 21. #377 itself duplicates it and breaks the build. Close it (Brittany).
- **0.2** #490's migration given its own version (`20261121150000`) and merged (Nov 21).
- **1.1** #493: the contact line ("Questions or a problem? Email the Kya team at brittany@thekyaproject.com.") in Flock settings and at the bottom of the community guidelines.
- **1.18** #493: built and merged dark; switched on at opening (see 1.18 above).
- The dead `kya://` URL scheme was removed from `ios/App/App/Info.plist` (#331).
- The weight-range item ("Each bird's normal weight range…") became D1.1–D1.3 above.
