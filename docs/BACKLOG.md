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

**Community navigation redesign (CR1–CR14).**

Spec: [`docs/specs/community-navigation-redesign.md`](specs/community-navigation-redesign.md). Approved mockups: [`docs/specs/mockups/community-redesign-mockups.html`](specs/mockups/community-redesign-mockups.html) (screens Final-01 to Final-11). Build in this order. Match the mockups visually but build with the existing components and `K` tokens, never the mockup HTML; names, counts and bracketed titles in them are samples. Each PR shows its screen next to the mockup. Everything is behind `flock_enabled()` (admins only) except CR10, which adds one switch to the care side's moment sheet under the shared-code rule. Every item lists its new copy in the review queue; CR11 and CR12 were replaced by the guidelines walk-through (#584, Done), and so is CR13 (#591, Done): Brittany chose flagging, built from the walk-through's mockups 04–06.

### CR10 Share a moment with the community (care side)
- **Mockup:** Final-09-Moment (the switch only; the sheet itself stays as it is)
- **Done means:** the existing add-milestone sheet shows "Also share with the community" (off by default) only to an owner who can use the Flock, for a bird shown in the Flock, while the gate is on, and posts the moment to Flock talk; free accounts see and fetch nothing new (before/after screenshots as the free staging account; the free-user regression passing). Spec §8.
- **Size:** M
- **Depends on:** CR7
- **Overnight alone:** yes
- **Needs Brittany:** merge (it touches shared care code).

### CR14 Dutch for the redesign
- **Done means:** every string added by CR1–CR10 has Dutch in `src/locales/nl.jsonc`, in the same voice as the Join screen's Dutch (#575). Placeholder guidelines copy waits for the final English.
- **Size:** S
- **Depends on:** CR1–CR10
- **Overnight alone:** yes
- **Needs Brittany:** a native speaker's read; merge on her OK.

---

## Needs Brittany before work starts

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

Billing merged switched off (`BILLING_ENABLED` off, Stripe test mode only). Before it's turned on for anyone:

- [ ] Build the founder release job.
- [ ] Save the test-mode Customer Portal setup in Stripe.
- [ ] Run two test checkouts: one normal, one in the free season's last 49 hours.
- [ ] Have a native speaker read the Dutch.
- [ ] Run two test checkouts during a test free season, one with a "20% off for 3 months" promotion code and one with a "once" code, to see whether Stripe counts the months from when the card is added or from the first charge (1.17, #543).
- [ ] In-app payments on iPhone (1.21a–b below) are built, tested in sandbox and switched on in the same release as web billing. Apple's rule 3.1.3(b) lets the app honor web memberships only while the same plans are also sold in the app.

### 1.21 In-app payments (iPhone, then Android)

Added in [#615](https://github.com/the-kya-project/perch-perfect-plan/pull/615).

From `docs/flock/payments-plan.md` (section b, the iOS part of section d, build step 7 in section f, and decisions h9, h10 and h14). Three parts, in order, and **every part needs Brittany**.

**Rules checked Nov 29, 2026** (the plan asks for this before relying on them):

- **Apple's App Review Guidelines** (last updated Oct 16, 2026) still match the plan:
  - 3.1.1: memberships sold in the app use in-app purchase.
  - 3.1.3(b): a membership bought on the web may be used in the app only while the same plans are also sold in the app. So no in-app purchase is needed during the free season, when nothing is sold anywhere, and it has to be live before anyone is charged on the web.
  - 1.2: filtering, reporting, blocking and published contact information. All are built.
  - The Oct 16 update changed only the external-purchase-link entitlement wording in 3.1.1(a), which this plan doesn't use.
- **Apple's US link-out rule:**
  - What still holds: US-storefront apps may show buttons and links to buy on the web without Apple's entitlement, and Apple charges no commission on those purchases for now.
  - Still being decided in court: the Ninth Circuit upheld the contempt finding but sent back the question of what commission Apple may charge. The Supreme Court agreed on June 30, 2026 to hear Apple's appeal (No. 25-1311), and no decision has been made.
  - So treat the link-out as allowed today but unsettled. The paywall's "add your card on the web instead" line is US-only, and the spec decides whether to include it at all.
  - Outside the US, including the Netherlands, there's no link and no mention of web prices.
- **Not confirmed from Apple's guideline text:** the paywall checklist in 3.1.2 (price, billing period, auto-renewal, how to cancel, terms and privacy links, Restore purchases). Those requirements come from Apple's subscription rules and App Store Connect metadata. Keep the full list. Part 1 re-reads Apple's subscription page and the Schedule 2 terms before the mockups are final.
- **5.1.1(v):** account deletion must be offered in the app (it is). Part 2 adds the line telling iPhone subscribers to cancel in Apple's settings.

#### 1.21a iPhone paywall: spec and mockups
- **Done means:** a spec in `docs/flock/specs/iphone-paywall.md` and mockups in `docs/flock/mockups/billing/` that Brittany approves. They match the approved web billing screens (`CardStepAfterSeason`, `CardStepSeasonMember`, `CrewCardStep`, `CrewCardStepYearlySelected`, `BillingWelcome`, `BillingMembership`, `BillingPastDue`) and `K` tokens. Screens:
  - **Pick your membership:** Flock yearly and monthly tiles, then the Kya's Crew box (yearly and monthly), as on the web.
  - **On each tile, what Apple requires:** the price as the App Store shows it (from StoreKit, never hard-coded; $29.99 / $299.99 and Crew's equivalents if Apple doesn't offer whole dollars, decision h20) and the billing period.
  - **Before the buy button:** that it renews automatically until cancelled, the first charge date (the purchase day; the 14-day trial only once 6f exists, and never for Crew), and how to cancel (Settings → Apple ID → Subscriptions, with a "Manage subscription" link to Apple's page).
  - **Footer:** links to Terms of Use (EULA) and the Privacy Policy, and **Restore purchases**.
  - **States:**
    - Founders: no price, "Founding members: check your email". The founding price is web only, decision h7.
    - Gift holders and rescue adopters while their free months last: no paywall, "Your membership is covered until {date}".
    - During the free season: no paywall, decision h10.
    - Also: subscribed through Apple; subscribed on the web (manage it on the web); past due (Apple's billing retry); restore found nothing; purchase cancelled; purchase pending (Ask to Buy).
  - **Where it opens:** inside `/flock` (Membership) only, never the care app.
  - **Copy:** English and Dutch lines listed for the review queue.
- **Size:** M
- **Depends on:** nothing
- **Overnight alone:** no
- **Needs Brittany:**
  - approval of the spec and mockups;
  - whether to show the US-only "add your card on the web" line, given the court case above;
  - whether the paywall waits for 6f (the 14-day trial) or launches without a trial.

#### 1.21b iPhone in-app purchase with RevenueCat: switched off, sandbox only
- **Done means:**
  - **The plugin:** `@revenuecat/purchases-capacitor`, guarded by `nativePluginAvailable("Purchases")`. Older builds without it show "Update the app to join from your iPhone" and never fail. RevenueCat is configured only after sign-in, with `app_user_id` = the Supabase user id.
  - **The paywall:** the 1.21a screens, as approved.
  - **The RevenueCat webhook:** `/api/public/revenuecat/webhook`, with its own secret and a 503 while off. It re-reads the customer from RevenueCat on every event, so event order never matters, and records each event once in `billing_events`. Through a service-role function it writes the **same `entitlements` records as Stripe**:
    - `source = 'apple'` (already allowed by `entitlements_source_check`), `external_ref` = the original transaction id;
    - the plan from the product (`monthly` / `annual` / `crew_monthly` / `crew_annual`);
    - `giving_rate` from `private.membership_giving_rate`;
    - `will_renew`, `cancel_at_period_end`, `current_period_end`;
    - status follows the payments plan's events table: active, trialing, past_due through Apple's 16-day grace, canceled. A full refund ends access now.
  - **`syncMyPurchases`** after a purchase and a restore.
  - **Account deletion and settings:** the line telling iPhone subscribers to cancel in Apple's settings (5.1.1(v)).
  - **Gift holders and rescue adopters (Brittany's decision):** no payment is asked until their free months are up. The paywall stays hidden while a `gift` or `rescue` entitlement is running and appears once it ends. Their gift or rescue rows are never read, moved or billed by this code. Apple can't start billing on a chosen date (introductory offers are fixed lengths from the purchase), so the paywall waits instead.
  - **Founders and Crew:** founders are never sold anything in the app; Crew gets no trial.
- **Off and sandbox only:**
  - It does nothing unless `IAP_ENABLED` is exactly `true` (Vercel, server only) **and** `BILLING_ENABLED` is on.
  - The webhook refuses any event whose environment isn't `SANDBOX`, in every deployment. Going live is a code change Brittany approves, like `getBillingStripe()`.
- **Tests:**
  - `npm run test:iap`: event fixtures, plan mapping, gift and rescue holders see no paywall, founders get nothing.
  - `supabase/checks/iap_checks.sql`: an Apple row and a Stripe row behave the same in `is_flock_member()`; free-season, gift and rescue rows are untouched.
  - A sandbox purchase, restore, cancel and refund on a real iPhone, recorded in the PR.
- **Free-user impact:** none. Nothing runs outside `/flock`, and the plugin only loads there.
- **Size:** L
- **Depends on:** 1.21a approved; Brittany's App Store Connect and RevenueCat setup (below)
- **Overnight alone:** no
- **Needs Brittany:**
  - the setup below;
  - a sandbox test on her own iPhone;
  - the go-ahead to merge, since it ships in a native build;
  - a decision on the web: today's card step bills gift holders and rescue adopters from the free season's end, not from the end of their free months. Matching her rule there is a separate change to the card step.

#### 1.21c Android: Google Play's rules and a recommendation
- **Done means:** a short note in `docs/flock/payments-plan.md` (replacing h14's "confirm Google Play's rules") and Brittany's decision on it.
- **What was found (Nov 29, 2026):**
  - **US:** since Oct 29, 2025, under the Epic v. Google injunction, Google doesn't require Play Billing for US users and allows links to buy elsewhere. Its alternative billing and external content links programs need enrollment and transaction reporting, with service fees owed from Oct 1, 2026. Google and Epic settled on Mar 4, 2026 and asked the court for a revised injunction. Google's page doesn't say it has been entered, so the fee terms may still change.
  - **Outside the US** (the Netherlands included): Play Billing is still required for digital subscriptions sold in the app, unless the developer enrolls in a country program.
- **Recommendation: later.**
  - For now the Android app sells nothing, shows no prices and doesn't link to the web, and members who paid on the web use the Flock in it.
  - Before relying on that, confirm it in Google's Payments policy as part of this item. It's the plan's existing "web-only for now".
  - Linking US users to the web would mean enrolling, reporting every purchase and paying Google's fee while the terms are still being settled. That isn't worth it at this size.
  - Revisit once the revised injunction is entered or Android members ask to pay in the app. Then build Play Billing through the same RevenueCat project (`source = 'google'`, already allowed).
- **Size:** S
- **Depends on:** nothing
- **Overnight alone:** no
- **Needs Brittany:** the decision: later, as recommended, or now.

#### What Brittany sets up herself (for 1.21)
- **App Store Connect agreements:** the Paid Apps agreement, banking and tax forms (1–3 business days to verify the bank). Small Business Program enrollment, for 15% instead of 30% (about 2 weeks).
- **App Store Connect products and prices:**
  - a subscription group "The Flock" with four auto-renewing products: Flock monthly, Flock yearly, Crew monthly, Crew yearly;
  - prices $29.99 / $299.99 (or exact $30 / $300) and Crew's matching prices;
  - the 14-day introductory offer on the Flock products only, once 6f is decided;
  - Billing Grace Period (16 days);
  - Server Notifications V2 pointed at RevenueCat;
  - an In-App Purchase key;
  - sandbox tester accounts.
- **RevenueCat account:**
  - a project and the iOS app (bundle id, the In-App Purchase key);
  - the four products, entitlement `flock`, one offering;
  - the webhook URL and its secret into Vercel (`REVENUECAT_WEBHOOK_SECRET`) and the public SDK key (`REVENUECAT_IOS_KEY`), Production and Preview, sandbox only until going live.
- **Offer codes**, made in App Store Connect to mirror the Stripe codes in use (the table in the payments plan, section d): free months on all four plans, reduced monthly on the monthly plans, a reduced first year on the yearly plans. There's no founding code. Check whether Apple lets a code combine with the 14-day trial.
- **Legal:** the Terms of Use (EULA) link (Apple's standard EULA or our own `/terms`) in App Store Connect and on the paywall, and the privacy line about payment processors (part of 1.5).
- **Release:** submit the iOS build with the in-app purchase products attached. Allow a week for a first-subscription rejection and resubmission.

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
- **Share cards: save straight to Photos (images and MP4) and share in the Android app.** Planned in `docs/share-card-save-to-photos.md`: iPhone `@capacitor-community/media` ("Add Photos Only" access); Android `@capgo/capacitor-file-sharer` (shared Pictures and Movies folders, kept after uninstall, no permission on Android 10+, plus the share menu; the share menu instead on Android 9 and below); `@capacitor/filesystem` for the hand-off; the web side turns on only in builds with the plugins; routing and native guard tests; new App Store (1.3.0) and Play Store builds. **Needs Brittany:** approve the plan, then do the archive and upload steps with help. Nothing installed yet.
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
- **iPad landscape polish:**
  - the weight log card stretches too wide;
  - there's empty space beside the Home list;
  - the side column has a long empty middle on tall screens;
  - text stays phone-sized.

  Done when the `screens:duo` pages look intentional at both iPad sizes.
- **The vet summary PDF export was never merged.** `window.print()` does nothing inside the native apps, so the button is hidden there. A working react-pdf version is commit `43fd077`, inside the deleted branch `today-wip-backup`. To bring the branch back, use its last commit in `docs/branch-cleanup-2026-11-20.md`: `git push origin 638ac057448b3ba0901ec8ee00d7a59e4ea526e3:refs/heads/today-wip-backup`.
- **The onboarding quickstart is shelved.** Finished work is parked on `origin/redesign/onboarding-quickstart`. Don't resume it without asking.
- **Dead session on an open screen.** When the session dies on an open screen, the dashboard empties its bird cards but stays put. Send the reader to `/auth` with the path kept.

### Release / store
- **Android still shows "Kya" on the launcher.** The fix is committed in `strings.xml` and rides along with the next Android build. Bump `versionName` to match iOS then.
- **App Store Connect rejection emails go somewhere unread.** Point App Review notifications at a mailbox that's read (Brittany, in App Store Connect).

### Housekeeping
- **Run `test:no-home-screen` in CI** once QA credentials can be stored as a secret.
- **`appstore-screenshots/` is untracked.** Decide: commit, Git LFS, or keep out. It's left undecided on purpose.
- **`_to_delete/` holds one 0-byte stray file.** Delete the folder.

---

## Dropped (do not build)

- **D5.1 Weekly recap by push** (dropped by Brittany, Nov 23, 2026; PR #524 closed without merging). Push notifications are only for things the owner needs to act on, and a recap only reports what happened. The existing 10- and 30-day check-in nudges stay exactly as they are.

---

## Done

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
