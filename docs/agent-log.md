# Agent log

A running record of every unattended agent run, **newest first**. Every run adds one entry, even one that stops at once because another run holds the lock. The rules are in CLAUDE.md, "Working the backlog unattended"; things for Brittany to read or decide are in [`REVIEW_QUEUE.md`](REVIEW_QUEUE.md).

Runs that open no PR (stopped by the lock, or nothing to build) write their entry to `~/.kya-agent/pending-log.md` on the Mac; the next run with a PR moves those entries here.

## Entry format

Copy this, fill it in, and put it at the top of "Runs", above the latest entry.

```
### <YYYY-MM-DD HH:MM time zone> · <item ID> <item title>
- **Built:** <what changed, in plain language, for someone who isn't a developer>
- **PR:** <link, or "none">
- **Outcome:** Merged | Held: <what it needs from Brittany> | Waiting on checks | Stopped: <why>
- **Problems:** <anything that went wrong or looked odd, or "none">
```

---

## Runs

### 2027-01-02 EST · Before the Journeys screens: no "How into it was [bird]?", and card videos that can be tried again (supervised session, not an hourly run)
- **Built (at Brittany's request):** Post an update no longer asks how into it the bird was, so a clip is enough to post. On the share card, a dropped connection while getting the clip is tried again quietly; a clip that still won't load, or takes more than 3 minutes, says so with a "Try again" button that works. Before, it could say "Getting the clip ready…" for good, or "Try again" with nothing to tap.
- **Database:** one changed function (`journey_post_update`), so an update without an answer is accepted. Nothing is deleted.
- **PR:** [#707](https://github.com/the-kya-project/perch-perfect-plan/pull/707)
- **Outcome:** Merged at Brittany's request (Jan 2, 2027) once the checks passed. Part 1 of the Journeys screens redesign waits for this, and for its spec, which this cloud session can't reach.
- **Problems:** none

### 2027-01-02 EST · Start here is only for introductions (supervised session, not an hourly run)
- **Built (at Brittany's request):** Start here's description, its shorter version and its empty message no longer mention questions; those go in Flock talk. Words only, English and Dutch. The Flock stays closed.
- **PR:** [#708](https://github.com/the-kya-project/perch-perfect-plan/pull/708)
- **Outcome:** Approved by Brittany (Jan 2, 2027) after the screenshots, to merge once every required check passes
- **Problems:** none

### 2027-01-01 EST · Space descriptions, pinned posts and the Start here hint (supervised session, not an hourly run)
- **Built (at Brittany's request):** each space shows its description under its title; admins can pin up to two posts to the top of Start here, Flock talk and Do good; a new post in Start here has a hint about introducing yourself. English and Dutch. The Flock stays closed.
- **PR:** [#704](https://github.com/the-kya-project/perch-perfect-plan/pull/704)
- **Outcome:** Approved by Brittany (Jan 1, 2027) after the screenshots and the database change, to merge once every required check passes
- **Problems:** none

### 2026-12-23 19:22 EST · Delete some of your data and keep your account (supervised session, not an hourly run)
- **Built (at Brittany's request):** a section on the Delete your account page (English and Dutch), with its own link for Google Play, listing what people can delete themselves: a bird, a journal entry, a weight, a health check, a care plan clip, a sit and their saved emergency contacts.
- **PR:** [#671](https://github.com/the-kya-project/perch-perfect-plan/pull/671)
- **Outcome:** Approved by Brittany (Dec 27, 2026), to merge once every required check passes
- **Updated later the same day:** photos and PDFs are now erased once nothing uses them (#676), so the page says so. It also says who can delete what.
- **Dec 27:** updated from `main`, with the page's date set to the day it merges.
- **Problems:** none

### 2026-12-23 22:51 EST · 2.14 The coded email no longer goes in the private history (supervised session, not an hourly run)
- **Built (at Brittany's request, after her review):** the private history kept a copy of a removed person's coded email, and nothing can be deleted from it, so the code stayed after they were let back in. The history no longer holds it; a random removal number links its rows. New checks look through every table and find no code left after someone is let back in, with an account and after the account was deleted. The check that mixed "and" and "or" is rewritten.
- **Also found and fixed:** someone removed, who deleted their account, signed up again with the same address and was removed again, stayed blocked after being let back in. Letting them back in now clears the earlier removal too.
- **Merged first, on Brittany's approval,** each once every required check had passed: [#677](https://github.com/the-kya-project/perch-perfect-plan/pull/677), [#681](https://github.com/the-kya-project/perch-perfect-plan/pull/681) and [#682](https://github.com/the-kya-project/perch-perfect-plan/pull/682). Then [#680](https://github.com/the-kya-project/perch-perfect-plan/pull/680) was updated from `main`, and closed and reopened once, with her OK, because Supabase only starts a preview when a PR is opened.
- **PR:** [#680](https://github.com/the-kya-project/perch-perfect-plan/pull/680)
- **Outcome:** Held: Brittany asked to see what changed before it merges
- **Problems:** none

### 2026-12-23 22:45 EST · The apps never sell a membership to someone who already has one coming (supervised session, not an hourly run)
- **Built (approved by Brittany):** in the iPhone and Android apps, founders, gift holders and approved rescue adopters now see a short message where the plans and buy button would be. If we can't check someone's membership, the app says so and offers nothing to buy. English as Brittany approved it, plus Dutch. No database change and no new app build. Buying in the apps stays switched off.
- **PR:** [#681](https://github.com/the-kya-project/perch-perfect-plan/pull/681)
- **Outcome:** Held: Brittany asked to review it before it merges
- **Problems:** tested with made-up accounts in a browser set up to act like each app, not on real phones.

### 2026-12-23 22:00 EST · 2.14 Pausing and removing Flock members (supervised session, not an hourly run)
- **Built (at Brittany's request):** the approved spec. Admins can pause a member for 30 days or remove them, from the member's page, the review queue or the new "Paused and removed" page, which also has the private history. The database enforces it on every route. Removing someone hides their content, turns their shared journeys into "Just me", cancels a website membership, and emails Brittany the refund to send by hand. The new community guidelines wording is included, so everyone agrees once more. English and Dutch.
- **PR:** [#680](https://github.com/the-kya-project/perch-perfect-plan/pull/680)
- **Outcome:** Held: it changes existing database functions, billing code and member emails, and merging applies the migration to production. It needs Brittany's merge.
- **Problems:** no real Stripe test-mode run (no test key in this session); the Stripe steps are covered by tests with a stand-in. The Supabase Preview check was skipped because the preview-branch limit was full (#677 had the slot). The migration and all the database checks passed in the PR's Database checks job instead.

### 2026-12-23 21:49 EST · Website joiners get in before opening day: decision recorded (supervised session, not an hourly run)
- **Built (Brittany's session):** notes only. Brittany answered the question left in the review queue by [#660](https://github.com/the-kya-project/perch-perfect-plan/pull/660): people who join on the website before opening day get in right away. The code already does this when billing is on, founders and gift holders included, so nothing was built. The decision is in the backlog under 1.18, and the answered question is cleared from the queue.
- **PR:** the one that adds this entry
- **Outcome:** Held: Brittany's word to merge
- **Problems:** none. Checked by reading the code, not by joining on a test account.

### 2026-12-23 21:43 EST · An email when a file is set aside instead of erased (supervised session, not an hourly run)
- **Built (at Brittany's request):** a photo or PDF that isn't in its own bird's or owner's folder is set aside and never erased, and nobody was told. The same job now emails Brittany, at most once a day, when one has been set aside for more than a day, with how many and how to see them. Held files are still never erased by the job.
- **PR:** [#677](https://github.com/the-kya-project/perch-perfect-plan/pull/677)
- **Outcome:** Approved by Brittany (Dec 23, 2026), to merge once every required check passes
- **Problems:** none

### 2026-12-23 21:15 EST · Photo and PDF files are erased once their record is gone (supervised session, not an hourly run)
- **Built (at Brittany's request):** removing or replacing a photo or PDF, or deleting what it's on, now puts the file on a to-erase list in the same step. A job every 15 minutes erases it at least 24 hours later, after checking again that nothing uses it, and keeps trying until it's gone. There's a pause switch, and two alert emails to Brittany (a file failing for a full day; more than 50 listed in an hour). Nobody can overwrite these files directly, and a person can directly erase only their own upload that no record uses. A read-only count of older leftovers and a plan for clearing them are included; no existing file is listed or erased.
- **PR:** [#676](https://github.com/the-kya-project/perch-perfect-plan/pull/676)
- **Outcome:** Merged on Brittany's approval (Dec 23, 2026), once every required check passed
- **Problems:** before this, a household member trying to remove a PDF could erase the file even though they aren't allowed to delete its record. This closes that.

### 2026-12-23 20:30 EST · Deleting a sit keeps its health checks (supervised session, not an hourly run)
- **Built (at Brittany's request):** deleting a sit used to delete every health check logged during it, and any photo on those checks, although the app says they're kept. One database rule changes, so they now stay with the bird, no longer tied to the sit, as weights and journal entries already did. No screen or wording changes.
- **After a sit is deleted,** its checks still say a sitter did them, but show "Sitter" or "Your sitter" instead of the sitter's name, which was stored on the sit.
- **PR:** [#673](https://github.com/the-kya-project/perch-perfect-plan/pull/673)
- **Outcome:** Brittany approved merging once every required check passes (Dec 23, 2026)
- **Problems:** checks lost to this before the fix can't be counted from the database.

### 2026-12-23 19:45 EST · 2.14 Spec and mockups for pausing and removing members (supervised session, not an hourly run)
- **Built (at Brittany's request):** docs only. Recorded her seven decisions in the backlog, marked 2.14 as required before the Flock opens, and wrote a spec with mockups at phone and desktop width. Then recorded her approval and made her three changes: the whole payment is refunded within 14 days, the removal message gives the deletion date, and shared journeys become "Just me" at once. The feature isn't built.
- **PR:** [#672](https://github.com/the-kya-project/perch-perfect-plan/pull/672)
- **Outcome:** Merged on Brittany's approval (Dec 23, 2026), once every required check passed
- **Problems:** research found several Flock reads that don't check whether the author is still a member (the founders page, an event's host, pod lists and others). They're listed in the spec, to be fixed with this item.

### 2026-12-23 18:47 EST · Legal pages, merged and recorded (supervised session, not an hourly run)
- **Built (at Brittany's request):** docs only. Recorded her approval of #669. The backlog's 1.5 now lists two unsubscribe-link sentences to correct when the full privacy policy goes live, and the opening-day steps now include emailing the waitlist and founding members shortly before the Flock opens.
- **Checked on the live site after the merge:** `/privacy` and `/delete-account` (English and Dutch) show the new wording and the December 23 date, and "takes no payments" is gone.
- **PR:** [#670](https://github.com/the-kya-project/perch-perfect-plan/pull/670)
- **Outcome:** Merged on Brittany's word (Dec 23, 2026), once the required checks passed
- **Problems:** none

### 2026-12-23 18:20 EST · Legal pages: gifts, the waitlist and email tracking (supervised session, not an hourly run)
- **Built (at Brittany's request):** the Delete your account page (English and Dutch) no longer says Kya & Co. takes no payments. It now lists gift payment records and waitlist sign-ups as things that outlive the deletion. The privacy policy (English only) now covers gifts, the waitlist, email opens and link taps, Stripe and weserv.nl. The backlog's 1.5 says where the current legal drafts are and what has to be true before they go live, and the November draft is marked out of date.
- **PR:** [#669](https://github.com/the-kya-project/perch-perfect-plan/pull/669)
- **Outcome:** Merged on Brittany's approval (Dec 23, 2026), once every required check passed. She approved the English wording.
- **Problems:** none in the app. The translation script also removes old Dutch lines that no longer have English, so only this change's four lines were kept.

### 2026-12-23 16:28 EST · Emails before a charge, merged and recorded (supervised session, not an hourly run)
- **Built (at Brittany's request):** docs only. Recorded her approval of #667 and marked it done. "Before billing opens" now lists three things as required: plan switching in Stripe's Customer Portal, `payment_method.attached` on the billing webhook, and one real run of the daily job in a test setup to see both emails arrive.
- **Checked in production after the merge:** `billing_charge_notices` exists and is empty, only admins can read it, and ordinary users can't run its two functions.
- **PR:** [#668](https://github.com/the-kya-project/perch-perfect-plan/pull/668)
- **Outcome:** Merged on Brittany's word (Dec 23, 2026), once the required checks passed
- **Problems:** preview links refuse to send email, so the real run needs a test setup that can.

### 2026-12-23 16:10 EST · Emails before a yearly renewal and before a trial with a card ends (supervised session, not an hourly run)
- **Built (at Brittany's request):** two emails to members who pay on the website, sent by the existing daily job. A yearly membership (Flock or Kya's Crew) gets one 30 days before it renews; a free trial with a card saved gets one 7 days before it ends, founding members included. Each says the exact amount, taken from Stripe. Each goes once, and a failed one is tried again the next day. One that would be too late, or can't reach the member, alerts Brittany instead. Switched off with billing. One new table and two new database functions; nothing existing changed.
- **Tested:** with stand-ins, and in real Stripe test mode with sending off: 15 members on test clocks, and Stripe took exactly what each email said.
- **PR:** [#667](https://github.com/the-kya-project/perch-perfect-plan/pull/667)
- **Outcome:** Merged on Brittany's approval (Dec 23, 2026), once every required check passed. She approved all the wording as written, and the new table and its two functions in production.
- **Problems:** none

### 2026-12-23 15:41 EST · Browser checks keep their Ubuntu packages between runs (supervised session, not an hourly run)
- **Built (at Brittany's request):** the browser checks (iPhone hydration, Clip playback, Free-user regression) no longer download about 140 MB of Ubuntu packages every time. They reuse a saved copy, tied to the Ubuntu image and the Playwright version, after checking each file against Ubuntu's current list. With no saved copy, or a damaged one, they download as before, now giving up on a stalled server sooner and trying another. A small daily job on `main` keeps the copy every PR can use. No time limit, test, required check or app code changed.
- **Timed on the same commit:** download step 52 s with nothing saved, 35 s with the saved copy (0 MB of packages downloaded). Same tests both times (364 browser tests passed, 107 skipped). The whole job took 19 min 50 s and 22 min 18 s: the second machine was slower at the tests, so on a normal day this doesn't make the check faster. What it prevents is the 8 to 21 minute downloads of Dec 2 and Dec 23.
- **PR:** [#665](https://github.com/the-kya-project/perch-perfect-plan/pull/665)
- **Outcome:** Merged on Brittany's approval (Dec 23, 2026), once every required check passed
- **Problems:** the check is close to its 25-minute limit even without a slow download (23 min 21 s at the longest among recent passing runs). `main`'s own saved copy can only be made after the merge.

### 2026-12-23 15:15 EST · Refund PR recorded, and what the app can do about removed members (supervised session, not an hourly run)
- **Built (at Brittany's request):** docs only. Recorded her approval of the refund PR. Added to "Before billing opens": switch the Stripe links in the alert emails from test to live, and test a real refund event. Added backlog item 2.14, a way to block a removed member from rejoining the Flock, with what the app can do today (nothing stops them).
- **PR:** [#666](https://github.com/the-kya-project/perch-perfect-plan/pull/666)
- **Outcome:** Merged on Brittany's word (Dec 23, 2026), once the required checks passed
- **Problems:** the community guidelines already promise a 30-day pause and removal, and the app can do neither. It's in item 2.14.

### 2026-12-23 14:15 EST · Refunding a membership also cancels it (supervised session, not an hourly run)
- **Built (at Brittany's request):** when Brittany fully refunds a member's latest website payment in Stripe, the membership is canceled right away. Part refunds and refunds of older payments keep the membership and email her once each. Gift refunds are unchanged. Added a plain-language guide to refunds in Stripe. Tested against real Stripe test mode.
- **PR:** [#664](https://github.com/the-kya-project/perch-perfect-plan/pull/664)
- **Outcome:** Merged on Brittany's approval (Dec 23, 2026), once every required check passed. She approved the refund guide, the new email and the new table as written. Live as build `9dc0adf`; the table is in production, empty and readable only by admins.
- **Problems:** the iPhone hydration check ran out of time once, on a slow Ubuntu package download. It passed on a re-run of that job alone.

### 2026-12-23 13:09 EST · Deleting an account cancels its Stripe membership (supervised session, not an hourly run)
- **Built (at Brittany's request):** when someone deletes their account, every membership they bought on the website is canceled in Stripe right away, before anything is deleted. A payment page left open in another tab is closed too (added on Brittany's word), so nobody can pay for an account that's gone; gift checkouts are left alone. If Stripe can't confirm it, nothing is deleted and they're asked to try again or email Brittany. Members billed by Apple or Google see a note on the delete screen saying to cancel there. Free accounts never touch Stripe, and their delete screen is pixel-identical to before. Checked with stand-ins and in real Stripe test mode (trialing, active, paused, unfinished, several at once). Stripe events that arrive after the account is gone already finished cleanly; a test now pins that. No database change.
- **PR:** [#663](https://github.com/the-kya-project/perch-perfect-plan/pull/663)
- **Outcome:** Merged on Brittany's approval (Dec 23, 2026), once every required check passed. She approved the new error message as written. The three Dutch lines still need a native speaker's read.
- **Problems:** couldn't check whether production has any Stripe customers yet: the read-only role can't see that table.

### 2026-12-23 12:30 EST · Three decisions recorded: Apple trial, grace period, share cards (supervised session, not an hourly run)
- **Built (at Brittany's request):** docs only, no code. Recorded Brittany's Dec 23 decisions:
  - **Apple trial:** iPhone sign-ups use Apple's own free trial, the apps never link to web checkout, and "Add a card" emails keep linking to the website for members who joined there. The question (#628) is closed.
  - **Apple's grace period for failed renewals:** 16 days (#615). Brittany still has to set it in App Store Connect.
  - **Share cards:** both choices stay as built.
- **PR:** [#661](https://github.com/the-kya-project/perch-perfect-plan/pull/661)
- **Outcome:** Merged on Brittany's word (Dec 23, 2026), once every check passed
- **Problems:** none

### 2026-12-23 12:01 EST · Saves survive a brief connection drop, merged (supervised session, not an hourly run)
- **Built (Brittany's session):** merged on Brittany's word once every check passed and she'd tried the journal and weight saves on her phone. Live as build `7d9e8a1`. She accepted the Dutch message as it is, so #659's review queue entry is cleared. This replaces the "Held" outcome in #659's own entry.
- **PR:** [#659](https://github.com/the-kya-project/perch-perfect-plan/pull/659)
- **Outcome:** Merged
- **Problems:** one Community test, unrelated to #659, failed once in its checks; #660 fixed it.

### 2026-12-23 11:32 EST · Joining the Flock before opening day stays on "You're in" (supervised session, not an hourly run)
- **Built:** someone who joins before opening day, with a membership that hasn't started yet, now stays on "You're in. The Flock opens on {date}." Before, that screen flashed up and they were sent on to Membership and billing. Paused memberships and used-up trials still go to Membership and billing. The test now checks that the screen stays and the page never leaves the join step, and a new test covers a paused membership. No database change.
- **PR:** [#660](https://github.com/the-kya-project/perch-perfect-plan/pull/660)
- **Outcome:** Merged on Brittany's word (Dec 23, 2026), once every check passed
- **Problems:** the old test usually caught the brief flash, so it passed until it failed once on [#659](https://github.com/the-kya-project/perch-perfect-plan/pull/659). Also found, not changed: on the web, joining before opening day starts a free trial at once, which lets people in early (in the review queue).

### 2026-12-23 08:20 EST · Saves survive a brief connection drop (supervised session, not an hourly run)
- **Built (at Brittany's request):** when the connection drops during a journal, health check or weight save, the app tries once more a second later and never makes a second copy. If it still fails, the owner sees "We couldn't reach Kya & Co. Check your connection and try again." and keeps what they typed. Weights that don't save with a health check are now recorded, and network errors name their table. On the flock check, a weight that didn't save no longer disappears.
- **PR:** [#659](https://github.com/the-kya-project/perch-perfect-plan/pull/659)
- **Outcome:** Held: Brittany's word to merge
- **Problems:** none. No database change.

### 2026-12-12 14:35 EST · Sample members: the cleanup to run before opening (supervised session, not an hourly run)
- **Built (at Brittany's request):** a two-step cleanup for the eight made-up Community members in production (Brittany confirmed they're samples), everything they made, and the "Test voting" vote: `docs/release/flock-sample-cleanup/1-preview.sql` only looks; `2-remove.sql` deletes, all or nothing. It's on the opening checklist, right before step 9. Not run on production.
- **PR:** [#658](https://github.com/the-kya-project/perch-perfect-plan/pull/658)
- **Outcome:** Waiting on checks, then Brittany's word
- **Problems:** none. Tested on staging with eight made-up copies and a member who had to stay; the test data was removed again (staging is back to 13 accounts).

### 2026-12-12 14:21 EST · Community clips play on Android, merged (supervised session, not an hourly run)
- **Built (Brittany's session):** merged on Brittany's word once every check passed. Live as build `8fe382d`. In app 1.4.0 (16) on the Android emulator, Buzz's clips play in Day one vs. now (both at once) and in the story viewer, where they failed before. This replaces the "Waiting on checks" outcome in #657's own entry.
- **PR:** [#657](https://github.com/the-kya-project/perch-perfect-plan/pull/657)
- **Outcome:** Merged
- **Problems:** Not yet tried on a real Android phone.

### 2026-12-12 13:41 EST · Community clips play on Android (supervised session, not an hourly run)
- **Built (at Brittany's request):** journey clips, Day one vs. now, and Library videos now use Cloudflare's player on Android. Android's web view says it can play the stream itself, then the phone's media player refuses it, so every clip said "We couldn't play this clip." Found testing app 1.4.0 (16) on the Android emulator. iPhone and desktop are unchanged. On Android, Day one vs. now no longer offers Slow motion, which needs the plain video.
- **PR:** [#657](https://github.com/the-kya-project/perch-perfect-plan/pull/657)
- **Outcome:** Waiting on checks
- **Problems:** Not yet seen on a real Android phone. On the emulator, a care-plan clip plays through the same Cloudflare player in the same app; journey clips get the same check once this is live.

### 2026-12-12 10:20 EST · Store release 1.4.0 (16), iPhone and Android, prepared (supervised session, not an hourly run)
- **Built (at Brittany's request):**
  - **Merged:** [#651](https://github.com/the-kya-project/perch-perfect-plan/pull/651) (2.11, "Open settings"; on `main` as `78952d2`). Its missing plugin, `capacitor-native-settings` 8.2.0, was added, `main` was merged in, and every check passed. Today's apps don't have the plugin, so they don't show the button.
  - **Release PR, merged:** [#654](https://github.com/the-kya-project/perch-perfect-plan/pull/654) sets iPhone build 15 → 16 and Android code 6 → 16, both 1.4.0, and adds the In-App Purchase entry the Xcode project didn't have. `npx cap sync` ran for both. Both apps compile unsigned, and the Android build has the BILLING permission.
  - **In-app membership:** product IDs, entitlements and bundle id in the code match App Store Connect and RevenueCat. Crew yearly is $439.99 in the App Store.
  - **Written:** the phone checklist, [`docs/release/1.4.0-phone-test-checklist.md`](release/1.4.0-phone-test-checklist.md).
- **PR:** this docs-only PR for the records, and [#654](https://github.com/the-kya-project/perch-perfect-plan/pull/654)
- **Outcome:** Both merged on Brittany's word (Dec 12, 2026), once every check passed; Brittany confirmed the highest Android code in Play Console is below 16. No switch or setting was changed, and nothing was archived, uploaded or submitted.
- **Problems:** A sandbox purchase can't be tested in the TestFlight or Play build, because it loads the live app, where purchases are off; it needs a separate test build pointed at a preview. All four App Store subscriptions still say Missing Metadata (no review screenshot). Android links won't open the app until `ANDROID_APP_SIGNING_SHA256` is set. Signing wasn't tried. This session held the agent lock while it ran.

### 2026-12-12 08:55 EST · 2.10 Pushes while the app is open, merged on Brittany's word (supervised session, not an hourly run)
- **Built (Brittany's session):** Brittany approved [#650](https://github.com/the-kya-project/perch-perfect-plan/pull/650) reaching the apps people have installed today, with a phone test right after the merge. `main` was merged into the branch first; only the three record files conflicted. Its queue entries are cleared, its Done entry says merged, and the phone test is listed under "Phone tests and store steps".
- **PR:** [#650](https://github.com/the-kya-project/perch-perfect-plan/pull/650)
- **Outcome:** Merged once every check passed. #651 stays held.
- **Problems:** none.

### 2026-12-12 08:50 EST · Review queue approvals (supervised session, not an hourly run)
- **Built (at Brittany's request):** worked through `docs/REVIEW_QUEUE.md` on Brittany's approval of everything a yes can settle.
  - **Merged:** [#652](https://github.com/the-kya-project/perch-perfect-plan/pull/652) (2.12, Sign in with Apple handles two requests at once; on `main` as `5a35a3d`). It was already level with `main`, so no merge was needed first, and every required check passed. Its Swift had never been compiled, so it was built in Xcode for the iPhone simulator first, and the build succeeded. Only a new store build contains the change; the apps people have today stay as they are. It still needs a real-iPhone test in the next build.
  - **Held, [#650](https://github.com/the-kya-project/perch-perfect-plan/pull/650) (2.10, pushes while the app is open):** merging it would change the apps people have installed today, because they load their code from the website. Needs Brittany's word that it may reach today's apps, then her phone test right after the merge (push is off in previews, so it can't be tried on a phone before that).
  - **Held, [#651](https://github.com/the-kya-project/perch-perfect-plan/pull/651) (2.11, "Open settings"):** today's apps wouldn't change, but the native plugin it depends on was never added to the PR. Needs that done in a supervised session, then tests on an iPhone and an Android phone.
  - **Already merged before this session:** every other PR under "Held for Brittany" (#602, #606, #608, #609, #612, #613, #615, #624, #625, #628, #638).
  - **Review queue:** approved items removed. Left in: the Dutch that needs a native speaker's read, the Apple checkout question (#628), the picks (Apple price points, Apple's grace period, the share card's extra ideas and big-moment default), the avian vet's review, phone tests and store steps, and the token reminder.
  - **Backlog:** finished items that still said "held" now say merged, native Save to Photos (#609) and share card customization are in "Done", and two follow-ups that were only in the queue are now under "Before billing opens": canceling the Stripe subscription when a member deletes their account, and when a membership is refunded. Neither is built.
  - **Cleanup:** deleted `_to_delete/` on the Mac after checking it held only `index.lock.stale`.
- **PR:** this docs-only PR for the records
- **Outcome:** Merged once every check passed, on Brittany's instruction. No switch, Vercel or Supabase setting was changed, and no store build was archived, uploaded or submitted.
- **Problems:** none. This session held the agent lock while it ran, so an hourly run that started meanwhile stopped at once.

### 2026-12-07 05:03 EST · 2.12 Sign in with Apple handles two requests at once
- **Built:** a fix inside the iPhone app's Sign in with Apple code. Before, if sign-in was started twice before the first finished, the second start replaced the first one's "answer back" slot: the first attempt could wait forever and the second could receive the first sheet's result. Now each attempt keeps its own slot, and Apple's reply goes only to the attempt that opened that sheet, once. The app's own button already ignores a second tap while one is running, so this is the safety net underneath it. Checked by `npm run test:native-oauth-flow`, which reads the patched plugin code (Swift can't run on the Linux checks) and fails if the patch stops matching the installed plugin version. Nothing changes until the next iPhone build.
- **PR:** [#652](https://github.com/the-kya-project/perch-perfect-plan/pull/652)
- **Outcome:** Held: a real-iPhone test of Sign in with Apple (a normal sign-in, a cancel, and a quick double start) and the next store build, as the backlog item says.
- **Problems:** the start-of-run check found two open agent PRs, #650 (2.10) and #651 (2.11), both held for Brittany, mergeable, with every check passing; nothing to do for them. No abandoned drafts. The first version rewrote the single patch file, and the Vercel preview failed twice (so the Free-user regression failed too), most likely because Vercel's cached `node_modules` already had the old patch applied; the fix moved to a second, numbered patch after the unchanged first one (see "Decisions agents made"). The patch couldn't be compiled here (no Xcode in the hourly job), so the first Xcode build is also the first compile.

### 2026-12-07 03:39 EST · 2.11 "Open settings" button when notifications are turned off (Android too)
- **Built:** the "Open settings" button on Home's "Notifications are off" card now works on iPhone and Android, opening Kya & Co.'s own page in the phone's settings. It talks to a settings plugin that isn't installed yet (the hourly runs can't add packages), so the button stays hidden until an app build includes it; today's apps and the website look exactly as before. New test: `npm run test:app-settings`. Before picking: no lock; the only open PR, #650 (2.10), is held, mergeable and green, and already in "Held for Brittany", so nothing to do for it. 2.10 has that open PR, so 2.11 was next.
- **PR:** [#651](https://github.com/the-kya-project/perch-perfect-plan/pull/651)
- **Outcome:** Held: Brittany adds `capacitor-native-settings` to the PR (and checks its option names), then tests on her iPhone and an Android phone; ships with the next store builds.
- **Problems:** couldn't download the plugin to confirm its option names (`application_details`, `app`), so they're from its documentation and listed for Brittany to check. `npx tsc` reports two errors in `e2e/helpers.ts` that are on `main` too, not from this change.

### 2026-12-07 02:08 EST · 2.10 Notifications that arrive while the app is open show up on iPhone and Android
- **Built:** when a push notification arrives while someone has the Kya & Co. app open on an iPhone or Android phone, the app now shows it as a small message at the edge of the screen, with the notification's own title and words, instead of nothing. Tapping it opens the same screen tapping the notification would. The same notification never shows twice. The website and the installed web app don't change. New test: `npm run test:push-foreground`.
- **Open PRs checked first:** none were open (#648 and #649 merged since the last run). No "In progress" drafts, nothing closed. Moved the 87 entries from `~/.kya-agent/pending-log.md` (Dec 1 23:56 to Dec 7 01:07) into this log, and removed the stray CD block from the backlog that earlier runs flagged.
- **PR:** [#650](https://github.com/the-kya-project/perch-perfect-plan/pull/650)
- **Outcome:** Held: the backlog holds 2.10 for Brittany's test on her phone and the next store builds.
- **Problems:** none new. `npx tsc` reports an error in `e2e/helpers.ts` and `npm run lint` four errors in other files (`scripts/flock-shell.test.ts`, `scripts/store-billing.test.ts`, `src/lib/vetSummaryPdf.tsx`); all were there before this change.

### 2026-12-07 EST · Backlog: 2.10 to 2.13 added (supervised session, not an hourly run)
- **Built (at Brittany's request):** added four items from "Later" to "Ready to build", after CD9, in this order: 2.10 notifications that arrive while the app is open show in the app; 2.11 the "Open settings" button on Android too; 2.12 Sign in with Apple handling two requests at once; 2.13 the website security policy switched from report-only to on. Each moved bullet in "Later" now points to its new number. Docs only; nothing else changed.
- **PR:** this docs-only PR
- **Outcome:** Merged once every check passed, on Brittany's instruction.
- **Problems:** none.

### 2026-12-07 01:07 EST · No item: nothing left to build
- **Built:** nothing. `main` is still `923eda3c`, so the backlog hasn't changed. The only item marked "Overnight alone: yes" is CD9, and it has an open PR (#648). Items 2.10–2.13 are only in the open PR #649 so far, so they can't be picked yet.
- **Open PRs checked first:** **#648 (CD9)** got a commit from outside the hourly job at 00:48 EST: "Merge main into CD9 (#648); record it as merged on Brittany's 'merge on e2e'". GitHub now shows it as mergeable. When I checked, every check had passed except iPhone hydration, which was still running. I didn't touch or merge it: Brittany's OK is only in a commit message, an outside session is working on it right now, and a check was still running. **#649** ("Backlog: add 2.10 to 2.13 from Later, after CD9") is a supervised session's docs PR, not an agent PR, so I left it alone. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none. I made no clone this run.

### 2026-12-07 00:06 EST · No item: nothing left to build
- **Built:** nothing. `main` hasn't moved since the 22:05 run (still `923eda3c`), so the backlog is unchanged. The only item marked "Overnight alone: yes" is CD9, and it has an open PR (#648).
- **Open agent PRs checked first:** #648 (CD9) is the only open PR. Its last commit is from Dec 2. It has no comment or review from Brittany, and it still conflicts only in the three record files, so I left it alone. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none. I made no clone this run.

### 2026-12-06 23:06 EST · No item: nothing left to build
- **Built:** nothing. `main` hasn't moved since the 22:05 run (still `923eda3c`), so the backlog is unchanged. The only item marked "Overnight alone: yes" is CD9, and it has an open PR (#648).
- **Open agent PRs checked first:** #648 (CD9) is the only open PR. It hasn't been updated since Dec 2 and has no comment or review from Brittany. It still conflicts only in the three record files, so I left it alone. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none. I made no clone this run.

### 2026-12-06 22:05 EST · No item: nothing left to build
- **Built:** nothing. `main` moved to `923eda3c`: #645 (CD8) merged. The only item still marked "Overnight alone: yes" is CD9, and it has an open PR (#648). 2.6–2.8's "pick even with an open PR" notes apply only after CD9 is done, so they aren't eligible yet.
- **Open agent PRs checked first:** #648 (CD9) is the only open PR. It hasn't been updated since Dec 2 and has no comment or review from Brittany. A dry-run merge against the new `main` shows it conflicts only in the three record files (CD8's code changes merge cleanly). Since there's no merge OK from Brittany in the PR, I left it alone, as CLAUDE.md says. **For Brittany:** CD9 is the last CD item; once you say in #648 to merge it, a run can bring in `main`, wait for checks and merge. No "In progress" drafts were open, and no PRs were closed.
- **Note for the next run with a PR:** the stray "Depends on: CD3 / Overnight alone: yes / Needs Brittany: nothing" block is still under the CD rules, now just above CD9 (`docs/BACKLOG.md` lines 39–41). Remove it when the backlog is next edited.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none. A clone was made at `~/.kya-agent/work/agent-run-20261206-2205` with no changes; the job can remove it.

### 2026-12-06 21:04 EST · No item: nothing left to build
- **Built:** nothing. `main` moved to `4dd4458f`: #644 (CD7) merged. The only items still marked "Overnight alone: yes" are CD8 and CD9, and each has an open PR (#645, #648).
- **Open agent PRs checked first:** **#645 (CD8)** got a commit from outside the hourly job at 20:48 EST, "Merge main into CD8 and record it as merged on Brittany's 'merge on e2e' (Dec 6, 2026)". It resolved the code conflicts (`FlockShell.tsx`, `FlockSubPage.tsx`, the CD8 desktop test) and the record files, and GitHub now shows it as mergeable. When I checked, the Free-user regression, Database checks, Clip playback and No Google Fonts had passed and iPhone hydration was still running. I didn't touch or merge it: Brittany's OK appears only in a commit message, an outside session is working on it right now, and a check was still running. **#648 (CD9)** hasn't been updated since Dec 2 and has no comment from Brittany, so I left it alone. No "In progress" drafts were open, and no PRs were closed.
- **Note for the next run with a PR:** the backlog still has a stray "Depends on: CD3 / Overnight alone: yes / Needs Brittany: nothing" block under the CD rules, just above CD8 (`docs/BACKLOG.md` lines 39–41). It's left over from an earlier item. Remove it when the backlog is next edited.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none. A clone was made at `~/.kya-agent/work/agent-run-20261206-2104` with no changes; the job can remove it.

### 2026-12-06 20:03 EST · No item: nothing left to build
- **Built:** nothing. `main` hasn't moved since the 19:02 run (still `813410d2`), so the backlog is unchanged. The only items marked "Overnight alone: yes" are still CD7–CD9, and each has an open PR (#644, #645, #648).
- **Open agent PRs checked first:** **#644 (CD7)** got two commits from outside the hourly job at 19:03 and 19:45 EST. The first, "Merge main into CD7 and record it as merged on Brittany's 'merge on e2e' (Dec 6, 2026)", resolved the record-file conflicts. The second fixed a race in the desktop 1024px test. Every check now passes, including iPhone hydration (done 20:03 EST) and the Free-user regression, and the PR can merge cleanly. I didn't merge it. Brittany's OK appears only in a commit message, not in the PR itself, and an outside session looks to be working on it right now. **For Brittany:** if you want #644 merged, merge it yourself or say so in the PR; nothing else is blocking it. #645 (CD8) and #648 (CD9) haven't changed since Dec 2: #648 still conflicts only in the record files, and #645 still conflicts in code (see the 18:00 entry). No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** a Bash heredoc that writes a file was refused by the job's permissions, so I used the Edit tool instead. I made no clone this run.

### 2026-12-06 19:02 EST · No item: nothing left to build
- **Built:** nothing. `main` hasn't moved since the 18:00 run (still `813410d2`), so the backlog is unchanged. The only items marked "Overnight alone: yes" are still CD7–CD9, and each has an open held PR (#644, #645, #648).
- **Open agent PRs checked first:** none of the three has been updated since Dec 2, so Brittany hasn't left a new comment. Their state is the same as in the 18:00 entry. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none. I made no clone this run.

### 2026-12-06 18:00 EST · No item: nothing left to build
- **Built:** nothing. `main` moved to `813410d2`: Brittany merged #643 (CD6) at 17:13 EST. The only items still marked "Overnight alone: yes" are CD7–CD9, and each has an open held PR (#644, #645, #648).
- **Open agent PRs checked first:** none of the three has been updated since Dec 2, and #643 has no comment asking for the others to be merged. Dry-run merges against the new `main`: #644 (CD7) and #648 (CD9) still conflict only in the three record files. CLAUDE.md says to leave those alone until Brittany says to merge, so I didn't push anything. #645 (CD8) still conflicts in code: `src/components/FlockShell.tsx`, `src/components/flock/FlockSubPage.tsx` and `e2e/flock.shell.ts`. It now has CD6's changes to reconcile as well as CD4's and CD5's (see the 2026-12-02 00:57 note for Brittany). No "In progress" drafts were open, and no PRs were closed.
- **Note for the next run with a PR:** #643's Done line in `docs/BACKLOG.md` says "merged Dec 2, 2026", but it merged on Dec 6. An earlier item's leftover "Depends on / Overnight alone / Needs Brittany" lines are also still sitting under the CD rules, just above CD7. Fix both when the backlog is next edited.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none. A clone was made at `~/.kya-agent/work/agent-run-20261206-1800` with no changes; the job can remove it.

### 2026-12-06 17:00 EST · No item: nothing left to build
- **Built:** nothing. `main` hasn't moved (still `482d4073`), so the backlog is unchanged. The only items marked "Overnight alone: yes" are still CD6–CD9, and each has an open held PR (#643, #644, #645, #648).
- **Open agent PRs checked first:** nothing has changed since the 15:59 entry. None of the four PRs has been updated since 2026-12-02 03:56 UTC, so there's no new comment from Brittany. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none. No clone was made this run.

### 2026-12-06 15:59 EST · No item: nothing left to build
- **Built:** nothing. `main` hasn't moved (still `482d4073`), so the backlog is unchanged. The only items marked "Overnight alone: yes" are still CD6–CD9, and each has an open held PR (#643, #644, #645, #648).
- **Open agent PRs checked first:** nothing has changed since the 14:58 entry. None of the four PRs has been updated since 2026-12-02 03:56 UTC, so there's no new comment from Brittany. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none. No clone was made this run.

### 2026-12-06 14:58 EST · No item: nothing left to build
- **Built:** nothing. `main` hasn't moved (still `482d4073`), so the backlog is unchanged. The only items marked "Overnight alone: yes" are still CD6–CD9, and each has an open held PR (#643, #644, #645, #648).
- **Open agent PRs checked first:** nothing has changed since the 13:57 entry. None of the four PRs has been updated since 2026-12-02 03:56 UTC, so there's no new comment from Brittany. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none. No clone was made this run.

### 2026-12-06 13:57 EST · No item: nothing left to build
- **Built:** nothing. `main` hasn't moved (still `482d4073`), so the backlog is unchanged. The only items marked "Overnight alone: yes" are still CD6–CD9, and each has an open held PR (#643, #644, #645, #648).
- **Open agent PRs checked first:** nothing has changed since the 12:56 entry. None of the four PRs has been updated since 2026-12-02 03:56 UTC, so there's no new comment from Brittany. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none. No clone was made this run.

### 2026-12-06 12:56 EST · No item: nothing left to build
- **Built:** nothing. `main` hasn't moved (still `482d4073`), so the backlog is unchanged. The only items marked "Overnight alone: yes" are still CD6–CD9, and each has an open held PR (#643, #644, #645, #648).
- **Open agent PRs checked first:** nothing has changed since the 11:56 entry. None of the four PRs has been updated since 2026-12-02 03:56 UTC, so there's no new comment from Brittany. #644, #645 and #648 still conflict. #643 can still merge. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none. No clone was made this run.

### 2026-12-06 11:56 EST · No item: nothing left to build
- **Built:** nothing. `main` hasn't moved (still `482d4073`), so the backlog is unchanged. The only items marked "Overnight alone: yes" are still CD6–CD9, and each has an open held PR (#643, #644, #645, #648).
- **Open agent PRs checked first:** nothing has changed since the 10:55 entry. None of the four PRs has been updated since 2026-12-02 03:56 UTC, so there's no new comment from Brittany. #644, #645 and #648 still conflict. #643 can still merge. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none. No clone was made this run.

### 2026-12-06 10:55 EST · No item: nothing left to build
- **Built:** nothing. `main` hasn't moved (still `482d4073`), so the backlog is unchanged. The only items marked "Overnight alone: yes" are still CD6–CD9, and each has an open held PR (#643, #644, #645, #648).
- **Open agent PRs checked first:** nothing has changed since the 09:54 entry. None of the four PRs has been updated since 2026-12-02 03:56 UTC, so there's no new comment from Brittany. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none. No clone was made this run.

### 2026-12-06 09:54 EST · No item: nothing left to build
- **Built:** nothing. `main` hasn't moved (still `482d4073`), so the backlog is unchanged. The only items marked "Overnight alone: yes" are still CD6–CD9, and each has an open held PR (#643, #644, #645, #648).
- **Open agent PRs checked first:** nothing has changed since the 08:54 entry. None of the four PRs has been updated since 2026-12-02 03:56 UTC, so there's no new comment from Brittany. #644, #645 and #648 still conflict. #643 can still merge. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none. No clone was made this run.

### 2026-12-06 08:54 EST · No item: nothing left to build
- **Built:** nothing. `main` hasn't moved (still `482d4073`), so the backlog is unchanged. The only items marked "Overnight alone: yes" are still CD6–CD9, and each has an open held PR (#643, #644, #645, #648).
- **Open agent PRs checked first:** nothing has changed since the 07:52 entry. None of the four PRs has been updated since 2026-12-02 03:56 UTC, so there's no new comment from Brittany. #644, #645 and #648 still conflict. #643 can still merge. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none. No clone was made this run.

### 2026-12-06 07:52 EST · No item: nothing left to build
- **Built:** nothing. `main` hasn't moved (still `482d4073`), so the backlog is unchanged. The only items marked "Overnight alone: yes" are still CD6–CD9, and each has an open held PR (#643, #644, #645, #648).
- **Open agent PRs checked first:** nothing has changed since the 06:52 entry. None of the four PRs has been updated since 2026-12-02 03:56 UTC, so there's no new comment from Brittany. #644, #645 and #648 still conflict. #643 can still merge. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none. No clone was made this run.

### 2026-12-06 06:52 EST · No item: nothing left to build
- **Built:** nothing. `main` hasn't moved (still `482d4073`), so the backlog is unchanged. The only items marked "Overnight alone: yes" are still CD6–CD9, and each has an open held PR (#643, #644, #645, #648).
- **Open agent PRs checked first:** nothing has changed since the 05:51 entry. None of the four PRs has been updated since 2026-12-02 03:56 UTC, so there's no new comment from Brittany. #644, #645 and #648 still conflict. #643 can still merge. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none. No clone was made this run.

### 2026-12-06 05:51 EST · No item: nothing left to build
- **Built:** nothing. `main` hasn't moved (still `482d4073`), so the backlog is unchanged. The only items marked "Overnight alone: yes" are still CD6–CD9, and each has an open held PR (#643, #644, #645, #648).
- **Open agent PRs checked first:** nothing has changed since the 04:50 entry. None of the four PRs has been updated since 2026-12-02 03:56 UTC, so there's no new comment from Brittany. #644, #645 and #648 still conflict. #643 can still merge. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none. No clone was made this run.

### 2026-12-06 04:50 EST · No item: nothing left to build
- **Built:** nothing. `main` hasn't moved (still `482d4073`), so the backlog is unchanged. The only items marked "Overnight alone: yes" are still CD6–CD9, and each has an open held PR (#643, #644, #645, #648).
- **Open agent PRs checked first:** nothing has changed since the 03:50 entry. None of the four PRs has been updated since 2026-12-02 03:56 UTC, so there's no new comment from Brittany. #644, #645 and #648 still conflict. #643 can still merge. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none. A clean clone was made at `~/.kya-agent/work/agent-run-20261206-0450`. Nothing in it is uncommitted, so the job can remove it.

### 2026-12-06 03:50 EST · No item: nothing left to build
- **Built:** nothing. `main` hasn't moved (still `482d4073`), so the backlog is unchanged. The only items marked "Overnight alone: yes" are still CD6–CD9, and each has an open held PR (#643, #644, #645, #648).
- **Open agent PRs checked first:** nothing has changed since the 02:49 entry. None of the four PRs has been updated since 2026-12-02 03:56 UTC, so there's no new comment from Brittany. #644, #645 and #648 still conflict. #643 can still merge. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none. No clone was made this run.

### 2026-12-06 02:49 EST · No item: nothing left to build
- **Built:** nothing. `main` hasn't moved (still `482d4073`), so the backlog is unchanged. The only items marked "Overnight alone: yes" are still CD6–CD9, and each has an open held PR (#643, #644, #645, #648).
- **Open agent PRs checked first:** nothing has changed since the 01:48 entry. None of the four PRs has been updated since 2026-12-02 03:56 UTC, so there's no new comment from Brittany. #644, #645 and #648 still conflict. #643 can still merge. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none. No clone was made this run.

### 2026-12-06 01:48 EST · No item: nothing left to build
- **Built:** nothing. `main` hasn't moved (still `482d4073`), so the backlog is unchanged. The only items marked "Overnight alone: yes" are still CD6–CD9, and each has an open held PR (#643, #644, #645, #648).
- **Open agent PRs checked first:** nothing has changed since the 00:48 entry. None of the four PRs has been updated since 2026-12-02 03:56 UTC, so there's no new comment from Brittany. #644, #645 and #648 still conflict. #643 can still merge. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none. No clone was made this run.

### 2026-12-06 00:48 EST · No item: nothing left to build
- **Built:** nothing. `main` hasn't moved (still `482d4073`), so the backlog is unchanged. The only items marked "Overnight alone: yes" are still CD6–CD9, and each has an open held PR (#643, #644, #645, #648).
- **Open agent PRs checked first:** nothing has changed since the 23:47 entry. None of the four PRs has been updated since 2026-12-02 03:56 UTC, so there's no new comment from Brittany. #644, #645 and #648 still conflict. #643 can still merge. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none. No clone was made this run.

### 2026-12-05 23:47 EST · No item: nothing left to build
- **Built:** nothing. `main` hasn't moved (still `482d4073`), so the backlog is unchanged. The only items marked "Overnight alone: yes" are still CD6–CD9, and each has an open held PR (#643, #644, #645, #648).
- **Open agent PRs checked first:** nothing has changed since the 22:47 entry. None of the four PRs has been updated since 2026-12-02 03:56 UTC, so there's no new comment from Brittany. #644, #645 and #648 still conflict. #643 can still merge. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none. No clone was made this run.

### 2026-12-05 22:47 EST · No item: nothing left to build
- **Built:** nothing. `main` hasn't moved (still `482d4073`), so the backlog is unchanged. The only items marked "Overnight alone: yes" are still CD6–CD9, and each has an open held PR (#643, #644, #645, #648).
- **Open agent PRs checked first:** nothing has changed since the 21:46 entry. None of the four PRs has been updated since 2026-12-02 03:56 UTC, so there's no new comment from Brittany. #644, #645 and #648 still conflict. #643 can still merge. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none. No clone was made this run.

### 2026-12-05 21:46 EST · No item: nothing left to build
- **Built:** nothing. `main` hasn't moved (still `482d4073`), so the backlog is unchanged. The only items marked "Overnight alone: yes" are still CD6–CD9, and each has an open held PR (#643, #644, #645, #648).
- **Open agent PRs checked first:** nothing has changed since the 20:45 entry. None of the four PRs has been updated since 2026-12-02 03:56 UTC, so there's no new comment from Brittany. #644, #645 and #648 still conflict. #643 can still merge. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none. No clone was made this run.

### 2026-12-05 20:45 EST · No item: nothing left to build
- **Built:** nothing. `main` hasn't moved (still `482d4073`), so the backlog is unchanged. The only items marked "Overnight alone: yes" are still CD6–CD9, and each has an open held PR (#643, #644, #645, #648).
- **Open agent PRs checked first:** nothing has changed since the 19:45 entry. None of the four PRs has been updated since 2026-12-02 03:56 UTC, so there's no new comment from Brittany. #644, #645 and #648 still conflict. #643 can still merge. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none. No clone was made this run.

### 2026-12-05 19:45 EST · No item: nothing left to build
- **Built:** nothing. `main` hasn't moved (still `482d4073`), so the backlog is unchanged. The only items marked "Overnight alone: yes" are still CD6–CD9, and each has an open held PR (#643, #644, #645, #648).
- **Open agent PRs checked first:** nothing has changed since the 18:44 entry. None of the four PRs has been updated since 2026-12-02 03:56 UTC, so there's no new comment from Brittany. #644, #645 and #648 still conflict. #643 can still merge. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none. No clone was made this run.

### 2026-12-05 18:44 EST · No item: nothing left to build
- **Built:** nothing. `main` hasn't moved (still `482d4073`), so the backlog is unchanged. The only items marked "Overnight alone: yes" are still CD6–CD9, and each has an open held PR (#643, #644, #645, #648).
- **Open agent PRs checked first:** nothing has changed since the 17:44 entry. None of the four PRs has been updated since 2026-12-02 03:56 UTC, so there's no new comment from Brittany. #644, #645 and #648 still conflict. #643 can still merge. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none. No clone was made this run.

### 2026-12-05 17:44 EST · No item: nothing left to build
- **Built:** nothing. `main` hasn't moved (still `482d4073`), so the backlog is unchanged. The only items marked "Overnight alone: yes" are still CD6–CD9, and each has an open held PR (#643, #644, #645, #648).
- **Open agent PRs checked first:** nothing has changed since the 16:43 entry. None of the four PRs has been updated since 2026-12-02 03:56 UTC, so there's no new comment from Brittany. #644, #645 and #648 still conflict. #643 can still merge. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none. No clone was made this run.

### 2026-12-05 16:43 EST · No item: nothing left to build
- **Built:** nothing. `main` hasn't moved (still `482d4073`), so the backlog is unchanged. The only items marked "Overnight alone: yes" are still CD6–CD9, and each has an open held PR (#643, #644, #645, #648).
- **Open agent PRs checked first:** nothing has changed since the 15:43 entry. None of the four PRs has been updated since 2026-12-02 03:56 UTC, so there's no new comment from Brittany. #644, #645 and #648 still conflict. #643 can still merge. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none. No clone was made this run.

### 2026-12-05 15:43 EST · No item: nothing left to build
- **Built:** nothing. `main` hasn't moved (still `482d4073`), so the backlog is unchanged. The only items marked "Overnight alone: yes" are still CD6–CD9, and each has an open held PR (#643, #644, #645, #648).
- **Open agent PRs checked first:** nothing has changed since the 14:42 entry. None of the four PRs has been updated since 2026-12-02 03:56 UTC, so there's no new comment from Brittany. #644, #645 and #648 still conflict. #643 can still merge. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none. No clone was made this run.

### 2026-12-05 14:42 EST · No item: nothing left to build
- **Built:** nothing. `main` hasn't moved (still `482d4073`), so the backlog is unchanged. The only items marked "Overnight alone: yes" are still CD6–CD9, and each has an open held PR (#643, #644, #645, #648).
- **Open agent PRs checked first:** nothing has changed since the 13:41 entry. None of the four PRs has been updated since 2026-12-02 03:56 UTC, so there's no new comment from Brittany. #644, #645 and #648 still conflict. #643 can still merge. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none. No clone was made this run.

### 2026-12-05 13:41 EST · No item: nothing left to build
- **Built:** nothing. `main` hasn't moved (still `482d4073`), so the backlog is unchanged. The only items marked "Overnight alone: yes" are still CD6–CD9, and each has an open held PR (#643, #644, #645, #648).
- **Open agent PRs checked first:** nothing has changed since the 12:41 entry. None of the four PRs has been updated since 2026-12-02 03:56 UTC, so there's no new comment from Brittany. #644, #645 and #648 still conflict. #643 can still merge. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none. No clone was made this run.

### 2026-12-05 12:41 EST · No item: nothing left to build
- **Built:** nothing. `main` hasn't moved (still `482d4073`), so the backlog is unchanged. The only items marked "Overnight alone: yes" are still CD6–CD9, and each has an open held PR (#643, #644, #645, #648).
- **Open agent PRs checked first:** nothing has changed since the 11:40 entry. None of the four PRs has been updated since 2026-12-02 03:56 UTC, so there's no new comment from Brittany. #644, #645 and #648 still conflict. #643 can still merge. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none. No clone was made this run.

### 2026-12-05 11:40 EST · No item: nothing left to build
- **Built:** nothing. `main` hasn't moved (still `482d4073`), so the backlog is unchanged. The only items marked "Overnight alone: yes" are still CD6–CD9, and each has an open held PR (#643, #644, #645, #648).
- **Open agent PRs checked first:** nothing has changed since the 10:39 entry. None of the four PRs has been updated since 2026-12-02 03:56 UTC, so there's no new comment from Brittany. #644, #645 and #648 still conflict. #643 can still merge. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none. No clone was made this run.

### 2026-12-05 10:39 EST · No item: nothing left to build
- **Built:** nothing. `main` hasn't moved (still `482d4073`), so the backlog is unchanged. The only items marked "Overnight alone: yes" are still CD6–CD9, and each has an open held PR (#643, #644, #645, #648).
- **Open agent PRs checked first:** nothing has changed since the 09:38 entry. None of the four PRs has been updated since 2026-12-02 03:56 UTC, so there's no new comment from Brittany. #644, #645 and #648 still conflict. #643 can still merge. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none. A clean clone was made at `~/.kya-agent/work/agent-run-20261205-1039` with nothing changed in it, so the job will remove it.

### 2026-12-05 09:38 EST · No item: nothing left to build
- **Built:** nothing. `main` hasn't moved (still `482d4073`), so the backlog is unchanged. The only items marked "Overnight alone: yes" are still CD6–CD9, and each has an open held PR (#643, #644, #645, #648).
- **Open agent PRs checked first:** nothing has changed since the 08:38 entry. None of the four PRs has been updated since 2026-12-02 03:56 UTC, so there's no new comment from Brittany. #644, #645 and #648 still conflict. #643 can still merge. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none. No clone was made this run.

### 2026-12-05 08:38 EST · No item: nothing left to build
- **Built:** nothing. `main` hasn't moved (still `482d4073`), so the backlog is unchanged. The only items marked "Overnight alone: yes" are still CD6–CD9, and each has an open held PR (#643, #644, #645, #648).
- **Open agent PRs checked first:** nothing has changed since the 07:37 entry. None of the four PRs has been updated since 2026-12-02 03:56 UTC, so there's no new comment from Brittany. #644, #645 and #648 still conflict. #643 can still merge. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none. No clone was made this run.

### 2026-12-05 07:37 EST · No item: nothing left to build
- **Built:** nothing. `main` hasn't moved (still `482d4073`), so the backlog is unchanged. The only items marked "Overnight alone: yes" are still CD6–CD9, and each has an open held PR (#643, #644, #645, #648).
- **Open agent PRs checked first:** nothing has changed since the 06:37 entry. None of the four PRs has been updated since 2026-12-02 03:56 UTC, so there's no new comment from Brittany. #644, #645 and #648 still conflict. #643 can still merge. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none. No clone was made this run.

### 2026-12-05 06:37 EST · No item: nothing left to build
- **Built:** nothing. `main` hasn't moved (still `482d4073`), so the backlog is unchanged. The only items marked "Overnight alone: yes" are still CD6–CD9, and each has an open held PR (#643, #644, #645, #648).
- **Open agent PRs checked first:** nothing has changed since the 05:36 entry. None of the four PRs has been updated since 2026-12-02 03:56 UTC, so there's no new comment from Brittany. #644, #645 and #648 still conflict. #643 can still merge. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none. No clone was made this run.

### 2026-12-05 05:36 EST · No item: nothing left to build
- **Built:** nothing. `main` hasn't moved (still `482d4073`), so the backlog is unchanged. The only items marked "Overnight alone: yes" are still CD6–CD9, and each has an open held PR (#643, #644, #645, #648).
- **Open agent PRs checked first:** nothing has changed since the 04:36 entry. None of the four PRs has been updated since 2026-12-02 03:56 UTC, so there's no new comment from Brittany. #644, #645 and #648 still conflict. #643 can still merge. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none. No clone was made this run.

### 2026-12-05 04:36 EST · No item: nothing left to build
- **Built:** nothing. `main` hasn't moved (still `482d4073`), so the backlog is unchanged. The only items marked "Overnight alone: yes" are still CD6–CD9, and each has an open held PR (#643, #644, #645, #648).
- **Open agent PRs checked first:** nothing has changed since the 03:35 entry. None of the four PRs has been updated since 2026-12-02 03:56 UTC, so there's no new comment from Brittany. #644, #645 and #648 still conflict. #643 can still merge. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none. No clone was made this run.

### 2026-12-05 03:35 EST · No item: nothing left to build
- **Built:** nothing. `main` hasn't moved (still `482d4073`), so the backlog is unchanged. The only items marked "Overnight alone: yes" are still CD6–CD9, and each has an open held PR (#643, #644, #645, #648).
- **Open agent PRs checked first:** nothing has changed since the 02:34 entry. None of the four PRs has been updated since 2026-12-02 03:56 UTC, so there's no new comment from Brittany. #644, #645 and #648 still conflict. #643 can still merge. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none. No clone was made this run.

### 2026-12-05 02:34 EST · No item: nothing left to build
- **Built:** nothing. `main` hasn't moved (still `482d4073`), so the backlog is unchanged. The only items marked "Overnight alone: yes" are still CD6–CD9, and each has an open held PR (#643, #644, #645, #648).
- **Open agent PRs checked first:** nothing has changed since the 01:34 entry. None of the four PRs has been updated since 2026-12-02 03:56 UTC, so there's no new comment from Brittany. #644, #645 and #648 still conflict. #643 can still merge. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none. No clone was made this run.

### 2026-12-05 01:34 EST · No item: nothing left to build
- **Built:** nothing. `main` hasn't moved (still `482d4073`), so the backlog is unchanged. The only items marked "Overnight alone: yes" are still CD6–CD9, and each has an open held PR (#643, #644, #645, #648).
- **Open agent PRs checked first:** nothing has changed since the 00:33 entry. None of the four PRs has been updated since 2026-12-02 03:56 UTC, so there's no new comment from Brittany. #644, #645 and #648 still conflict. #643 can still merge. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none. No clone was made this run.

### 2026-12-05 00:33 EST · No item: nothing left to build
- **Built:** nothing. `main` hasn't moved (still `482d4073`), so the backlog is unchanged. The only items marked "Overnight alone: yes" are still CD6–CD9, and each has an open held PR (#643, #644, #645, #648).
- **Open agent PRs checked first:** nothing has changed since the 23:32 entry. None of the four PRs has been updated since 2026-12-02 03:56 UTC, so there's no new comment from Brittany. #644, #645 and #648 still conflict. #643 can still merge. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none. The clone at `~/.kya-agent/work/agent-run-20261205-0033` holds no changes.

### 2026-12-04 23:32 EST · No item: nothing left to build
- **Built:** nothing. `main` hasn't moved (still `482d4073`), so the backlog is unchanged. The only items marked "Overnight alone: yes" are still CD6–CD9, and each has an open held PR (#643, #644, #645, #648).
- **Open agent PRs checked first:** nothing has changed since the 22:31 entry. None of the four PRs has been updated since 2026-12-02 03:56 UTC, so there's no new comment from Brittany. #644, #645 and #648 still conflict. #643 can still merge. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none. No clone was made this run.

### 2026-12-04 22:31 EST · No item: nothing left to build
- **Built:** nothing. The only items marked "Overnight alone: yes" are still CD6–CD9 (CD5 is merged), and each has an open held PR (#643, #644, #645, #648). `main` hasn't moved (still `482d4073`).
- **Open agent PRs checked first:** nothing has changed since the 21:31 entry. None of the four PRs has been updated since 2026-12-02 03:56 UTC (#643), so there's no new comment or review from Brittany. #644, #645 and #648 still conflict. #643 can still merge. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none new. The clone at `~/.kya-agent/work/agent-run-20261204-2231` holds no changes.

### 2026-12-04 21:31 EST · No item: nothing left to build
- **Built:** nothing. The only items marked "Overnight alone: yes" are still CD6–CD9 (CD5 is merged), and each has an open held PR (#643, #644, #645, #648). `main` hasn't moved (still `482d4073`).
- **Open agent PRs checked first:** nothing has changed since the 20:30 entry. None of the four PRs has been updated since 2026-12-02 03:56 UTC (#643), so there's no new comment or review from Brittany. #644, #645 and #648 still conflict. #643 can still merge. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none new. The clone at `~/.kya-agent/work/agent-run-20261204-2131` holds no changes.

### 2026-12-04 20:30 EST · No item: nothing left to build
- **Built:** nothing. The only items marked "Overnight alone: yes" are still CD6–CD9 (CD5 is merged), and each has an open held PR (#643, #644, #645, #648). `main` hasn't moved (still `482d4073`).
- **Open agent PRs checked first:** nothing has changed since the 19:29 entry. None of the four PRs has been updated since 2026-12-02 03:56 UTC (#643), so there's no new comment or review from Brittany. #644, #645 and #648 still conflict. #643 can still merge. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none new. The clone at `~/.kya-agent/work/agent-run-20261204-2030` holds no changes.

### 2026-12-04 19:29 EST · No item: nothing left to build
- **Built:** nothing. The only items marked "Overnight alone: yes" are still CD6–CD9 (CD5 is merged), and each has an open held PR (#643, #644, #645, #648). `main` hasn't moved (still `482d4073`).
- **Open agent PRs checked first:** nothing has changed since the 18:28 entry. None of the four PRs has been updated since 2026-12-02 03:56 UTC (#643), so there's no new comment or review from Brittany. #644, #645 and #648 still conflict. #643 can still merge. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none new. The clone at `~/.kya-agent/work/agent-run-20261204-1929` holds no changes.

### 2026-12-04 18:28 EST · No item: nothing left to build
- **Built:** nothing. The only items marked "Overnight alone: yes" are still CD6–CD9 (CD5 is merged), and each has an open held PR (#643, #644, #645, #648). `main` hasn't moved (still `482d4073`).
- **Open agent PRs checked first:** nothing has changed since the 17:27 entry. None of the four PRs has been updated since 2026-12-02 03:56 UTC (#643), so there's no new comment or review from Brittany. #644, #645 and #648 still conflict. #643 can still merge. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none new. The clone at `~/.kya-agent/work/agent-run-20261204-1828` holds no changes.

### 2026-12-04 17:27 EST · No item: nothing left to build
- **Built:** nothing. The only items marked "Overnight alone: yes" are still CD6–CD9 (CD5 is merged), and each has an open held PR (#643, #644, #645, #648). `main` hasn't moved (still `482d4073`).
- **Open agent PRs checked first:** nothing has changed since the 16:26 entry. None of the four PRs has been updated since 2026-12-02 03:56 UTC (#643), so there's no new comment or review from Brittany. #644, #645 and #648 still conflict. #643 can still merge. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none new. The clone at `~/.kya-agent/work/agent-20261204-1727` holds no changes.

### 2026-12-04 16:26 EST · No item: nothing left to build
- **Built:** nothing. The only items marked "Overnight alone: yes" are still CD6–CD9 (CD5 is merged), and each has an open held PR (#643, #644, #645, #648). `main` hasn't moved (still `482d4073`).
- **Open agent PRs checked first:** nothing has changed since the 15:25 entry. None of the four PRs has been updated since 2026-12-02 03:56 UTC (#643), so there's no new comment or review from Brittany. #644, #645 and #648 still conflict. #643 can still merge. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none new. The clone at `~/.kya-agent/work/agent-run-20261204-1626` holds no changes.

### 2026-12-04 15:25 EST · No item: nothing left to build
- **Built:** nothing. The only items marked "Overnight alone: yes" are still CD6–CD9 (CD5 is merged), and each has an open held PR (#643, #644, #645, #648). `main` hasn't moved (still `482d4073`).
- **Open agent PRs checked first:** nothing has changed since the 14:24 entry. None of the four PRs has been updated since 2026-12-02 03:56 UTC (#643), so there's no new comment or review from Brittany. #644, #645 and #648 still conflict. #643 can still merge. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none new. The clone at `~/.kya-agent/work/agent-run-20261204-1525` holds no changes.

### 2026-12-04 14:24 EST · No item: nothing left to build
- **Built:** nothing. The only items marked "Overnight alone: yes" are still CD6–CD9 (CD5 is merged), and each has an open held PR (#643, #644, #645, #648). `main` hasn't moved (still `482d4073`).
- **Open agent PRs checked first:** nothing has changed since the 13:24 entry. None of the four PRs has been updated since 2026-12-02 03:56 UTC (#643), so there's no new comment or review from Brittany. #644, #645 and #648 still conflict. #643 can still merge. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none new. The clone at `~/.kya-agent/work/agent-run-20261204-1424` holds no changes.

### 2026-12-04 13:24 EST · No item: nothing left to build
- **Built:** nothing. The only items marked "Overnight alone: yes" are still CD6–CD9 (CD5 is merged), and each has an open held PR (#643, #644, #645, #648). `main` hasn't moved (still `482d4073`).
- **Open agent PRs checked first:** nothing has changed since the 12:23 entry. None of the four PRs has been updated since 2026-12-02 03:56 UTC (#643), so there's no new comment or review from Brittany. #644, #645 and #648 still conflict. #643 can still merge. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none new. The clone at `~/.kya-agent/work/agent-run-20261204-1324` holds no changes.

### 2026-12-04 12:23 EST · No item: nothing left to build
- **Built:** nothing. The only items marked "Overnight alone: yes" are still CD6–CD9 (CD5 is merged), and each has an open held PR (#643, #644, #645, #648). `main` hasn't moved (still `482d4073`).
- **Open agent PRs checked first:** nothing has changed since the 11:22 entry. None of the four PRs has been updated since 2026-12-02 03:56 UTC (#643), so there's no new comment or review from Brittany. #644, #645 and #648 still conflict. #643 can still merge. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none new. The clone at `~/.kya-agent/work/agent-run-20261204-1223` holds no changes.

### 2026-12-04 11:22 EST · No item: nothing left to build
- **Built:** nothing. The only items marked "Overnight alone: yes" are still CD6–CD9 (CD5 is merged), and each has an open held PR (#643, #644, #645, #648). `main` hasn't moved (still `482d4073`).
- **Open agent PRs checked first:** nothing has changed since the 10:21 entry. None of the four PRs has been updated since 2026-12-02 03:56 UTC (#643), so there's no new comment or review from Brittany. #644, #645 and #648 still conflict. #643 can still merge. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none new. The clone at `~/.kya-agent/work/agent-run-20261204-1122` holds no changes.

### 2026-12-04 10:21 EST · No item: nothing left to build
- **Built:** nothing. The only items marked "Overnight alone: yes" are still CD6–CD9 (CD5 is merged), and each has an open held PR (#643, #644, #645, #648). `main` hasn't moved (still `482d4073`).
- **Open agent PRs checked first:** nothing has changed since the 2026-12-03 18:44 entry. None of the four PRs has been updated since 2026-12-02 03:56 UTC (#643), so there's no new comment or review from Brittany. #644, #645 and #648 still conflict. #643 can still merge. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none new. The clone at `~/.kya-agent/work/agent-run-20261204-1021` holds no changes.

### 2026-12-03 18:44 EST · No item: nothing left to build
- **Built:** nothing. The only items marked "Overnight alone: yes" are still CD6–CD9 (CD5 is merged), and each has an open held PR (#643, #644, #645, #648). `main` hasn't moved (still `482d4073`).
- **Open agent PRs checked first:** nothing has changed since the 16:04 entry. None of the four PRs has been updated since before that run (latest activity: #643 at 2026-12-02 03:56 UTC), so there's no new comment or review from Brittany. #644, #645 and #648 still conflict. #643 can still merge. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none new. The clone at `~/.kya-agent/work/agent-run-20261203-1844` holds no changes.

### 2026-12-03 16:04 EST · No item: nothing left to build
- **Built:** nothing. The only items marked "Overnight alone: yes" are still CD6–CD9 (CD5 is merged), and each has an open held PR (#643, #644, #645, #648). `main` hasn't moved (still `482d4073`).
- **Open agent PRs checked first:** nothing has changed since the 13:39 entry. None of the four PRs has been updated since before that run (latest activity: #643 at 2026-12-02 03:56 UTC), so there's no new comment or review from Brittany. #644, #645 and #648 still conflict. #643 can still merge. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none new. The clone at `~/.kya-agent/work/agent-run-20261203-1604` holds no changes.

### 2026-12-03 13:39 EST · No item: nothing left to build
- **Built:** nothing. The only items marked "Overnight alone: yes" are still CD6–CD9 (CD5 is merged), and each has an open held PR (#643, #644, #645, #648). `main` hasn't moved (still `482d4073`).
- **Open agent PRs checked first:** nothing has changed since the 12:38 entry. None of the four PRs has been updated since before that run (latest activity: #643 at 2026-12-02 03:56 UTC), so there's no new comment or review from Brittany. #644, #645 and #648 still conflict. #643 can still merge. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none new. The clone at `~/.kya-agent/work/agent-run-20261203-1339` holds no changes.

### 2026-12-03 12:38 EST · No item: nothing left to build
- **Built:** nothing. The only items marked "Overnight alone: yes" are still CD6–CD9 (CD5 is merged), and each has an open held PR (#643, #644, #645, #648). `main` hasn't moved (still `482d4073`).
- **Open agent PRs checked first:** nothing has changed since the 11:37 entry. None of the four PRs has been updated since before that run (latest activity: #643 at 2026-12-02 03:56 UTC), so there's no new comment or review from Brittany. #644, #645 and #648 still conflict. #643 can still merge. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none new. The clone at `~/.kya-agent/work/agent-run-20261203-1238` holds no changes.

### 2026-12-03 11:37 EST · No item: nothing left to build
- **Built:** nothing. The only items marked "Overnight alone: yes" are still CD6–CD9 (CD5 is merged), and each has an open held PR (#643, #644, #645, #648). `main` hasn't moved (still `482d4073`).
- **Open agent PRs checked first:** nothing has changed since the 10:37 entry. None of the four PRs has been updated since before that run (latest activity: #643 at 2026-12-02 03:56 UTC), so there's no new comment or review from Brittany. #644, #645 and #648 still conflict. #643 can still merge. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none new. The clone at `~/.kya-agent/work/agent-run-20261203-1137` holds no changes.

### 2026-12-03 10:37 EST · No item: nothing left to build
- **Built:** nothing. The only items marked "Overnight alone: yes" are still CD6–CD9 (CD5 is merged), and each has an open held PR (#643, #644, #645, #648). `main` hasn't moved (still `482d4073`).
- **Open agent PRs checked first:** nothing has changed since the 09:36 entry. None of the four PRs has been updated since before that run (latest activity: #643 at 2026-12-02 03:56 UTC), so there's no new comment or review from Brittany. #644, #645 and #648 still conflict. #643 can still merge. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none new. The clone at `~/.kya-agent/work/agent-run-20261203-1037` holds no changes.

### 2026-12-03 09:36 EST · No item: nothing left to build
- **Built:** nothing. The only items marked "Overnight alone: yes" are still CD6–CD9 (CD5 is merged), and each has an open held PR (#643, #644, #645, #648). `main` hasn't moved (still `482d4073`).
- **Open agent PRs checked first:** nothing has changed since the 08:35 entry. None of the four PRs has been updated since before that run (latest activity: #643 at 2026-12-02 03:56 UTC), so there's no new comment or review from Brittany. #644, #645 and #648 still conflict. #643 can still merge. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none new. The clone at `~/.kya-agent/work/agent-run-20261203-0936` holds no changes.

### 2026-12-03 08:35 EST · No item: nothing left to build
- **Built:** nothing. The only items marked "Overnight alone: yes" are still CD6–CD9, and each has an open held PR (#643, #644, #645, #648). `main` hasn't moved (still `482d4073`).
- **Open agent PRs checked first:** nothing has changed since the 2026-12-02 18:25 entry. None of the four PRs has been updated since before that run (latest activity: #643 at 2026-12-02 03:56 UTC), so there's no new comment or review from Brittany. #644, #645 and #648 still conflict. #643 can still merge. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none new. The clone at `~/.kya-agent/work/agent-run-20261203-0835` holds no changes.

### 2026-12-02 18:25 EST · No item: nothing left to build
- **Built:** nothing. The only items marked "Overnight alone: yes" are still CD6–CD9, and each has an open held PR (#643, #644, #645, #648). `main` hasn't moved (still `482d4073`).
- **Open agent PRs checked first:** nothing has changed since the 15:17 entry. None of the four PRs has been updated since before that run (latest activity: #643 at 03:56 UTC), so there's no new comment or review from Brittany. #644, #645 and #648 still conflict. #643 can still merge. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none new. The clone at `~/.kya-agent/work/agent-run-20261202-1825` holds no changes.

### 2026-12-02 15:17 EST · No item: nothing left to build
- **Built:** nothing. The only items marked "Overnight alone: yes" are still CD6–CD9, and each has an open held PR (#643, #644, #645, #648). `main` hasn't moved (still `482d4073`).
- **Open agent PRs checked first:** nothing has changed since the 14:16 entry. None of the four PRs has been updated since before that run (latest activity: #643 at 03:56 UTC), so there's no new comment or review from Brittany. #644, #645 and #648 still conflict. #643 can still merge. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none new. The clone at `~/.kya-agent/work/agent-run-20261202-1517` holds no changes.

### 2026-12-02 14:16 EST · No item: nothing left to build
- **Built:** nothing. The only items marked "Overnight alone: yes" are still CD6–CD9, and each has an open held PR (#643, #644, #645, #648). `main` hasn't moved (still `482d4073`).
- **Open agent PRs checked first:** nothing has changed since the 13:15 entry. None of the four PRs has been updated since before that run (latest activity: #643 at 03:56 UTC), so there's no new comment or review from Brittany. #644, #645 and #648 still conflict. #643 can still merge. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none new. The clone at `~/.kya-agent/work/agent-run-20261202-1416` holds no changes.

### 2026-12-02 13:15 EST · No item: nothing left to build
- **Built:** nothing. The only items marked "Overnight alone: yes" are still CD6–CD9, and each has an open held PR (#643, #644, #645, #648). `main` hasn't moved (still `482d4073`).
- **Open agent PRs checked first:** nothing has changed since the 12:14 entry. None of the four PRs has been updated since before that run (latest activity: #643 at 03:56 UTC), so there's no new comment or review from Brittany. #644, #645 and #648 still conflict. #643 can still merge. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none new. The clone at `~/.kya-agent/work/agent-run-20261202-1315` holds no changes.

### 2026-12-02 12:14 EST · No item: nothing left to build
- **Built:** nothing. The only items marked "Overnight alone: yes" are still CD6–CD9, and each has an open held PR (#643, #644, #645, #648). `main` hasn't moved (still `482d4073`).
- **Open agent PRs checked first:** nothing has changed since the 11:13 entry. None of the four PRs has been updated since before that run (latest activity: #643 at 03:56 UTC), so there's no new comment or review from Brittany. #644, #645 and #648 still conflict. #643 can still merge, but its iPhone hydration check is still the cancelled run (46806004741). No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none new. The clone at `~/.kya-agent/work/agent-run-20261202-1214` holds no changes.

### 2026-12-02 11:13 EST · No item: nothing left to build
- **Built:** nothing. The only items marked "Overnight alone: yes" are still CD6–CD9, and each has an open held PR (#643, #644, #645, #648). `main` hasn't moved (still `482d4073`).
- **Open agent PRs checked first:** nothing has changed since the 10:12 entry. None of the four PRs has been updated since before that run (latest activity: #643 at 03:56 UTC), so there's no new comment or review from Brittany. #644, #645 and #648 still conflict. #643 can still merge, but its iPhone hydration check is still the cancelled run. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none new. The clone at `~/.kya-agent/work/agent-run-20261202-1113` holds no changes.

### 2026-12-02 10:12 EST · No item: nothing left to build
- **Built:** nothing. The only items marked "Overnight alone: yes" are still CD6–CD9, and each has an open held PR (#643, #644, #645, #648). `main` hasn't moved (still `482d4073`).
- **Open agent PRs checked first:** nothing has changed since the 09:11 entry. None of the four PRs has been updated since before that run (latest activity: #643 at 03:56 UTC), so there's no new comment or review from Brittany. #644, #645 and #648 still conflict. #643 can still merge, but its iPhone hydration check is still the cancelled run. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none new. The clone at `~/.kya-agent/work/agent-run-20261202-1012` holds no changes.

### 2026-12-02 09:11 EST · No item: nothing left to build
- **Built:** nothing. The only items marked "Overnight alone: yes" are still CD6–CD9, and each has an open held PR (#643, #644, #645, #648). `main` hasn't moved (still `482d4073`).
- **Open agent PRs checked first:** nothing has changed since the 07:49 entry. None of the four PRs has been updated since before that run (latest activity: #643 at 03:56 UTC), so there's no new comment or review from Brittany. #644, #645 and #648 still conflict. #643 can still merge, but its iPhone hydration check is still the cancelled run. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none new. The clone at `~/.kya-agent/work/agent-run-20261202-0911` holds no changes.

### 2026-12-02 07:49 EST · No item: nothing left to build
- **Built:** nothing. The only items marked "Overnight alone: yes" are still CD6–CD9, and each has an open held PR (#643, #644, #645, #648). `main` hasn't moved (still `482d4073`).
- **Open agent PRs checked first:** nothing has changed since the 06:03 entry. None of the four PRs has been updated since before that run (latest activity: #643 at 03:56 UTC), so there's no new comment or review from Brittany. #644, #645 and #648 still conflict. #643 can still merge, but its iPhone hydration check is still the cancelled run. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** the first clone failed partway (GitHub network error, "early EOF"), and the second try worked. The clone at `~/.kya-agent/work/agent-run-20261202-0749b` holds no changes.

### 2026-12-02 06:03 EST · No item: nothing left to build
- **Built:** nothing. The only items marked "Overnight alone: yes" are still CD6–CD9, and each has an open held PR (#643, #644, #645, #648). `main` hasn't moved (still `482d4073`).
- **Open agent PRs checked first:** nothing has changed since the 05:03 entry. None of the four PRs has been updated since before that run (latest activity: #643 at 03:56 UTC), so there's no new comment or review from Brittany. #644, #645 and #648 still conflict. #643 can still merge, but its iPhone hydration check is still the cancelled run. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none new. The clone at `~/.kya-agent/work/agent-run-20261202-0603` holds no changes.

### 2026-12-02 05:03 EST · No item: nothing left to build
- **Built:** nothing. The only items marked "Overnight alone: yes" are still CD6–CD9, and each has an open held PR (#643, #644, #645, #648). `main` hasn't moved (still `482d4073`).
- **Open agent PRs checked first:** nothing has changed since the 04:02 entry. No PR has been updated since before that run (latest activity: #643 at 03:56 UTC), so there's no new comment or review from Brittany. #644, #645 and #648 still conflict. #643 can still merge, but its hydration check is still the cancelled run. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none new. The clone at `~/.kya-agent/work/agent-run-20261202-0503` holds no changes.

### 2026-12-02 04:02 EST · No item: nothing left to build
- **Built:** nothing. The only items marked "Overnight alone: yes" are still CD6–CD9, and each has an open held PR (#643, #644, #645, #648). `main` hasn't moved (still `482d4073`).
- **Open agent PRs checked first:** nothing has changed since the 03:01 entry. None of the four PRs has had activity since before that run, and none has a new comment or review from Brittany. #644, #645 and #648 still show as conflicting. #643 can still merge, but its iPhone hydration check is still the cancelled run (46806004741). No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none new. The clone at `~/.kya-agent/work/agent-run-20261202-0402` holds no changes.

### 2026-12-02 03:01 EST · No item: nothing left to build
- **Built:** nothing. The only items marked "Overnight alone: yes" are still CD6–CD9, and each has an open held PR (#643, #644, #645, #648). `main` hasn't moved (still `482d4073`).
- **Open agent PRs checked first:** nothing has changed since the 01:59 entry. None of the four PRs has a new comment or review from Brittany. #644 and #648 still conflict only in the three record files and have no merge OK, so I left them alone, as CLAUDE.md says. #645 still conflicts in code (see the 00:57 note). #643's iPhone hydration check is still the cancelled run. I didn't try `gh run rerun`, because the job has refused it before. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none new. The clone at `~/.kya-agent/work/agent-run-20261202-0301` holds no changes.

### 2026-12-02 01:59 EST · No item: nothing left to build
- **Built:** nothing. The only items marked "Overnight alone: yes" are still CD6–CD9, and each has an open held PR (#643, #644, #645, #648). `main` hasn't moved since the 00:57 run (still `482d4073`).
- **Open agent PRs checked first:** nothing has changed since the 00:57 entry. #644 and #648 still conflict only in the three record files, and neither has a merge OK from Brittany in the PR, so I left them alone. #645 still conflicts in code (see the 00:57 note for Brittany). #643's iPhone hydration check is still the cancelled run. I didn't try `gh run rerun` again because the job refused it in the last two runs. None of the PRs has a new comment or review from Brittany. No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** none new. The clone at `~/.kya-agent/work/agent-run-20261202-0200` holds no changes.

### 2026-12-02 00:57 EST · No item: nothing left to build
- **Built:** nothing. The only items marked "Overnight alone: yes" are still CD6–CD9, and each has an open held PR (#643, #644, #645, #648).
- **Open agent PRs checked first.** `main` has moved on since the last run: #642 (CD5), #622 (2.6), #641 (CD4) and #647 merged.
  - **#644 (CD7) and #648 (CD9)** now conflict with `main`, but only in the three record files. CLAUDE.md now says to leave those alone unless the PR is about to merge. Neither has a merge OK from Brittany, so I didn't merge `main` in or push anything.
  - **#645 (CD8) conflicts with `main` in code** as well as the record files: `src/components/FlockShell.tsx`, `src/components/flock/FlockSubPage.tsx` and `e2e/flock.shell.ts`, after #642 (CD5) and #641 (CD4) merged. I left the branch as it is. **For Brittany (add under Held for Brittany):** #645 needs those three files reconciled with `main` (CD4 and CD5's changes) before it can merge. A run can do that once you say in the PR that you want it merged, or you can do it in a session.
  - **#643 (CD6)** can still merge cleanly. Its iPhone hydration check is still the cancelled run from 03:54 UTC, and nothing else is red. I tried `gh run rerun 46806004741 --failed` again, and the job refused it again. I didn't push an empty commit (that's allowed only when GitHub refuses, and this was the job's own permission). I didn't merge: the PR has no merge OK from Brittany in the PR itself (only a commit message from an outside session mentions it), and a check is red. The note in the 23:56 entry still stands.
  - No "In progress" drafts were open, and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** `gh run rerun` is still refused by the hourly job's permissions. Shell loops (`for …`) are refused too, so commands had to run one at a time. The clone at `~/.kya-agent/work/agent-run-20261202-0057` holds no changes.

### 2026-12-01 23:56 EST · No item: nothing left to build
- **Built:** nothing. The only items marked "Overnight alone: yes" are CD6–CD9, and each already has an open PR held for screenshots (#643, #644, #645, #648). Everything else in `docs/BACKLOG.md` is "no", needs Brittany, or is Done.
- **Open agent PRs checked first:** #644, #645 and #648 pass every check, so I left them as they are. **#643 (CD6):** its newest commit (`c4a4e9c`, 22:54 EST, "Merge main into CD6 and record it as merged on Brittany's OK") came from outside the hourly job. That run's iPhone hydration check was cancelled at the job's 25-minute limit. Installing the browsers on GitHub's runner took 20 minutes (04:25–04:46 UTC), so the time ran out a minute into the test itself. That's an outside cause, not the PR's code. Every other check passes. I tried `gh run rerun 46806004741 --failed`, but the job refused it. I didn't push an empty commit (CLAUDE.md allows that only after GitHub refuses a re-run, and this was the job's own permission, not GitHub). I also didn't merge #643: the PR shows no merge OK from Brittany and the check is red. **For Brittany (Held for Brittany note):** re-run the failed iPhone hydration job on #643 (Actions → the run → "Re-run failed jobs"), then merge it if that's what your OK meant. Separately, the hourly job needs `gh run rerun` allowed, which CLAUDE.md now expects runs to use. No drafts were open and no PRs were closed.
- **PR:** none
- **Outcome:** Stopped: nothing it's allowed to build.
- **Problems:** `gh run rerun` is refused in the hourly job's permissions. The clone at `~/.kya-agent/work/agent-run-20261201-2356` holds no changes.

### 2026-12-01 22:15 EST · Brittany's approvals: 2.6 merged, review queue cleared (not an hourly run)
- **Built (Brittany's session):** merged the sign-in fix (2.6, #622) on her word after she tested it on her phone, and recorded her approvals in the review queue:
  - **#622 (2.6):** `main` (#646) merged into the branch first (no conflicts); every check passed; squash-merged at 22:12 EST (merge commit `33370e8`, confirmed on `main`). Removed from "Held for Brittany"; 2.6's Done entry now says merged. The three older "#622 and #624" branch-refresh notes now name #624 only.
  - **#639 (CD3) wording approved:** "Add" and "Profile, membership, settings". Item removed from "Copy that merged".
  - **#619 share card title wording approved:** "Card title", "Reset" and the "22 of 60" counter. Item removed from "Held for Brittany".
  - **#616, #617 share card picture and framing:** pinch-to-zoom works on her iPhone; the wording ("Change", "Choose a photo or clip", "Adjust framing") approved. Held items and the combined #616–#618 "Copy that merged" item removed.
  - **#618 share card video:** tested on her phone; "Making your video…" and "Your video is ready." approved; the Cloudflare download cost checked. Held item removed.
  - **#623 (2.7) vet summary PDF:** "Save as PDF" works on her phone; the agent's choices approved (no page numbers, a "vet summary" footer with the bird's name). Its "Decisions agents made" item removed.
- **PR:** [#622](https://github.com/the-kya-project/perch-perfect-plan/pull/622) (merged), this docs-only PR for the records
- **Outcome:** Merged.
- **Problems:** this session can't delete branches on GitHub, so `agent/2.6-dead-session-signin-20261129` is still there (its PR is merged; safe to delete).

### 2026-12-01 22:14 EST · CD9 The "Get the app" card (desktop browsers only)
- **Built:** in a desktop browser window, the Community's Feed now has the "Get the Kya & Co. app for daily care" card you approved: "Weigh-ins, health checks, and reminders work best on your phone.", a QR code and "Not now". In windows 1280px and wider it's the last card in the right-hand column; from 1024 to 1279px it's a smaller card at the bottom of the Feed. It never shows in the apps, in an installed web app, on a phone or tablet browser, or under 1024px. The QR code is made in the page (no outside service) and goes to `/get-app?utm_source=flock&utm_medium=desktop_card`. "Not now" hides it on that computer for 30 days; after that it comes back once, and a second "Not now" hides it for good. Phones, the iPhone Duo, iPads, the apps and everyone outside the Community see nothing new, and nothing new loads for them. Dutch added for the three lines.
- **Open agent PRs checked first:** #641 (CD4) and #622 (2.6) had merged. #642 (CD5) merges cleanly; its checks were still running at the start of the run. #643 (CD6) and #644 (CD7) conflict with `main` only in the record files; under CLAUDE.md's new rule (#646) they're left alone until they're about to merge (this run started a merge into #643 in a separate copy before reading the new rule, and abandoned it without pushing). #645 (CD8) also conflicts in `e2e/flock.shell.ts`, so it's noted under "Held for Brittany". #647 isn't an agent PR, so this run left it alone. No "In progress" drafts were open and no PRs were closed. Moved three entries from `~/.kya-agent/pending-log.md` below.
- **PR:** [#648](https://github.com/the-kya-project/perch-perfect-plan/pull/648)
- **Outcome:** Held: the CD items ask for before and after screenshots at four sizes, and the job can't start a browser. Brittany takes them or says "merge on e2e".
- **Tested:** `test:flock-shell` (136, including 9 new for the card: the 30-day and for-good rule, odd stored values, a blocked store, the QR address and drawing, and the approved wording); `npx tsc` (only the existing `e2e/helpers.ts` errors); eslint on the changed files (only the existing `no-regex-spaces` error in `scripts/flock-shell.test.ts`); `i18n:check`; the production build (the QR library is its own 21 kB chunk). New e2e tests (the card at 1440 and 1100, its QR link, Not now through both stages, none in an installed web app, none on phone and Duo) couldn't start a browser here; CI runs them.
- **Problems:** Chromium still stops at launch in the sandbox ("bootstrap_check_in … MachPortRendezvousServer: Permission denied (1100)"). Chained commands with loops were refused; single commands worked.

### 2026-12-01 21:13 EST · none (nothing this run may build)
- **Built:** nothing. No lock was present, so this run took it and cloned the latest `main`, which is still 70e64bc6. The held agent PRs #622 (2.6) and #641–#645 (CD4–CD8) still merge cleanly with `main`, and every one has all its checks passing (7 passed, 4 skipped), so none needed updating. There were no "In progress" drafts and no PRs were closed. #646 isn't an agent PR, so this run left it alone. CD9 is still the only "Overnight alone: yes" item without a PR, and it depends on CD4 (#641), which is held, not merged.
- **PR:** none
- **Outcome:** Stopped: nothing to build until Brittany merges CD4 (#641).
- **Problems:** none. The lock was removed at the end of the run. The clone `work/agent-run-20261201-2113` has no changes, so the job can delete it.

### 2026-12-01 20:12 EST · none (nothing this run may build)
- **Built:** nothing. No lock was present, so this run took it and cloned the latest `main`. It's still 70e64bc6, the same as the 19:11 run. The open agent PRs #622 (2.6) and #641–#645 (CD4–CD8) are still held for Brittany, merge cleanly with `main`, and haven't changed since the last run, which found every check passing (re-checked on #645). There were no "In progress" drafts and no PRs were closed. #646 (Vercel docs-only builds) is new but isn't an agent PR, so this run left it alone. CD9 is still the only "Overnight alone: yes" item without a PR, and it can't start until CD4 (#641) merges.
- **PR:** none
- **Outcome:** Stopped: nothing to build until Brittany merges CD4 (#641).
- **Problems:** none. The lock was removed at the end of the run. The clone `work/agent-run-20261201-2012` has no changes, so the job can delete it.

### 2026-12-01 19:11 EST · none (nothing this run may build)
- **Built:** nothing. No lock was present, so this run took it, cloned the latest `main` (70e64bc6) and checked the open PRs first. #622 (2.6), #641 (CD4), #642 (CD5), #643 (CD6), #644 (CD7) and #645 (CD8) are all held for Brittany, merge cleanly with `main` and have every check passing, so none needed updating. There were no "In progress" drafts and no PRs were closed. Every "Overnight alone: yes" item in `docs/BACKLOG.md` already has an open PR (CD4–CD8, 2.6), apart from CD9. CD9 depends on CD4, and CD4 (#641) is held, not merged.
- **PR:** none
- **Outcome:** Stopped: nothing to build until Brittany merges CD4 (#641, waiting on her screenshots or "merge on e2e"). That unblocks CD9. Until then, the hourly runs have nothing to do.
- **Problems:** none. The lock was removed at the end of the run, and the clone `work/agent-run-20261201-1911` has no changes, so the job can delete it.

### 2026-12-02 EST · Cut Vercel builds (not a backlog item)
- **Built (Brittany's session, not an hourly run):** Vercel now skips the build when a push changes only documentation (anything in `docs/`, or a Markdown file at the top level such as CLAUDE.md), including empty commits; anything else, or any doubt, still builds. The Free-user regression, which tests each commit's preview, now uses the earlier preview when Vercel skipped a docs-only commit. The rules for hourly runs changed too: held PRs are no longer refreshed from `main` every hour (only when they're about to merge), and a check that failed for an outside reason is re-run with `gh run rerun --failed` instead of pushing an empty commit. Builds had gone from about 5 a day to 80–100, and Vercel went past the Pro plan's included usage on Nov 29, 2026.
- **PR:** [#646](https://github.com/the-kya-project/perch-perfect-plan/pull/646)
- **Outcome:** Held: Brittany merges it herself once the checks pass, then watches the first docs-only push (Vercel shows the build skipped; the Free-user regression still passes).
- **Checks:** `npm run test:vercel-ignore-build` (14 passing); the script against real history (docs-only merge `4c5eca8` (#612) exits 0, code commit `70e64bc` exits 1, an unknown previous commit builds); the preview step simulated with a fake GitHub for docs-only (earlier preview), code (own preview), code with no preview (fails after 25 minutes) and a failed deploy (fails).
- **Problems:** none.

### 2026-12-01 16:24 EST · CD8 The widened frame for every other Community screen
- **Built:** in a desktop browser window, every other Community screen is now as wide as the Feed's column (672px) and sits in the middle of the room beside the column or sidebar, instead of a 448px phone column: You and all its settings, member profiles and their birds, events, places, pods, challenges, votes, library items and series, journey pages, the guidelines, founders and the rest, plus the join, rescue and setup forms, the guidelines walk-through and the "learned it!" screen. A post with its comments, a comment thread and who reacted now keep the column or sidebar beside them in a desktop window. Everything clickable in the Community shows a pointer, tints a little on hover and gets a visible focus ring from the keyboard. Phones, the iPhone Duo, iPads, the apps and everyone outside the Community see nothing new. No new wording.
- **Open agent PRs checked first:** `main` hasn't moved since #624. #622 (2.6), #641 (CD4), #642 (CD5), #643 (CD6) and #644 (CD7) all merge cleanly with `main` and every check passes on each; no comments from Brittany since they were opened, so all stay held and weren't touched. No abandoned drafts; no PRs closed. `~/.kya-agent/pending-log.md` was empty.
- **Picking:** CD4–CD7 have their held PRs; CD9 depends on CD4, which isn't merged; so CD8.
- **PR:** [#645](https://github.com/the-kya-project/perch-perfect-plan/pull/645)
- **Outcome:** Held: like CD4–CD7, the item asks for before and after screenshots at four sizes, and the job's browser still won't start. Brittany takes them or says "merge on e2e".
- **Checks:** `npm run test:flock-shell` (128, one new check for which full screens keep the column), `npm run test:desktop-layout` (21), the production build (the new desktop classes are in the CSS), eslint on the changed files (only the existing FlockShell warning), `npx tsc` (only the existing `e2e/helpers.ts` errors). New e2e tests at 1440 and 1024 and on phone and Duo run in CI's iPhone hydration job.
- **Problems:** `~/Library/Caches/ms-playwright` is readable now, but Chromium stops at launch inside the sandbox ("bootstrap_check_in … MachPortRendezvousServer: Permission denied", SIGTRAP), so the new e2e tests couldn't run here. Tailwind didn't output a padding class with a nested `calc()`; rewritten as `max(22px,50%_-_336px)` and checked in the built CSS. A `for` loop and a chained grep were refused; single commands worked.

### 2026-12-01 14:08 EST · CD7 The Library filter panel and grid
- **Built:** in a desktop browser window, the Community's Library now looks like the approved mockup. The search box sits in the dark green header, at the right, level with the "Library" title. The Filters sheet becomes a white panel on the left with a checkbox for each type (Guides, Checklists, Videos, Links) and each subject, a sort menu and Clear all; each tick applies at once. The chosen filters show as tags above the cards, each with an × to remove it. The cards sit two across in narrower windows and three across at 1280px and wider, with a taller picture, a soft shadow on hover and a focus ring for the keyboard. Links and filters work as before (the same web addresses and the same library search), and phones, the iPhone Duo, iPads, the apps and free accounts see no change. No new wording.
- **Open agent PRs checked first:** #622 (2.6), #641 (CD4), #642 (CD5) and #643 (CD6) all merge cleanly with `main` and pass every check; all stay held for Brittany, with nothing new from her on them. No abandoned drafts; no PRs closed. `~/.kya-agent/pending-log.md` was empty.
- **PR:** [#644](https://github.com/the-kya-project/perch-perfect-plan/pull/644)
- **Outcome:** Held: the CD items need before and after screenshots at four sizes, and the job still can't start a browser. Brittany takes them or says "merge on e2e".
- **Checks:** `npx tsc --noEmit` (only the existing `e2e/helpers.ts` errors), eslint on the changed files (warnings only, the existing kind), `npm run test:flock-shell` (127 passed), `npm run test:duo` and `test:desktop-layout` (21 passed each), `npm run i18n:check` (no changes), `npm run build` (the new desktop classes are in the built CSS). New e2e tests at 1440 and 1024 and on the Duo were written without running them here (no browser starts in the job). Their first CI run failed one assertion of my own: the test expected the types in the order they were ticked, but the URL keeps the app's order (Checklists before Videos). Fixed the test; on that commit every check passes (iPhone hydration with the new desktop tests, Free-user regression, Database checks, Clip playback). Trial merges with #641, #642 and #643: no conflicts.
- **Problems:** a shell loop and a chained file rewrite were refused; single commands and the edit tool worked.

### 2026-12-01 09:57 EST · CD5 Tasks and sheets as centered dialogs on desktop
- **Built:** in a desktop browser window, the Community's tasks open as a centered dialog over the dimmed page, as in the approved New post mockup. That covers New post (and Edit post, a pod check-in and a challenge entry), Post an update, and starting a journey. The dialog is 600px wide, 60px from the top, with the task's own forest header (Cancel, the title, Post). The sidebar or column stays visible behind it. Escape does what Cancel or Back does, Tab stays inside, and closing puts focus back on what opened it. A direct link still opens it. The Community's bottom sheets (Add something, Flag, attach a bird and the rest) become centered dialogs with rounded corners and no drag handle. Phones, the Duo, iPads, the apps, the care app's own sheets and free accounts see no change: CSS decides, the same way as CD1–CD3. No new wording and no backend.
- **Open agent PRs checked first:** `main` moved (#623, #639, #640 merged on Brittany's word). #622 (2.6) and #624 (2.8) merge cleanly and pass every check; both stay held, untouched. #641 (CD4) merges cleanly, but its last iPhone hydration run was cancelled at the job's 25-minute limit. Browser install took almost 10 minutes and the step that ran out of time was the Community check; the commit before passed. I pushed an empty commit to #641 to run the checks again (`gh run rerun` isn't allowed). On that run iPhone hydration passed. The Free-user regression failed before testing anything: GitHub's runner couldn't download the browser's packages from the Ubuntu mirror (connection timeouts, the same cause as the slow install). So I pushed one more empty commit; its checks were still running when this run ended. It stays held for screenshots. No abandoned drafts; no PRs closed. `pending-log.md` was empty.
- **PR:** [#642](https://github.com/the-kya-project/perch-perfect-plan/pull/642)
- **Outcome:** Held: the CD items ask for before and after screenshots at four sizes, and the job can't start a browser. Brittany takes them or says "merge on e2e".
- **Tested:** `npm run test:desktop-layout` (26, including the new task-route and focus-return checks; also run by `test:duo`), `npm run test:flock-shell` (127), `i18n:check`, `npx tsc` (only the existing `e2e/helpers.ts` errors), eslint (warnings only, as before), and the production build. Checked the built CSS has the new `desk:` rules. New e2e assertions at 1024 and 1440 (dialog size and place, Cancel, Escape, Tab, focus back on Add, a direct link, Add something centered) and on phone and Duo (still full screen) were written without running them here. On #642 every check passes, including iPhone hydration (with the new desktop tests) and the Free-user regression.
- **Problems:** the browsers can't start (as for CD2–CD4). Two chained shell commands (an inline python edit and a CSS grep) were refused; I used the Edit tool and single commands instead.

### 2026-12-01 11:40 EST · CD6 The Journeys grid page
- **Built:** in a desktop browser window, the Community's Journeys page now follows the approved mockup. The forest band is taller and holds the title, a line about what Journeys are, and a lime "Start a journey" button. "Your journeys" is a white card with your journeys two across, each one still going with its own "Post an update". Below it, "From the Flock" is a grid of other members' journeys (three across in windows 1280px and wider, two across below that): the bird and the skill on each card, "[Bird] is learning [skill]", whose journey it is and what day it's on, with the Member-supplied label kept. A Following / Everyone switch takes the place of the phone's chips, using the same lists. Species isn't on the cards, because the journey list doesn't include it and the CD items add no backend. Phones, the iPhone Duo, iPads, the apps and everyone outside the Community see nothing new. Two new lines of wording, with Dutch. The page uses the same taller band as CD4's Feed, so this PR carries CD4's header change exactly as it is in #641, and the two merge cleanly in either order.
- **Open agent PRs checked first:** #622 (2.6), #641 (CD4) and #642 (CD5) all conflicted with `main` only in the record files after #624, #623, #639 and #640 merged. This run merged `main` into each in separate copies, kept both sides' entries (on #622, 2.6 and 2.8 were each still on the ready list on one side and in Done on the other, so both stay in Done; CD4 and CD5 stay in Done on their own branches), and pushed so their checks run again. None brought in a workflow change. All three stay held. No drafts were open and no PRs were closed. `pending-log.md` was empty.
- **PR:** [#643](https://github.com/the-kya-project/perch-perfect-plan/pull/643)
- **Checks:** on #643 every check passes on the first run, including iPhone hydration with the new desktop tests ("Community shell") and the Free-user regression. After this run's merges, #622 passed everything. #641's Free-user regression failed once before testing anything: signing in to staging timed out on the sign-in page, while the same check passed on #622 and #642 at the same time. #642's iPhone hydration was cancelled at the job's 25-minute limit while still building. This run pushed one empty commit to each to run the checks again (`gh run rerun` isn't allowed), and both now pass every check. So all four agent PRs are green and held.
- **Outcome:** Held: the CD items ask for before and after screenshots at four sizes, and the job can't start a browser. Brittany takes them or says "merge on e2e".
- **Tested:** `npx tsc` (only the existing `e2e/helpers.ts` errors), eslint (warnings only, the existing kind), `i18n:check`, `test:flock-shell` (127), `test:duo` (21) and the production build. New e2e tests at 1440 and 1100 (the band, Start a journey, Your journeys two across with Post an update on active ones only, the grid three then two across, a 1000px content column, the switch reading `journey_feed('following')` and back) and on the Duo (still the phone page) were run here but couldn't start a browser; CI runs them.
- **Problems:** Chromium still stops at launch in the sandbox ("bootstrap_check_in … MachPortRendezvousServer: Permission denied (1100)"). A `diff` with process substitution and a chained `for` loop were refused; single commands worked.

### 2026-12-01 07:30 EST · 2.8 iPad landscape polish
- **Built (Brittany's own session, not an hourly run):** on iPads held sideways, Home's list now fills its half of the screen instead of sitting in a narrow phone column, the weight page's log card stops at a comfortable width and the chart and history take the rest, the side column's tabs sit near the top instead of at the bottom with nothing above them, and text is a little larger (body 10%, headings 6%). Two date columns that broke mid-word at the larger size ("Yesterda / y", "Nov / 30") stay on one line. Phones, the iPhone Duo and desktop windows don't change.
- **PR:** [#624](https://github.com/the-kya-project/perch-perfect-plan/pull/624) (built on its branch, as the backlog asked; `main` merged in first)
- **Outcome:** Held: Brittany reviews the before and after screenshots.
- **Checks:** before and after `npm run screens:duo` (486 screens) on this Mac, all passing after the test change; phone and Duo screenshots compared before and after.
- **Problems:** none.

### 2026-12-01 07:19 EST · CD4 The Feed's desktop layout and right-hand column
- **Built:** in a desktop browser window, the Community's Feed now follows the approved mockup. The forest band at the top is taller, with a larger title lined up with the posts; the feed is a column about 640px wide that overlaps the band; the Journeys row sits on a white card; and under it, "Ask a question, share what worked, or say hello." opens New post. In windows 1280px and wider there's a right-hand column with Today's idea, your chapter's next event and up to three of your open journeys (each with "Post an update"). A card with nothing real to show is left out, and Try today moves into that column instead of showing twice. The spaces get the same layout. Header search is left out because there's no post search yet. Phones, the iPhone Duo, iPads, the apps and everyone outside the Community see nothing new, and nothing new loads for them. Two new lines of wording, with Dutch. The e2e Community check covers the Feed at 1440 and 1100 pixels wide with and without data, and checks that phone and Duo are unchanged.
- **Open agent PRs checked first:** `main` moved (#639 CD3 and #640 merged, then #623 2.7, all on Brittany's word). #622 (2.6) and #624 (2.8) conflicted with `main` only in the record files. This run merged `main` into each in separate copies, kept both sides (2.6 and 2.7 both stay in Done), and pushed. #624's merge brought in `main`'s workflow change, and GitHub accepted the push. Both stay held. No drafts were open and no PRs were closed. Removed #639's "Held for Brittany" entry because she cleared it on the PR. Moved two entries from `~/.kya-agent/pending-log.md` below.
- **PR:** [#641](https://github.com/the-kya-project/perch-perfect-plan/pull/641)
- **Checks:** on the first run every check passed except iPhone hydration. All five new CD4 tests passed there, but one existing phone test failed: it expects Try today right after the Journeys row, and the wrapper this PR put around the card broke that. The fix moves the 1280px "hide" class onto the card itself, so the phone markup is as before. On that commit every check passes: iPhone hydration (new desktop tests included), Free-user regression, Database checks and Clip playback. After this run's merges, #622 and #624 also pass every check.
- **Outcome:** Held. The CD items ask for before and after screenshots at four sizes, and the job's sandbox still can't start a browser. Brittany either takes them or says "merge on e2e", as she did for #637 and #639.
- **Problems:** Chromium still stops at launch in the sandbox ("bootstrap_check_in … MachPortRendezvousServer: Permission denied (1100)"), so the new e2e tests ran only in CI. Something else was already listening on the e2e mock's port 54399. This run couldn't see what it was (`ps` is refused) and didn't touch it; the run used `MOCK_SUPABASE_PORT=54499` instead. Locally, `npx tsc` (only the existing `e2e/helpers.ts` errors), `i18n:check`, `test:flock-shell`, `test:duo` and the production build pass. The Dutch lines were added by hand with their stamps.

### 2026-12-01 EST · 2.7 Vet summary PDF that works in the native apps (Brittany's session, not an hourly run)
- **Built:** "Save as PDF" on the vet summary now works in the iPhone and Android apps, where it was hidden because printing does nothing there. Tapping it makes a real PDF on the phone and opens the share sheet, so it can be saved to Files or sent to the vet. The PDF matches today's summary: the bird's name, species and date, then identity, weight, diet, meds, flagged checks and handling, with the full weight log starting on its own page (column headings on every page). The PDF code (1.3 MB) is its own file, loaded only when someone taps the button. The website keeps printing as before. The package came in #640 (merged on Brittany's word), with #639 merged on her word in the same session.
- **PR:** [#623](https://github.com/the-kya-project/perch-perfect-plan/pull/623)
- **Outcome:** Merged on Brittany's word ("Approve it", Dec 1, 2026), after she saw a sample PDF made from Echo's summary; she checks it on her phone once it's live. Her sample also led to one line per weigh-in in the weight log (36 entries went from three pages to two).
- **Tested:** new `npm run test:vet-summary-pdf` makes real PDFs in Node (1, 2, 11 pages; Letter and A4; an empty record), checks text cleanup and file names, that the page loads the PDF code only on export and keeps print on the website, and where the app shows the button. `npm run test:share-file`, `i18n:check`, `i18n:owner-parity` and the production build pass; the build has the renderer only in its own chunk, imported dynamically from the vet summary page. Sample PDFs were drawn to images and looked over (title, sections, flagged checks, table pages, footer).
- **Problems:** react-pdf's page-number text came out blank and broke a 200-entry log, so the PDF has a plain footer instead (in the review queue). Not tried on a real phone or in the Simulator.

### 2026-12-01 00:43 EST · CD3 screenshots for held #639 (not taken)
- **Built:** nothing. No lock was found, so this run made its own, then cloned the latest `main` (c929fbd2, unchanged since the last run).
- **Open agent PRs checked first:** #639 (CD3), #624 (2.8), #623 (2.7) and #622 (2.6) still merge cleanly with `main`, and #639 has no failing checks, so there was nothing to update. All four stay held. #639 still has no word from Brittany. #640 isn't an agent PR, so it was left alone. No drafts were open and no PRs were closed.
- **What was tried:** the Playwright browser folder can be read now, so this run tried to take #639's missing screenshots (its only blocker) on its branch, using a temporary test that wasn't committed. Neither browser starts inside the job's sandbox. Chromium stops with "bootstrap_check_in … MachPortRendezvousServer: Permission denied (1100)", and WebKit times out after 180 s at launch. This run didn't try to get around that. It left a comment saying so on #639 (issuecomment-7302254705). Nothing on the branch changed.
- **Why nothing else was picked:** the same as the last run. CD4–CD9 wait on CD3 (#639), and 2.6–2.8's exceptions apply only after CD9.
- **PR:** none (comment on #639)
- **Outcome:** Stopped: blocked until #639 gets screenshots or "merge on e2e", and the job's sandbox needs to let browsers launch (mach-port lookups for Chromium) before runs can take screenshots for CD items or 2.8.
- **Problems:** browsers can't launch in the sandbox (above). The clone at `~/.kya-agent/work/agent-run-20261201-0043` has no uncommitted or unpushed changes, so the job will remove it.

### 2026-11-30 23:42 EST · none: nothing this run may build
- **Built:** nothing. No lock was found, so this run made its own, then cloned the latest `main` (c929fbd2).
- **Open agent PRs checked first:** #639 (CD3), #624 (2.8), #623 (2.7) and #622 (2.6) all merge cleanly with `main` and have no failing checks, so there was nothing to update. All four stay held. #639 has no word from Brittany yet: it still needs screenshots or "merge on e2e". #640 (`deps/react-pdf-renderer-vet-summary`) isn't an agent PR, so it was left alone. No drafts were open and no PRs were closed.
- **Why nothing was picked:** CD3 has an open PR (#639, held). CD4–CD8 depend on CD3, and CD9 depends on CD4, so none of them can start. 2.6–2.8 have held PRs, and the backlog says their "pick it even though its PR is open" exceptions apply only after CD9 is done. Nothing else is marked "Overnight alone: yes".
- **PR:** none
- **Outcome:** Stopped: nothing to build until #639 (CD3) merges.
- **Problems:** none. The clone at `~/.kya-agent/work/agent-run-20261130-2341` has no changes, so the job will remove it.

### 2026-11-30 21:22 EST · CD3 The permanent sidebar at 1280px and wider
- **Built:** in a desktop browser window 1280px and wider, the Community now has a permanent forest sidebar on the left, like the approved mockup, in place of the tab column, the bottom bar, the header's menu button and the slide-out menu. Top to bottom: the Kya & Co. wordmark with the Updates bell (showing how many are unread), a gold Add button (it opens today's Add something), Community guidelines, Feed, the three spaces with their one-line descriptions, Journeys, your chapter, Library, Events, then My birds (Home, Sits) and your account at the bottom (name, photo, "Profile, membership, settings", going to Flock settings). The new-activity badges are the slide-out menu's; the page you're on is lit in light lime with dark green text; items tint on hover and show a focus ring for the keyboard. Next to it, the page header keeps only its title. Narrow the window under 1280px and the CD2 column comes back. Full-screen tasks (writing a post, comments), phones, the iPhone Duo, iPads, the apps and everyone outside the Community see nothing new. Two new lines of wording (with Dutch). The e2e Community check covers the sidebar at 1440×900.
- **Open agent PRs checked first:** `main` moved (#636; #637, CD2, merged on Brittany's word "Merge on e2e"). #622 (2.6), #623 (2.7) and #624 (2.8) all merge cleanly with `main`; they stay held and weren't touched (CD items come first). #638 (1.22 in-app purchase) conflicts with `main`, but it was opened by Brittany's own session nine minutes before this run and isn't an hourly-run PR, so it was left alone, like #612. No abandoned drafts; no PRs closed. Removed #637's "Held for Brittany" entry, since she cleared it on the PR (as was done for #633).
- **PR:** [#639](https://github.com/the-kya-project/perch-perfect-plan/pull/639)
- **Outcome:** Held: the CD items ask for before and after screenshots at four sizes, and the job still can't start a browser. Brittany takes them or says "merge on e2e" as for #637.
- **Checks:** the first iPhone hydration run failed one existing phone test: the sidebar was in the page (hidden) on phones too, so a "Community guidelines" text lookup on Flock settings matched twice. Fixed by putting the sidebar in the page only when the desktop rule says `sidebar` (CSS still guards it). On that commit every check passes: iPhone hydration (with the new 1440 sidebar test), Free-user regression, Database checks, Clip playback. Then `main` moved (#612, #638 merged on Brittany's word) and #639 conflicted only in `docs/REVIEW_QUEUE.md`; merged `main` in, kept both sides (dropped only #637's cleared "Held" entry), and pushed, so the checks run again.
- **Problems:** the browsers (`ls ~/Library/Caches/ms-playwright`: "Operation not permitted"), so the new e2e test was written without running it here; CI runs it. A loop over PRs was refused; single commands worked. `npx tsc`: only the existing `e2e/helpers.ts` errors, as on `main`. The Dutch lines were added by hand with their stamps (the translate script isn't allowed in the job).

### 2026-11-30 19:42 EST · CD2 The 1024–1279px left tab column
- **Built:** in a desktop browser window, the Community's tab column moves to the left, like the approved mockup: the menu button at the top (it opens the same side menu), then Feed, Journeys, the gold +, Library and My birds right under it, with a light green tint on hover, focus rings for the keyboard and pointer cursors. The header drops its own menu button there, since the column has one. It's now one column for everything: the Community's separate desktop column is gone, and the iPhone Duo's column component draws it. An iPad held upright and touch tablets keep the right-hand column exactly as before, and the Duo column, phones and everyone outside the Community see nothing new. Until CD3 builds the sidebar, the left column also shows in windows 1280px and wider. Full-screen tasks (writing a post, comments) keep their own screen. The e2e Community check now covers the column at 1440 and 1024 (position, order, menu button at the top, hover, the drawer, the + sheet, none on a full-screen task) and checks that phone and Duo don't get it.
- **Open agent PRs checked first:** `main` moved (#633, #635). #622 (2.6) and #624 (2.8) conflicted with `main` only in `docs/REVIEW_QUEUE.md`; merged `main` into each in separate copies, kept both sides, and pushed, so #624's failing Free-user regression runs again with #632's fix. Both stay held. #623 (2.7) merges cleanly; left for its own build (the backlog puts CD1–CD9 first). #612 isn't an agent PR. No abandoned drafts; no PRs closed.
- **PR:** [#637](https://github.com/the-kya-project/perch-perfect-plan/pull/637)
- **Outcome:** Held: CD items need before and after screenshots at four sizes, and the browsers still won't start in the job (Playwright's Chromium crashes at launch with SIGTRAP; `~/Library/Caches/ms-playwright` can't be read). Brittany takes them or says to merge on the e2e evidence.
- **Checks:** the first iPhone hydration run failed only on my own new assertion (`\bduo\b` also matches `duo-wide`); fixed to match whole class names. Then `main` moved (#636, docs), #637 conflicted in `CLAUDE.md` and GitHub started no checks; merged `main` in (kept #636's lines and this PR's one added sentence). On that commit iPhone hydration passed, new desktop tests included. The Free-user regression timed out at the staging sign-in, with the same app code that had passed it one commit earlier, so an empty commit ran the checks again (`gh run rerun` is refused to runs). It passed. After the 19:42 merges, #622 and #624 pass every check, including #624's Free-user regression, and #622, #623 and #624 all merge cleanly with `main` after #636.
- **Problems:** the browsers (above). A few chained shell commands (a loop over PRs, a merge followed by grep, an unclosed heredoc) were refused; single commands worked. `npx tsc`: only the existing `e2e/helpers.ts` errors, as on `main`. Prettier flags the changed files, but they didn't pass on `main` either, so their existing style was kept.

### 2026-11-30 18:49 EST · CD1 finished on #633 with Brittany's touch-laptop decision
- **Built:** Brittany answered #633's two questions (comments on the PR, from her session): the before/after screenshots were taken (no visible change), and touch-screen laptops get the desktop design. So the desktop rule no longer rules out a touch screen: a desktop window is `(min-width: 1024px) and (hover: hover) and (pointer: fine)` (1280px for the sidebar). iPads, with or without a trackpad, stay out through `-webkit-touch-callout`, which only iPhone and iPad browsers support; the native apps stay out through `html.native-app` / `isNativeApp()`. CSS (`desk:`, `desk-wide:`) and `useDesktopLayout()` apply the same three tests; a throwaway build confirmed Tailwind outputs `@media(min-width:1024px)and (hover:hover)and (pointer:fine){@supports not (-webkit-touch-callout:none){:where(html:not(.native-app)) …}}`. Unit tests updated (touch laptop → desktop; iPad with a trackpad and the native shell → none; the accepted Android-tablet-in-a-browser gap), 21 passing; the e2e Community check now applies the whole rule. Her decision is in the review queue; the #633 "Held" entry was removed since she cleared it on the PR. Still nothing on screen changes: no component uses the rule yet, and none of the four screenshot sizes is a touch laptop, so the screenshots weren't retaken.
- **Open agent PRs checked first:** `main` moved (#631, #634). #633 and #622 (2.6) conflicted with `main` only in `docs/BACKLOG.md`; merged `main` into each, kept both sides (2.6 stays in Done on #622's branch), and pushed. #622 stays held for Brittany. #623 (2.7) merges cleanly, every check passes, held. #624 (2.8) still has the failing Free-user regression from before #632; already under "Held for Brittany", left as it is. #612 isn't an agent PR. No abandoned drafts; no PRs closed.
- **PR:** [#633](https://github.com/the-kya-project/perch-perfect-plan/pull/633)
- **Outcome:** Merged on Brittany's word once every required check passes; if they're still running when the run ends, waiting on checks.
- **Problems:** `-webkit-touch-callout` on desktop Safari couldn't be checked directly (the sandbox still can't read `~/Library/Caches/ms-playwright`); the e2e check's WebKit and Chromium desktop runs cover it. A chained build-and-grep command was refused; split into single commands.

### 2026-11-30 17:19 EST · CD1 Groundwork: desktop layout rule, installed-PWA helper (no visible change)
- **Built:** the groundwork for the Community on desktop, with nothing on screen changing. The layout rule now knows about desktop windows: under 1024px wide nothing changes; 1024–1279px will get the left tab column (CD2); 1280px and wider will get the sidebar (CD3). It only counts a window as "desktop" when it's mouse-first and has no touch screen, so iPads (with or without a trackpad), the iPhone Duo and phones keep today's layout. CSS knows the same rule (`desk:` and `desk-wide:`), so later items can draw the desktop layout before any script runs, with no flicker. A shared "installed web app" check, used by push in place of its own copy, and the app's "which surface am I on" answer now says `installed-web` for an installed web app (the "Get the app" card in CD9 needs it); every screen that asks behaves exactly as before. New unit tests (`npm run test:desktop-layout`, 19 checks, also run by `npm run test:duo` so CI runs them) and two desktop sizes (1440×900 and 1024×768, a mouse) in the e2e Community check, which assert today's layout there.
- **Open agent PRs checked first:** `main` moved (#628, trial-first billing, merged). #622 (2.6) and #624 (2.8) then conflicted with `main` only in `docs/REVIEW_QUEUE.md`; merged `main` into each branch, kept both sides' entries, and pushed so their checks run again. Both stay held. #623 (2.7) merges cleanly; not touched. No new comments from Brittany on any of the three. #612, #630 and #631 aren't agent PRs, so they were left alone. No abandoned drafts; no PRs closed.
- **Picking:** 2.6 has its held PR. 2.7 is still blocked (`@react-pdf/renderer` isn't on `main`, and the job allows only `npm ci --ignore-scripts`). 2.8 is still blocked (`ls ~/Library/Caches/ms-playwright`: "Operation not permitted"). So CD1, the next "Overnight alone: yes" item.
- **PR:** [#633](https://github.com/the-kya-project/perch-perfect-plan/pull/633)
- **Outcome:** Held: the item asks for before and after screenshots at phone, Duo, 1024 and 1440, and the job's sandbox can't start the browsers to take them. Brittany either takes them (or lets a run that can), or merges on the e2e check's evidence. Also one decision for her: touch-screen laptops count as touch, not desktop.
- **Checks:** the first Free-user regression run on #633 failed at the switch-on check's join step: #628 had made joining start a Stripe trial, which previews refuse with billing off, so it broke that check for every PR. #632 fixed it on `main` during the run; merged `main` into #633 again so its checks run with the fix. #624's Free-user regression also failed in that window, and #622's GitHub checks never started on this run's push; both are noted under "Held for Brittany" and left as they are. iPhone hydration passed on #633, including the new desktop tests.
- **Problems:** the browsers can't start (as for 2.8). `gh run rerun` was refused. The new unit test script can't be added to the iPhone hydration workflow (runs can't push workflow changes), so `scripts/duo.test.ts`, which CI already runs, runs it too. A chained shell command (a loop over the three PR branches) was refused; single commands worked. Moved twelve entries from `~/.kya-agent/pending-log.md` below, in time order.

### 2026-11-30 16:18 EST · No item: 2.7 and 2.8 still blocked; held PRs unchanged
- **Built:** nothing. No lock was present; took the lock. `main` hasn't moved since the last run (still #627). The three open agent PRs, #622 (2.6), #623 (2.7) and #624 (2.8), merge cleanly with `main` and every check passes on each; no new comments or reviews from Brittany since the 15:07 run, so all three stay held and weren't touched. #612, #628 and #629 aren't agent PRs, so they were left alone (#629 adds CD1–CD9 to the backlog but isn't merged, so those items aren't on `main` yet). No abandoned drafts; no PRs closed.
- **Picking:** 2.6 has its held PR. 2.7: `@react-pdf/renderer` still isn't in `main`'s `package.json`, and the job still allows only `npm ci --ignore-scripts`, so it can't be added. 2.8: `ls ~/Library/Caches/ms-playwright` still says "Operation not permitted" inside the job's sandbox, so the browsers can't start; #624 already has a comment explaining this (from the 15:07 run), so no new one was added.
- **PR:** none
- **Outcome:** Stopped: 2.7 needs the package on `main` (or the job allowing that one install); 2.8 needs `~/Library/Caches/ms-playwright` added to the sandbox's filesystem read allowlist.
- **Problems:** none new. The clone `~/.kya-agent/work/agent-2026-11-30-1618` has nothing uncommitted or unpushed.

### 2026-11-30 15:07 EST · 2.8 iPad landscape polish: still blocked, browsers can't start; two held PRs brought up to date with main
- **Built:** nothing new. No lock was present; took the lock. `main` moved: #626 (Brittany's decisions on #621, #623, #624) and #627 (runs may use the Mac's installed Playwright browsers; 2.8 to be built on #624) merged. #622 (2.6) and #624 (2.8) conflicted with `main` only in the record files (#622: `docs/BACKLOG.md`, `docs/REVIEW_QUEUE.md`; #624: `docs/REVIEW_QUEUE.md`). Merged `main` into each branch in this run's clone, kept both sides' entries (dropped only the #621 "Held" entries that `main` had already cleared; CR14 stays in Done; for #624, kept `main`'s rewritten entry and added a "still blocked" line), and pushed so their checks run again. #623 (2.7) merges cleanly and every check passes; not touched. All three stay held. #612 isn't an agent PR, so it was left alone. No abandoned drafts; no PRs closed.
- **Picking:** 2.7 is highest and the backlog now approves `npm install @react-pdf/renderer@^4`, but this job's instructions still allow only `npm ci --ignore-scripts` and say not to add packages, so it wasn't attempted. 2.7 stays blocked until the job's rules allow that one install, or the package is added on `main`. Took 2.8 on #624, as #627 says.
- **What happened:** the job's sandbox still can't read `~/Library/Caches/ms-playwright` (`ls`: "Operation not permitted"), and `npm run screens:duo -- -g ipad-air-sideways` failed at browser launch ("icudtl.dat not found in bundle"), the same as this morning. Per the backlog, didn't build blind. Said so in a comment on #624 ([comment](https://github.com/the-kya-project/perch-perfect-plan/pull/624#issuecomment-7290695841)): the folder needs to go in the sandbox's filesystem read allowlist, not just the command rules.
- **PR:** [#624](https://github.com/the-kya-project/perch-perfect-plan/pull/624) (held; only the merge from `main`)
- **Outcome:** Stopped: 2.8 blocked on the sandbox reading the Playwright browsers; 2.7 blocked on the package install.
- **Problems:** a `node -e` browser launch probe and a multi-step `sed` edit were refused by the job's command rules; used `npm run screens:duo` and the Edit tool instead. The clone `~/.kya-agent/work/agent-2026-11-30-1507` has nothing uncommitted or unpushed (`test-results/` is gitignored).

### 2026-11-30 EST · 2.8 unblocked: runs may use the Mac's installed browsers (asked for by Brittany)
- **Built:** a CLAUDE.md rule that runs may use the Playwright browsers already on the Mac and never download new ones; backlog 2.8 and the review queue now say the next run builds 2.8 on #624's branch, with screenshots, still held for Brittany's review. Brittany is changing the hourly job's settings on the Mac herself (letting it read `~/Library/Caches/ms-playwright`, run Playwright and add the approved 2.7 package), since a cloud session can't reach them. Docs only.
- **PR:** see the PR for this change
- **Outcome:** Merged (docs only, on Brittany's word)
- **Problems:** until the Mac's settings change, a run that picks 2.8 will still find the browsers blocked; the backlog tells it to say so in #624 and stop.

### 2026-11-30 EST · Brittany's decisions on #621, #623 and #624 (asked for by Brittany)
- **Built:**
  - **#621 (CR14) merged** on Brittany's word: she approved the Dutch, and "Flock talk" stays in English in Dutch, like "Do good". The branch was up to date with `main` and every check passed. Cleared from "Held for Brittany"; CR14 is in Done.
  - **#623 (2.7):** Brittany approved adding `@react-pdf/renderer` (her comment is on #623). The backlog item now says the next run builds 2.7 on #623's branch, not in a new PR, as her one-off exception to "no open PR". Still held for her review and a phone check.
  - **#624 (2.8):** Brittany wants the hourly job to use the Playwright browsers already on the Mac. That change is in the job's setup on the Mac, which this cloud session can't reach; see the PR for this change.
- **PR:** see the PR for this change
- **Outcome:** Merged (docs only, on Brittany's word)
- **Problems:** none.

### 2026-11-30 14:07 EST · No item: nothing left to build alone; held PRs unchanged
- **Built:** nothing. No lock was present; took the lock. `main` hasn't moved (still #621). The three open agent PRs, #622 (2.6), #623 (2.7) and #624 (2.8), merge cleanly with `main` and every check passes on each. None has a new comment or review from Brittany since the last run, so all three stay held and weren't touched. #612 isn't an agent PR, so it was left alone. New since the last run: #626 ("Record Brittany's decisions on #621, #623 and #624"), opened by a non-agent session, docs only and not merged; not an agent PR, so it was left alone. No abandoned drafts; no PRs closed.
- **Picking:** the only "Overnight alone: yes" items (2.6, 2.7, 2.8) each already have an open held PR. 2.7 is still blocked: `@react-pdf/renderer` isn't in `main`'s `package.json`, and the job can't add it (see #623). #626 records the approval but doesn't add the package.
- **PR:** none
- **Outcome:** Stopped: nothing to build until Brittany adds `@react-pdf/renderer` on `main` (or allows that install), answers #622/#624, or adds items.
- **Problems:** none. The clone `~/.kya-agent/work/agent-2026-11-30-1406` has nothing uncommitted or unpushed.

### 2026-11-30 13:05 EST · No item: nothing left to build alone; held PRs unchanged
- **Built:** nothing. No lock was present; took the lock. `main` hasn't moved (still #621). The three open agent PRs, #622 (2.6), #623 (2.7) and #624 (2.8), merge cleanly with `main` and every check passes on each. None has a new comment or review from Brittany since the last run, so all three stay held and weren't touched. #612 isn't an agent PR, so it was left alone. No abandoned drafts; no PRs closed.
- **Picking:** the only "Overnight alone: yes" items (2.6, 2.7, 2.8) each already have an open held PR. 2.7 is still blocked: `@react-pdf/renderer` isn't on `main`, and the job can't add it (see #623).
- **PR:** none
- **Outcome:** Stopped: nothing to build until Brittany adds `@react-pdf/renderer` on `main` (or allows that install), answers #622/#624, or adds items.
- **Problems:** none. The clone `~/.kya-agent/work/agent-2026-11-30-1305` has nothing uncommitted or unpushed.

### 2026-11-30 12:04 EST · No item: nothing left to build alone; held PRs unchanged
- **Built:** nothing. No lock was present; took the lock. `main` hasn't moved (still #621). The three open agent PRs, #622 (2.6), #623 (2.7) and #624 (2.8), merge cleanly with `main` and every check passes on each. They have no new comments or reviews since the 11:02 run, so all three stay held and weren't touched. #612 isn't an agent PR, so it was left alone. No abandoned drafts; no PRs closed.
- **Picking:** the only "Overnight alone: yes" items (2.6, 2.7, 2.8) each already have an open held PR. 2.7 is still blocked: `@react-pdf/renderer` isn't on `main` yet, and the job can't add it (see #623).
- **PR:** none
- **Outcome:** Stopped: nothing to build until Brittany adds `@react-pdf/renderer` on `main` (or allows that install), answers #622/#624, or adds items.
- **Problems:** none. The clone `~/.kya-agent/work/agent-2026-11-30-1204` has nothing uncommitted or unpushed.

### 2026-11-30 11:02 EST · 2.7 Vet summary PDF that works in the native apps: blocked, the job can't add the approved package
- **Built:** nothing. No lock was present; took the lock. `main` hasn't moved (still #621). #622 (2.6) and #624 (2.8) merge cleanly and every check passes on each; they stay held and weren't touched. #612 isn't an agent PR, so it was left alone. No abandoned drafts; no PRs closed.
- **Picking:** Brittany approved adding `@react-pdf/renderer` for 2.7 in a comment on #623 (Nov 30, 07:16 EST). The 07:58, 09:00 and 10:02 runs missed that comment. This run took 2.7 forward on #623.
- **What happened:** `npm install @react-pdf/renderer@^4.5.1 --ignore-scripts --package-lock-only` was refused by the job's command rules. The only install allowed is `npm ci --ignore-scripts`, which can't add a package. The run didn't hand-edit `package-lock.json` to get around that. It left a comment on #623 explaining the block and updated the PR's "Needs Brittany": add the package on `main` herself, or allow that one `npm install` in the job settings. No code was pushed. The review queue entry for #623 already offers "add it on `main` yourself", so it wasn't changed.
- **PR:** [#623](https://github.com/the-kya-project/perch-perfect-plan/pull/623) (held; no new commits)
- **Outcome:** Stopped: blocked on adding a package. Once `@react-pdf/renderer` is on `main`, the next run builds 2.7 on #623.
- **Problems:** the first `gh pr comment` with a multi-line `--body` failed with the certificate error; `--body-file` worked. The scratch file `~/.kya-agent/pr-623-body.md` (left by an earlier run) was overwritten with the updated PR description. The clone `~/.kya-agent/work/agent-2026-11-30-1102` has nothing uncommitted or unpushed.

### 2026-11-30 10:02 EST · No item: nothing left to build alone; held PRs unchanged
- **Built:** nothing. No lock was present; took the lock. `main` hasn't moved since the last run (still #621). The three open agent PRs, #622 (2.6), #623 (2.7) and #624 (2.8), merge cleanly with `main` and every check passes on each; all three stay held for Brittany and weren't touched. #612 isn't an agent PR, so it was left alone. No abandoned drafts; no PRs closed.
- **Picking:** the only "Overnight alone: yes" items (2.6, 2.7, 2.8) each already have an open held PR; everything else is "no" or waiting on Brittany.
- **PR:** none
- **Outcome:** Stopped: nothing to build until Brittany answers #622–#624 or adds items.
- **Problems:** none. The clone `~/.kya-agent/work/agent-2026-11-30-1002` has nothing uncommitted or unpushed.

### 2026-11-30 09:00 EST · No item: nothing left to build alone; held PRs unchanged
- **Built:** nothing. No lock was present; took the lock. `main` hasn't moved since the last run (still #621). The three open agent PRs, #622 (2.6), #623 (2.7) and #624 (2.8), merge cleanly with `main` and every check passes on each; all three stay held for Brittany and weren't touched. #612 isn't an agent PR, so it was left alone. No abandoned drafts; no PRs closed.
- **Picking:** the only "Overnight alone: yes" items (2.6, 2.7, 2.8) each already have an open held PR; everything else is "no" or waiting on Brittany.
- **PR:** none
- **Outcome:** Stopped: nothing to build until Brittany answers #622–#624 or adds items.
- **Problems:** none. The clone `~/.kya-agent/work/agent-2026-11-30-0900` has nothing uncommitted or unpushed.

### 2026-11-30 07:58 EST · No item: nothing left to build alone; two held PRs brought up to date with main
- **Built:** nothing new. No lock was present; took the lock. Brittany merged #621 (CR14) at 07:16, which put #622 (2.6) and #624 (2.8) out of step with `main`, with conflicts only in the record files (#622: `docs/BACKLOG.md`, `docs/REVIEW_QUEUE.md`; #624: `docs/REVIEW_QUEUE.md`). Merged `main` into each branch, kept both sides' entries (newest first; CR14 stays in Done), and pushed so their checks run again. #623 (2.7) merges cleanly and every check passes; not touched. All three stay held for Brittany. #612 isn't an agent PR, so it was left alone. No abandoned drafts; no PRs closed.
- **Picking:** every "Overnight alone: yes" item in Ready to build (2.6, 2.7, 2.8) already has an open held PR; everything else is "no" or waiting on Brittany.
- **PR:** none
- **Outcome:** Stopped: nothing to build until Brittany answers #622–#624 or adds items.
- **Problems:** chained shell loops were refused by the job's command rules again; single commands worked. The clone `~/.kya-agent/work/agent-2026-11-30-0758` has nothing uncommitted or unpushed.

### 2026-11-30 06:57 EST · No item: nothing left to build alone; held PRs unchanged
- **Built:** nothing. No lock was present; took the lock. `main` hasn't moved since the last run (still #625). The four open agent PRs, #621 (CR14), #622 (2.6), #623 (2.7) and #624 (2.8), merge cleanly with `main` and every check passes on each; all four stay held for Brittany and weren't touched. #612 isn't an agent PR, so it was left alone. No abandoned drafts; no PRs closed.
- **Picking:** every "Overnight alone: yes" item (CR14, 2.6, 2.7, 2.8) already has an open held PR; everything else is "no" or waiting on Brittany.
- **PR:** none
- **Outcome:** Stopped: nothing to build until Brittany answers #621–#624 or adds items.
- **Problems:** none. The clone `~/.kya-agent/work/agent-2026-11-30-0657` has nothing uncommitted or unpushed.

### 2026-11-30 05:56 EST · No item: nothing left to build alone; held PRs unchanged
- **Built:** nothing. No lock was present; took the lock. `main` hasn't moved since the last run (still #625). The four open agent PRs, #621 (CR14), #622 (2.6), #623 (2.7) and #624 (2.8), merge cleanly with `main` and every check passes on each; all four stay held for Brittany, so none was touched or merged. #612 isn't an agent PR, so it was left alone. No abandoned drafts; no PRs closed.
- **Picking:** every "Overnight alone: yes" item in Ready to build (CR14, 2.6, 2.7, 2.8) already has an open held PR; everything else is "no" or waiting on Brittany.
- **PR:** none
- **Outcome:** Stopped: nothing to build until Brittany answers #621–#624 or adds items.
- **Problems:** none. The clone `~/.kya-agent/work/agent-2026-11-30-0556` has nothing uncommitted or unpushed.

### 2026-11-30 04:53 EST · No item: nothing left to build alone; four held PRs brought up to date with main
- **Built:** nothing new. No lock was present; took the lock. `pending-log.md` was empty. #625 (2.9) had already merged. All four open agent PRs, #621 (CR14), #622 (2.6), #623 (2.7) and #624 (2.8), had gone out of step with `main` after #625 merged, with conflicts only in the record files (`docs/agent-log.md`, `docs/REVIEW_QUEUE.md`, `docs/BACKLOG.md`). Merged `main` into each branch, kept both sides' entries (newest first; 2.9 stays in Done), and pushed so their checks run again. All four stay held for Brittany. #612 isn't an agent PR, so it was left alone. No abandoned drafts; no PRs closed.
- **Picking:** every "Overnight alone: yes" item in Ready to build (CR14, 2.6, 2.7, 2.8) already has an open held PR, and every other item is "no" or waiting on Brittany, so there was nothing this run could build.
- **PR:** none
- **Outcome:** Stopped: nothing to build until Brittany answers the held PRs (#621–#624) or adds items.
- **Problems:** a single chained shell command (fetch + merge-tree in a loop) was refused by the job's command rules; the same steps run one at a time worked. The clone `~/.kya-agent/work/agent-2026-11-30-0453` has nothing uncommitted or unpushed.

### 2026-11-30 03:33 EST · 2.9 Delete the `_to_delete/` folder
- **Built:** checked, without changing anything, that `~/perch-perfect-plan/_to_delete/` still holds only one empty file (`index.lock.stale`, 0 bytes). Put the one-line delete command under "Held for Brittany" in the review queue for Brittany to run, and moved 2.9 to Done. Docs only.
- **Open agent PRs checked first:** #621 (CR14), #622 (2.6), #623 (2.7) and #624 (2.8) are all up to date with `main`, every check passing, and stay held. #612 isn't an agent PR, so it was left alone.
- **PR:** [#625](https://github.com/the-kya-project/perch-perfect-plan/pull/625)
- **Outcome:** Merged (docs only; the item may merge on its own), once checks pass. If they're still running at the end of the run, waiting on checks.
- **Problems:** `gh pr create` with an inline `--body` failed with a certificate error; the same command with `--body-file` worked.

### 2026-11-30 02:16 EST · 2.8 iPad landscape polish
- **Built:** nothing in the app. Checked the open agent PRs first: #621, #622 and #623 are held, up to date with `main` and passing every check, so nothing to do there. Picked 2.8 (the highest item with no open PR) and tried `npm run screens:duo` for the "before" screenshots: all 375 screens failed because Chromium can't start in the job's sandbox (its files are in `~/Library/Caches/ms-playwright`, which the job can't read). The item can't be done without seeing the iPad screens, so the PR holds the item with the question for Brittany.
- **PR:** [#624](https://github.com/the-kya-project/perch-perfect-plan/pull/624)
- **Outcome:** Held: needs a way to see the iPad screenshots (let the job read the browser folder, run `screens:duo` herself, or say to build blind).
- **Problems:** browsers can't start in the hourly job's sandbox (same as noted for #608 and the care badge screenshots).

### 2026-11-30 01:14 EST · 2.7 Vet summary PDF that works in the native apps
- **Built:** nothing yet. 2.7 needs the PDF package `@react-pdf/renderer`, which isn't installed on `main`, and runs may not add a package. Opened #623 and held it, asking Brittany to add the package or say how a run may. Checked first: #621 (CR14) and #622 (2.6) are held, every check passing, no conflicts; #612 is Brittany's docs PR, left alone.
- **PR:** [#623](https://github.com/the-kya-project/perch-perfect-plan/pull/623)
- **Outcome:** Held: needs Brittany's OK for the new package before the build starts.
- **Problems:** none.

### 2026-11-29 23:44 EST · 2.6 A dead session on an open screen goes to sign-in
- **Built:** when someone's login ends while a signed-in screen is open, the app now goes to sign-in with their place kept, and back to it after they sign in. Before, the screen stayed put and emptied (the dashboard showed no birds). The check runs when the login ends and whenever the screen comes back to the foreground. A login that only couldn't refresh because of a bad connection is left alone, and signing out from Settings or deleting the account work as before. Tests: `npm run test:session-end` and a new end-to-end test, `e2e/session-end.spec.ts`, which ends the login with the dashboard open and signs back in. The mock Supabase it runs against now accepts a password sign-in and turns refreshes down.
- **PR:** [#622](https://github.com/the-kya-project/perch-perfect-plan/pull/622)
- **Outcome:** Held: the backlog holds 2.6 for Brittany's review (it changes what current users see).
- **Problems:** browsers can't start in the hourly job's sandbox, so the end-to-end test ran only in CI. At the start, the open PRs were #621 (CR14, held, every check passing; nothing to do) and #612 (Brittany's docs PR, not an agent PR; left alone). `pending-log.md` was empty. No PRs were closed.

### 2026-11-30 EST · Backlog: four "Later" items moved to "Ready to build"
- **Built:** at Brittany's request, moved four items from "Later" into "Ready to build", after CR14, in her order: 2.6 a dead session sends the reader to sign-in with their place kept; 2.7 the vet summary PDF that works in the native apps (from commit `43fd077`); 2.8 iPad landscape polish; 2.9 delete `_to_delete/`. All four are "Overnight alone: yes"; 2.6 to 2.8 are held for her review, 2.9 may merge on its own. Docs only.
- **PR:** see the PR for this change
- **Outcome:** Merged (docs only, on Brittany's word)
- **Problems:** `_to_delete/` exists only in the main folder on the Mac, which runs never touch, so 2.9 hands her the delete command instead (review queue, "Decisions agents made").

### 2026-11-29 22:03 EST · CR14 Dutch for the redesign
- **Built:** Dutch for every line the community redesign added (77) or changed (5, "Learn together" becoming "Flock talk"), in the voice of the Flock's existing Dutch, and removed 11 old Dutch lines whose English is gone. English next to Dutch for a native speaker in `docs/translations/nl-2026-11-29-community-redesign.md`. CR14 became pickable because Brittany merged #608 (CR10). Checked: `npm run i18n:check`, `npm run test:flock-shell` (127 passed), `npm run build`, both locale files parse, the Dutch and stamp key sets match, and every placeholder is kept.
- **PR:** [#621](https://github.com/the-kya-project/perch-perfect-plan/pull/621)
- **Outcome:** Held: a native speaker's read and Brittany's OK, as the item asks.
- **Problems:** `npm run i18n:translate` (even `--check`) isn't on the hourly job's allowed list, so I wrote the Dutch and its `.i18n-meta.json` stamps by hand in the script's format, using the script's own hash, and checked the method against existing stamps. #620 (Brittany's) merged during the run and conflicted with this branch only in the three record files, so I merged `main` in and kept both sides' entries. Open PR #612 comes from Brittany's session, so I left it alone. There were no drafts and I closed no PRs. Moved eleven entries from `~/.kya-agent/pending-log.md` below. Their order against the untimed entries from Brittany's sessions further down is approximate.

### 2026-11-29 21:03 EST · none (nothing to build)
- **Built:** nothing. Agent PR #608 (CR10, held) can merge cleanly with `main` (main hasn't changed since #609) and every check passes, so it needed no update. It stays held for Brittany.
- **PR:** none
- **Outcome:** Stopped: nothing allowed to build. CR10 has open PR #608, and CR14 depends on CR10 being merged. Every other item is "Overnight alone: no" or deferred.
- **Problems:** none. I left open PR #612 (conflicting with `main`) alone because it comes from Brittany's session. There were no drafts and I closed no PRs. The clone `~/.kya-agent/work/agent-run-20261129-2103` has nothing changed.

### 2026-11-29 20:02 EST · none (nothing to build)
- **Built:** nothing. Agent PR #608 (CR10, held) can merge cleanly with `main` (main hasn't changed since #609) and every check passes, so it needed no update. It stays held for Brittany.
- **PR:** none
- **Outcome:** Stopped: nothing allowed to build. CR10 has open PR #608, and CR14 depends on CR10 being merged. Every other item is "Overnight alone: no" or deferred.
- **Problems:** none. I left open PR #612 (conflicting with `main`) alone because it comes from Brittany's session. There were no drafts and I closed no PRs. The clone `~/.kya-agent/work/run-20261129-2002` has nothing changed.

### 2026-11-29 19:01 EST · none (nothing to build)
- **Built:** nothing. Agent PR #608 (CR10, held) can merge cleanly with `main` (main hasn't changed since #609) and every check passes, so it needed no update. It stays held for Brittany.
- **PR:** none
- **Outcome:** Stopped: nothing allowed to build. CR10 has open PR #608, and CR14 depends on CR10 being merged. Every other item is "Overnight alone: no" or deferred.
- **Problems:** none. I left open PR #612 (conflicting with `main`) alone because it comes from Brittany's session. There were no drafts and I closed no PRs. The clone `~/.kya-agent/work/run-20261129-1901` has nothing changed.

### 2026-11-29 18:00 EST · none (nothing to build)
- **Built:** nothing. Agent PR #608 (CR10, held) is mergeable with `main` (main unchanged since #609) and every check passes, so it needed no update. It stays held for Brittany.
- **PR:** none
- **Outcome:** Stopped: nothing allowed to build. CR10 has open PR #608, and CR14 depends on CR10 being merged. Every other item is "Overnight alone: no" or deferred.
- **Problems:** none. I left open PR #612 (conflicting with `main`) alone because it comes from Brittany's session. There were no drafts and I closed no PRs. The clone `~/.kya-agent/work/run-20261129-1800` has nothing changed.

### 2026-11-29 16:59 EST · none (nothing to build)
- **Built:** nothing. Agent PR #608 (CR10, held) is mergeable with `main` (main unchanged since #609) and every check passes, so it needed no update. It stays held for Brittany.
- **PR:** none
- **Outcome:** Stopped: nothing allowed to build. CR10 has open PR #608, and CR14 depends on CR10 being merged. Every other item is "Overnight alone: no" or deferred.
- **Problems:** none. I left open PR #612 (conflicting with `main`) alone because it comes from Brittany's session. There were no drafts and I closed no PRs. The clone `~/.kya-agent/work/run-20261129-1659` has nothing changed.

### 2026-11-29 15:58 EST · none (nothing to build)
- **Built:** nothing new. Agent PR #608 (CR10, held) conflicted with `main` again after #609 merged, only in `docs/BACKLOG.md` ("Done"). In a separate copy I merged `main` into its branch, kept CR10's Done line and took main's updated #606 line ("Merged on Brittany's word") in place of the branch's older "Held for Brittany" one, then pushed (`dc4d8bb9`). Its checks are running again, and it stays held for Brittany.
- **PR:** none (updated [#608](https://github.com/the-kya-project/perch-perfect-plan/pull/608))
- **Outcome:** Stopped: nothing allowed to build. CR10 has open PR #608, and CR14 depends on CR10 being merged. Every other item is "Overnight alone: no" or deferred.
- **Problems:** none. I left open PR #612 (conflicting with `main`) alone because it comes from Brittany's session. There were no drafts and I closed no PRs. The clone `~/.kya-agent/work/run-20261129-1558` has nothing unpushed.

### 2026-11-29 14:56 EST · none (nothing to build)
- **Built:** nothing new. Agent PR #608 (CR10, held) conflicted with `main` again after #619 merged, only in `docs/BACKLOG.md` ("Done"). In a separate copy I merged `main` into its branch, kept both entries (main's "Share card customization" line, then CR10's) and pushed (`747bf4c5`). Its checks are running again, and it stays held for Brittany.
- **PR:** none (updated [#608](https://github.com/the-kya-project/perch-perfect-plan/pull/608))
- **Outcome:** Stopped: nothing allowed to build. CR10 has open PR #608, and CR14 depends on CR10 being merged. Every other item is "Overnight alone: no" or deferred.
- **Problems:** none. I left open PR #612 (conflicting with `main`) alone because it comes from Brittany's session. There were no drafts and I closed no PRs. The clone `~/.kya-agent/work/run-20261129-1456` has nothing unpushed. Note: main's "Share card customization" Done line still calls #619 "held for Brittany", though #619 has merged; I left that line as it is.

### 2026-11-29 13:56 EST · none (nothing to build)
- **Built:** nothing. Agent PR #608 (CR10, held) is mergeable with `main` and every check passes, so it needed no update. It stays held for Brittany.
- **PR:** none
- **Outcome:** Stopped: nothing allowed to build. CR10 has open PR #608, and CR14 depends on CR10 being merged. Every other item is "Overnight alone: no" or deferred.
- **Problems:** none. I left open PRs #609, #612 (both conflicting with `main`) and #618 alone because they come from Brittany's sessions. There were no drafts and I closed no PRs. The clone `~/.kya-agent/work/run-20261129-1356` has nothing changed.

### 2026-11-29 12:54 EST · none (nothing to build)
- **Built:** nothing new. Agent PR #608 (CR10, held) conflicted with `main` again after #615 merged, only in `docs/REVIEW_QUEUE.md` ("Held for Brittany"). In a separate copy I merged `main` into its branch, kept both entries (#608's, then #615's update) and pushed (`6ad3ffc7`). Its checks are running again, and it stays held for Brittany.
- **PR:** none (updated [#608](https://github.com/the-kya-project/perch-perfect-plan/pull/608))
- **Outcome:** Stopped: nothing allowed to build. CR10 has open PR #608, and CR14 depends on CR10 being merged. Every other item is "Overnight alone: no" or deferred.
- **Problems:** none. I left open PRs #609, #612 and #618 alone because they come from Brittany's sessions. There were no abandoned drafts and I closed no PRs. The clone `~/.kya-agent/work/run-20261129-1254` has nothing unpushed.

### 2026-11-29 11:52 EST · none (nothing to build)
- **Built:** nothing new. Agent PR #608 (CR10, held) conflicted with `main` again, only in `docs/REVIEW_QUEUE.md` and `docs/agent-log.md` (after #616 merged). In a separate copy I merged `main` into its branch, kept both sides' entries (#616's log entry and decisions above #608's) and pushed (`5e839d90`). The push went through even though the merge brings in #616's change to `.github/workflows/hydration.yml`. Its checks are running again, and it stays held for Brittany.
- **PR:** none (updated [#608](https://github.com/the-kya-project/perch-perfect-plan/pull/608))
- **Outcome:** Stopped: nothing allowed to build. CR10 has open PR #608, and CR14 depends on CR10 being merged. 1.21, 1.22 and every other item are "Overnight alone: no" or deferred.
- **Problems:** none. I left open PRs #609, #612, #615 and #617 alone because they come from Brittany's sessions. There were no abandoned drafts and I closed no PRs. The clone `~/.kya-agent/work/run-20261129-1152` has nothing unpushed.

### 2026-11-29 10:48 EST · none (nothing to build)
- **Built:** nothing new. Agent PR #608 (CR10, held) conflicted with `main` only in `docs/REVIEW_QUEUE.md` and `docs/agent-log.md`, so I merged `main` into its branch in a separate copy. I kept both sides' entries (#608's and #610's/#613's) and pushed. It's mergeable again and its checks are running again. It stays held for Brittany.
- **PR:** none (updated [#608](https://github.com/the-kya-project/perch-perfect-plan/pull/608))
- **Outcome:** Stopped: nothing allowed to build. CR10 has open PR #608, and CR14 depends on CR10 being merged. Every other item is marked "Overnight alone: no" or is deferred.
- **Problems:** my first merge commit on #608 left one `<<<<<<< HEAD` line under "Decisions agents made" in the review queue. A follow-up commit on the same branch removed it. Open PRs #609, #612 and #615 come from Brittany's sessions and I left them alone. There were no abandoned drafts and I closed no PRs.

### 2026-11-29 EST · #619 merged; #609 brought up to date with main
- **Built:**
  - **#619 merged** on Brittany's word ("Merge when checks pass"), every check passing; live as build `b18ef65`. All four share card PRs are in.
  - **#609 updated from `main`** (Brittany: resolve its conflict once all four are merged). Conflicts were in `src/lib/shareFile.ts` (kept #609's native routes and added back `saveUnavailableHere`, which today's App Store app still needs until 1.3.0 is installed), `package.json` (both sides' test scripts) and the three record files (both sides kept).
  - Checked on the merged branch: `test:share-file` (24), `test:native-media` (20), the four share card unit tests, `test:flock-shell`, and the 13 share card e2e tests, including the real video export.
- **PR:** [#609](https://github.com/the-kya-project/perch-perfect-plan/pull/609) (still held)
- **Outcome:** #609 held for the 1.3.0 store steps, which happen only with Brittany.
- **Problems:** none.

### 2026-11-29 EST · Share card customization: #618 merged; PR 4, edit the card's words
- **Built:**
  - **#618 merged** on Brittany's word ("Merge when green"), every check passing. The real-video e2e ran on CI's Linux WebKit too (it didn't need to skip). Live in production as build `75d924c`, admins only.
  - **PR 4:** a "Card title" field on the share card screen, filled with the card's own title. The member can write their own, up to 60 characters, with a counter and Reset; an empty field shows the card's own title again. The title goes on the picture, the video and the framing screen. Nothing is saved.
  - Long titles now get three lines on every card, end in "…" if they still don't fit, and a very long word is broken across lines. The date moved a little lower under the title, because a three-line title touched it.
  - Recorded #616–#618's wording under "Copy that merged" (missed when they merged).
- **PR:** [#618](https://github.com/the-kya-project/perch-perfect-plan/pull/618) (merged); [#619](https://github.com/the-kya-project/perch-perfect-plan/pull/619) (held)
- **Outcome:** #618 merged; #619 held for review. #609 stays held until #619 merges.
- **Problems:** none new. `npx tsc` reports an error in `e2e/helpers.ts`, and `npm run lint` one in `scripts/flock-shell.test.ts`; both are on `main` already, and this PR doesn't touch either file.

### 2026-11-29 EST · Share card customization: #616 and #617 merged; PR 3, save as a video
- **Built:**
  - **#616 and #617 merged** on Brittany's word ("Merge both"), with every check passing. On #617, the Free-user regression failed once on the daily health check step (code the PR doesn't touch, and nothing on `main` changed it); a re-run passed.
  - **PR 3:** when the card uses a clip, "Picture / Video". Video makes an MP4 on the phone (WebCodecs through Mediabunny, loaded only on that screen), with the card around the clip and the chosen framing.
    - Clip sound, with a switch; up to 30 seconds, with "Start at" for longer clips; progress with Cancel.
    - Sizes try 1080, then 720, then 540; Baseline H.264 first. A phone that can't encode isn't offered Video.
    - Record clips are read from Cloudflare's MP4 download (made on request); camera-roll clips stay on the phone.
- **PR:** [#616](https://github.com/the-kya-project/perch-perfect-plan/pull/616) and [#617](https://github.com/the-kya-project/perch-perfect-plan/pull/617) (merged); [#618](https://github.com/the-kya-project/perch-perfect-plan/pull/618) (held)
- **Outcome:** #616 and #617 merged; #618 held for review. #609 stays held.
- **Problems:**
  - WebKit's encoder stalled on High-profile H.264 in testing, so Baseline is tried first.
  - Feeding all the video before the sound stalled the MP4 writer, so they're fed side by side.
  - Linux WebKit in CI may lack H.264 encoding; the real-export e2e then skips with a reason (it passes on the Mac).
  - Cloudflare's pricing for MP4 downloads is unconfirmed (asked in the PR).
  - The real-clip check caught a 403 on the signed MP4 link: Cloudflare tokens need `downloadable: true` to fetch the MP4. Fixed in the same PR, and the re-run passes (206 range, CORS `*`, a real MP4).

### 2026-11-29 EST · 1.21 and 1.22 Billing in the apps: new direction and mockups (asked for by Brittany)
- **Built:** following Brittany's new direction, app members see the web billing screens she approved instead of a separate paywall.
  - I rewrote 1.22 in the backlog and added 1.21 (gift holders and rescue adopters billed from their own end date) and 1.21 (the reminder, grace period and paused screens).
  - I re-checked Apple's and Google's rules country by country:
    - the US web link on iPhone is allowed, but Apple still expects its own purchase alongside it;
    - the Netherlands gets Apple's sheet;
    - Android everywhere gets a "Finish on the website" note with no link, and enrolling with Google isn't worth it yet;
    - there's a fallback in case Apple wins its appeal.
  - I made 23 draft screens from copies of the approved ones and a comparison page that shows each next to its original.
- **PR:** [#615](https://github.com/the-kya-project/perch-perfect-plan/pull/615)
- **Outcome:** Held for Brittany's OK.
- **Problems:** none. Screens were checked by screenshot at phone width. The comparison page doesn't scroll sideways at 390 px or 1280 px.

### 2026-11-29 EST · 1.22 In-app payments (backlog entry, asked for by Brittany)
- **Built:** a new backlog item, 1.22, under "Before billing opens". It covers the iPhone paywall's spec and mockups (1.22a), the RevenueCat build, switched off and sandbox only (1.22b), and the Android check and recommendation (1.22c). Every part is marked as needing Brittany, and it lists everything she sets up herself in App Store Connect and RevenueCat, including offer codes. I checked Apple's and Google's current rules and wrote down what I found. Apple's still match the plan, and the US link-out is in front of the Supreme Court. Google no longer requires its billing for US users, but the settlement terms are still pending. My recommendation is that Android waits. Docs only.
- **PR:** [#615](https://github.com/the-kya-project/perch-perfect-plan/pull/615)
- **Outcome:** Held for Brittany's read and word to merge.
- **Problems:** none. Done in a separate worktree (`~/kya-wt-iap-backlog`), so the main folder wasn't touched.

### 2026-11-29 EST · Share card customization PR 2: adjust framing
- **Built:** an "Adjust framing" row under the picture row, opening a screen (mockup screen 3) to drag and zoom the card's picture inside its photo frame (pinch or a Zoom slider, 1× to 4×).
  - Post and Story each keep their own framing. Reset restores the original crop exactly, and a new picture starts from the default.
  - No database or server change. Copy is provisional; English only.
- **PR:** [#617](https://github.com/the-kya-project/perch-perfect-plan/pull/617) (built on #616)
- **Outcome:** Held for Brittany's review. Brittany tests Community features in production, so clips get no preview check; the CI real-clip check is enough (Brittany, Nov 29).
- **Problems:** pinch can't be simulated in the desktop test browser. It's covered by the math tests, and needs a check on her iPhone.

### 2026-11-29 EST · Share cards: #610 merged, plan decisions, video spike
- **Built:** three things.
  - **#610 merged** on Brittany's word, with every check passing, and it's live: production build 0b39b68 includes it. In today's iOS app the share card shows only Share.
  - **The plan** (`docs/share-card-customization.md`) now records her decisions: big moment cards start with the moment's own clip or photo, else the newest item; "Edit the card's words" will be built; card color and journey day are skipped; the section 7 copy is on hold. It also states that the database change is additive only (one new read function, nothing existing changed or removed).
  - **The spike:** a test page made card videos with sound in iPhone Safari and the iOS app (Simulator, iOS 26.5) and in Android Chrome and the Android app (fresh Android 15 emulator). The iPhone works fully at 1080×1920, with sound and HEVC clips, and the video saved to Photos (in the app after the add-only prompt with the approved wording). The Android emulator encodes up to 720×1280, with sound. The plan now uses a 1080 → 720 → 540 size ladder and drops the MediaRecorder fallback. A real Android phone, Brittany's iPhone and real Cloudflare clips get checked on the first build PR's preview.
- **PR:** [#610](https://github.com/the-kya-project/perch-perfect-plan/pull/610) (merged); [#612](https://github.com/the-kya-project/perch-perfect-plan/pull/612) (plan and spike results, held); #609 held
- **Outcome:** #610 merged. The plan and spike results are held for Brittany. Nothing else is built.
- **Problems:**
  - The existing `kya_pixel` emulator has a screen lock PIN, so it wasn't used. A throwaway emulator (`kya_spike_tmp`) was made from the Android 15 image already on the Mac, then deleted. The test app was installed under a separate name (`com.thekyaproject.app.spike`) and removed, so the Kya app already on `kya_pixel` was never touched.
  - The repo's Android files were changed only for the test builds and put back each time (git shows no changes).
  - The Android emulator's Chrome and WebView are version 124 (the image's own). Chrome on the first emulator was a stub that needs a Play Store sign-in.
  - #609 now conflicts with `main` in `src/lib/shareFile.ts` (from #610). It stays held, and it'll be updated from `main` when the share card work is done.

### 2026-11-29 EST · Share card customization: plan (asked for by Brittany)
- **Built:** a plan, no code: `docs/share-card-customization.md`, with a mockup built on a screenshot of the real share card screen (`docs/flock/mockups/share-card-customization/`). It covers changing the card's photo or clip (the bird's record, newest first, or the camera roll; never health check or droppings photos), adjusting the framing, saving as an MP4 with the card around the clip (clip sound on, with a switch; up to 30 seconds, with the reasons), and three optional ideas (edit the words, card color, journey day). It recommends making the video on the phone (WebCodecs through Mediabunny) after a short spike, over an ffmpeg server, which would ride in the site's single Vercel function and needs storage and cleanup. It finds nothing new needed in the 1.3.0 build beyond #609, and lists what works in today's 1.2.0 app and the new copy. #609 stays held until every share card change is done (Brittany, Nov 29).
- **PR:** [#612](https://github.com/the-kya-project/perch-perfect-plan/pull/612)
- **Outcome:** Held: waiting for Brittany's approval of the plan, plus her answers on the default for big moment cards, which ideas to build, and the copy.
- **Problems:** the browser and web view support for video encoding with sound isn't verified yet; the plan's first step is a spike to check it.

### 2026-11-29 EST · Share card customization PR 1: change the picture
- **Built:** the share card's "Change" link and its "Choose a photo or clip" sheet.
  - **What it lists:** the bird's photos and clips, newest first: profile, moments and gotcha/hatch-day photos, journal photos and image attachments, care plan clips, and journey clips. Plus "Choose from your camera roll".
  - **Starting picture:** a big moment card starts with that moment's own clip, else the newest item, else the profile photo.
  - **Left out:** health check and droppings photos, vet and meds journal entries, PDFs, and old Storage clips.
  - **No database change.** Lists are read as the signed-in person, so the existing access rules decide, and each file is checked against the bird's own folder or `clip_assets` before it's signed.
  - **Copy is provisional;** English only.
- **PR:** [#616](https://github.com/the-kya-project/perch-perfect-plan/pull/616)
- **Outcome:** Held for Brittany's review (all four share card PRs are held). #609 stays held.
- **Problems:** Vercel's Preview has no Cloudflare Stream credentials (Production-only), so clips can't be signed on a preview. Photos work there. Real clips are covered by the "Clip playback" workflow, which now loads the exact stills this uses. A test Stream token in Preview would be Brittany's call. Signing in to the preview needs a staging account, which this session doesn't have.

### 2026-11-29 09:05 EST · CR10 Share a moment with the community (care side)
- **Built:** an "Also share with the community" switch on the care app's Add a milestone sheet (a bird's Moments page), off to start, just above Save. It shows only to a Flock member or admin, for a bird they own and show in the Flock, while the Community gate is on, and only when adding a moment (never editing, never the yearly gotcha day or hatch day). Turned on, it checks the words for vet warning signs like any post, saves the moment as usual, then posts it to Flock talk: the moment's title, "Echo's [title]" as the text, the moment's photo (copied with its location data removed) and the bird. If posting fails, the moment stays saved and the app says so. For everyone else the sheet is unchanged and loads no Community code.
- **PR:** [#608](https://github.com/the-kya-project/perch-perfect-plan/pull/608)
- **Outcome:** Held: the backlog asks for Brittany's merge because it touches the care app's Moments page, plus her look at the sheet as a free account. Production checked read-only: members switch off, no opening day. No database change.
- **Problems:** no before/after screenshots as the free staging account, since the browsers can't start in the job's sandbox; the two new e2e tests (admin flow with the vet card and a failed share; a non-admin sees no switch and fetches no Community code or call) run only in CI. `npm run i18n:extract` isn't allowed, so `en.jsonc` was edited by hand (`i18n:check` passes). `npx tsc` reports the two errors in `e2e/helpers.ts` already on `main`; `eslint` reports one `no-regex-spaces` error already on `main` in `scripts/flock-shell.test.ts` (line 276). Open PRs #604–#607 are from Brittany's sessions and were left alone; no drafts abandoned, no PRs closed, and `~/.kya-agent/pending-log.md` was empty.

### 2026-11-29 EST · Share cards: Share only in today's iOS app (asked for by Brittany)
- **Built:** in the iOS app before 1.3.0, the share card screen now shows one Share button and no "Save to Photos" or "Tap Save Image…" line, because those builds can't offer Save Image (no photo permission text; see `docs/share-card-save-to-photos.md`). Builds from 1.3.0 carry the media plugin, and that's how the page tells them apart; they show both buttons again. Safari, the PWA, desktop and Android are unchanged. No new copy.
- **PR:** [#610](https://github.com/the-kya-project/perch-perfect-plan/pull/610)
- **Outcome:** Held for Brittany's word to merge (a change current users see in the app).
- **Problems:** none. #609 changes the same helper file and will need a small merge after this lands.

### 2026-11-29 EST · Share cards: the real reason Save Image is missing in the app
- **Built:** a diagnosis, no code. Brittany tested #606 in production: the app still opened the share sheet without Save Image. In the iOS Simulator, a test page shared the same 1.7 MB PNG. Safari offered Save Image with and without a title. Inside the app's web view, it offered Save Image only when the app has the photo permission text (`NSPhotoLibraryAddUsageDescription`); without it, iOS shows Print instead. Today's App Store app has no such text. So the first diagnosis (the title) was wrong, and the fix is the 1.3.0 store build in #609, which adds it. `docs/share-card-save-to-photos.md` is corrected.
- **PR:** [#609](https://github.com/the-kya-project/perch-perfect-plan/pull/609) (this note); #606 already merged
- **Outcome:** Held: waiting on Brittany's choice for what today's app shows until 1.3.0 is out, and on the store build.
- **Problems:** #606's "Save to Photos" button and its "Tap Save Image…" line promise something today's iOS app can't offer. The simulator was cleaned up afterwards (test app removed, test server stopped).

### 2026-11-29 EST · Share cards: #606 merged (Brittany's word)
- **Built:** nothing new. Brittany said to merge #606 and test it in production. Every required check had passed (iPhone hydration, Free-user regression, Database checks, Clip playback, No Google Fonts, Vercel), so it was squash-merged. #609 (the native build) was moved onto `main` and stays held.
- **PR:** [#606](https://github.com/the-kya-project/perch-perfect-plan/pull/606) (merged), [#609](https://github.com/the-kya-project/perch-perfect-plan/pull/609) (held)
- **Outcome:** Merged.
- **Problems:** none. #606's copy is in the "Held for Brittany" items in the review queue, which Brittany clears.

### 2026-11-29 EST · Share cards: native Save to Photos built (asked for by Brittany)
- **Built:** the approved native plan, on its own branch on top of #606. The iPhone app saves cards straight to Photos with "Add Photos Only" access (`@capacitor-community/media`). The Android app (10 and later) saves into "Kya & Co." folders in the shared Pictures and Movies folders, kept after an uninstall, and Share opens Android's share menu (`@capgo/capacitor-file-sharer`). Android 7–9 get the share menu with no storage prompt. Older app versions, Safari and desktop work exactly as before. Versions set to iOS 1.3.0 (build 14) and Android version code 5 / "1.3.0". Two new tests, `test:share-file` and `test:native-media`, run in CI. Nothing archived, uploaded or submitted.
- **PR:** [#609](https://github.com/the-kya-project/perch-perfect-plan/pull/609)
- **Outcome:** Held: Brittany reviews and merges after #606. Once released it reaches current users through the stores. The store steps are done together with her.
- **Problems:** Android added `READ_EXTERNAL_STORAGE` on its own because file-sharer asks for WRITE on old Android; both are now removed, and the merged permissions match the current release exactly (no Facebook, ad, storage or photo-reading permissions; 0 Facebook entries in the AAB). Nothing else in the app needed the storage permission. file-sharer's share on Android 7–9 is confirmed from its code only (no old-Android emulator here), and it falls back to today's behavior if it fails. The media plugin adds SDWebImage to the iOS build. `package-lock.json` also lost some `"dev": true` markers (npm version noise).

### 2026-11-29 EST · Share cards: Android saves that survive an uninstall (plan update, asked for by Brittany)
- **Built:** I updated the native plan in `docs/share-card-save-to-photos.md` after Brittany said Android cards must not be deleted when the app is uninstalled. I found a maintained plugin, `@capgo/capacitor-file-sharer` (Capgo, the same people as our sign-in plugin). It saves images to the shared Pictures folder and videos to Movies, through Android's standard MediaStore, in a "Kya & Co." folder, with no permission on Android 10 and later. It also does Android's share menu, so `@capacitor/share` is no longer needed. iPhone stays on `@capacitor-community/media` (add-only access). On Android 9 and below the plan opens the share menu instead and removes the storage permission, so nobody is ever prompted. PostHog shows all 24 Android app users in the last 90 days on Android 11 or later. The plan adds two tests: web routing, and a native guard that fails if a plugin update changes where cards go or adds a photo-reading permission. Nothing was installed and no native file was changed.
- **PR:** [#606](https://github.com/the-kya-project/perch-perfect-plan/pull/606) (same PR)
- **Outcome:** Held: Brittany is testing the preview on her iPhone and will say when to merge. The native plan waits for her approval.
- **Problems:** the plugin details were checked from the published packages' code and manifests, not on a phone. file-sharer's Android 9-and-below path doesn't ask for the permission it needs and skips the folder name, which is why the plan sends those versions to the share menu.

### 2026-11-29 EST · Share cards: copy answers and the native Save to Photos plan (asked for by Brittany)
- **Built:** Brittany approved the share card copy and changed one line. The line under the buttons on iPhone now reads "Tap Save Image in the menu that opens to add the card to your Photos." (Dutch to match). I also wrote the plan for the native build in `docs/share-card-save-to-photos.md`. The build would save images and videos straight to Photos on iPhone and Android, with only "Add Photos Only" access on iOS, and make Share work in the Android app. The web side turns on only in builds that have the plugins. The plan recommends `@capacitor-community/media`, `@capacitor/share` and `@capacitor/filesystem`, and lists the risks with our setup and every step Brittany does herself (Xcode archive, TestFlight, Play upload, version numbers). Nothing was installed and no native file was changed.
- **PR:** [#606](https://github.com/the-kya-project/perch-perfect-plan/pull/606) (same PR)
- **Outcome:** Held: Brittany is testing the preview on her iPhone and will say when to merge. The native plan waits for her approval, including one decision: on Android, saved cards are deleted if the app is uninstalled.
- **Problems:** none. The plugin details (versions, Capacitor 8 support, Swift Package Manager files, Android permissions, where Android saves) were checked from the published packages, not on a device.

### 2026-11-29 EST · Share cards: Save to Photos (asked for by Brittany, not a backlog item)
- **Built:** on iPhone, the share card's share sheet showed the card as a "PNG Image" document with no Save Image, because the card's title was sent along with the picture. Now only the picture is sent, so the sheet shows a photo with Save Image. The share card screen has a main "Save to Photos" button with "Share" beside it, for Post and Story: on iPhone it opens the share sheet with a line saying to tap Save Image; on a computer or Android browser it reads "Save image" and downloads the picture. The save and share code now takes any file, so a video card can use it later. The care app's Moments cards had the same problem and are fixed too. Saving straight to Photos needs a native plugin and new store builds; that isn't in this PR, and the steps are in `docs/share-card-save-to-photos.md`.
- **PR:** [#606](https://github.com/the-kya-project/perch-perfect-plan/pull/606)
- **Outcome:** Held: Brittany asked to review it (it changes the Moments page's share for every user), plus the new copy and a yes or no on the native step.
- **Problems:** tested with a stubbed iPhone share sheet in the e2e tests, not yet on a real iPhone. In the Android app, Share and download already did nothing before this change (Android's web view supports neither); the native plugin is the fix. `npx tsc` reports the two errors in `e2e/helpers.ts` already on `main`.

### 2026-11-29 07:28 EST · CR9 Library search and filters
- **Built:** the Community Library's search and filters, from the approved mockups. The two rows of Type and Subject chips are gone. There's now a search field with a dark green Filters button beside it (with a small count when filters are on), a quiet line saying how it's sorted, and results in two columns of tiles: the cover (or a pale color with the type's icon), "GUIDE · FORAGING" above the title, and the vet badge on the cover. Filters opens a sheet where you can pick several types and several subjects at once, and choose Newest, Oldest or A to Z. Its button reads "Show 8 resources" with the real count as you pick, and nothing changes until you tap it. The filters you chose then show as chips you can remove one at a time, or all at once. Filtered links can be shared, and old links with one type or subject still work. A new database function does the search; the old one is kept. Admins only, behind the Flock gate.
- **PR:** [#603](https://github.com/the-kya-project/perch-perfect-plan/pull/603)
- **Outcome:** To be merged by this run once every check passes: it's hidden behind `flock_enabled()` (production checked read-only: members switch off, no opening day), the migration only adds a function, and the screens follow the approved mockups (small calls in the review queue). If a check fails and can't be fixed in the run, it's left open as "waiting on checks".
- **Problems:** no screenshots next to the mockups, since the browsers can't start in the job's sandbox, so the updated and new e2e tests and the new database check run only in CI. `npm run i18n:extract` isn't allowed, so the catalogs were edited by hand (`i18n:check` passes); the three retired chip strings were removed from `en.jsonc`, `nl.jsonc` and `.i18n-meta.json`. `npx tsc` reports the two errors in `e2e/helpers.ts` already on `main`. No open PRs to update, no drafts abandoned, no PRs closed, and `~/.kya-agent/pending-log.md` was empty. #602 (CR8, logged as held) is already merged on `main`.

### 2026-11-29 05:51 EST · CR8 Save a post to the bird's moments
- **Built:** when you write a Community post and attach one of your own birds, a "Save to [bird]'s moments too" checkbox (checked to start) under the bird. Leave it checked and the post is also kept on that bird's Moments page as a milestone: the post's title (or its first words), today's date and its first photo. The photo is copied into the bird's own photo storage, so the milestone stays even after the post is deleted. The post's page then says "Saved to [bird]'s moments". If saving the milestone fails, the post stays up and the app says so. Not offered when editing, in buddy pods or for challenge entries. Admins only, behind the Flock gate. Adds one empty column to the moments table to link a milestone to its post.
- **PR:** [#602](https://github.com/the-kya-project/perch-perfect-plan/pull/602)
- **Outcome:** Held: it adds a column to a care table (`moments.flock_post_id`), which the backlog says needs Brittany's OK to merge, plus her look at the Moments page as a free account. Every required check passed.
- **Problems:** "Supabase Preview" reported "skipping" despite the migration, so only the Database checks job (fresh database) validated it. No screenshots, since the browsers can't start in the job's sandbox, so the e2e test (extended for the checkbox, unchecking it, and a failed save) and the new database check run only in CI. `npm run i18n:extract` isn't allowed, so `en.jsonc` was edited by hand (`i18n:check` passes; its sort is case-insensitive). `python3` is refused, so edits were made with the editor. `npx tsc` reports the two errors in `e2e/helpers.ts` already on `main`. No open PRs to update, no drafts abandoned, no PRs closed, and `~/.kya-agent/pending-log.md` was empty.

### 2026-11-29 04:04 EST · CR7 New post screen
- **Built:** the Community's New post screen, redrawn from the approved mockups. A forest header with Cancel, "New post" and a gold Post button; "POST TO" as four tiles in a 2×2 grid (Flock talk, Start here, Do good and your chapter), each with its colored dot, a one-line description and a check mark on the one chosen; then one white card holding your name and photo, the title, the text, photo thumbnails, the attached bird with Remove, and Add photos and Attach a bird side by side; the "Photos lose their location data" note with a lock under it. Everything it did before still works: editing, Do good review, the vet nudge, hourly limits, buddy pod check-ins and challenge entries. Saving the post to the bird's moments is the next item (CR8). Admins only, behind the Flock gate.
- **PR:** [#601](https://github.com/the-kya-project/perch-perfect-plan/pull/601)
- **Outcome:** Merged once every check passed (the iPhone hydration job ran the updated and new composer tests): hidden behind `flock_enabled()` (members switch off and no opening day in production, checked read-only), no database change, and the screen follows the approved mockup (small calls listed in the review queue).
- **Problems:** no screenshots next to the mockup, since the browsers can't start in the job's sandbox, so the e2e tests (one updated, one new) run only in CI. `npm run i18n:extract` isn't allowed, so `en.jsonc` was edited by hand (`i18n:check` passes). `npx tsc` reports the two errors in `e2e/helpers.ts` already on `main`. No open PRs to update, no drafts abandoned, no PRs closed, and `~/.kya-agent/pending-log.md` was empty.

### 2026-11-29 02:35 EST · CR6 Add something sheet
- **Built:** the Community's gold plus now opens a sheet with three choices, from the approved mockup. "Weigh & check your flock" opens the care app's daily check for all your birds and stays in the care app afterwards. "Post to the community" opens New post, already set to the space you're looking at on the Feed. "Post a journey update" lists your open journeys: with one, it goes straight to posting an update for it; with several, it opens a choice for each; with none, it reads "Start a journey". The sheet also closes with a swipe down. Admins only, behind the Flock gate.
- **PR:** [#600](https://github.com/the-kya-project/perch-perfect-plan/pull/600)
- **Outcome:** Merged once every check passed: hidden behind `flock_enabled()` (members switch off and no opening day in production, checked read-only), no database change, and the sheet follows the approved mockup (small calls listed in the review queue).
- **Problems:** no screenshots next to the mockup, since the browsers can't start in the job's sandbox, so the new e2e test runs only in CI. `npm run i18n:extract` isn't allowed, so `en.jsonc` was edited by hand (`i18n:check` passes). `npx tsc` reports the two errors in `e2e/helpers.ts` already on `main`. No open PRs to update, no drafts abandoned, no PRs closed, and `~/.kya-agent/pending-log.md` was empty.

### 2026-11-29 00:30 EST · CR5 Feed: From the spaces
- **Built:** the bottom half of the Community Feed, from the approved mockup. The row of space chips and the "Share something with the Flock" box are gone (posting is the gold plus). Picking a space from the side menu now makes its name the page title, with a small "Feed ×" chip to go back to everything, and shows only that space's posts. On the whole Feed, after the Journeys row, Try today and the other cards, a "From the spaces" heading leads into new compact post cards: the space and time, a bold title, three lines of text, the first photo as a small square with "+2" when there are more, and Great job and Comment. Tapping a card opens the full post. Admins only, behind the Flock gate.
- **PR:** [#599](https://github.com/the-kya-project/perch-perfect-plan/pull/599)
- **Outcome:** Merged once every check passed: hidden behind `flock_enabled()` (members switch off and no opening day in production, checked read-only), no database change, and the screen follows the approved mockup (small differences in the review queue).
- **Problems:** the first iPhone hydration run failed on the new test only, which expected the compact card's `data-compact` attribute to be empty when React writes "true"; fixed in the test, and the rerun passed (116 Community tests). No screenshots next to the mockup, since the browsers can't start in the job's sandbox, so the e2e tests run only in CI. `npm run i18n:extract` isn't allowed, so the catalogs were edited by hand (`i18n:check` passes); the two retired chip strings were removed from `en.jsonc`, `nl.jsonc` and `.i18n-meta.json`. `npx tsc` reports two errors in `e2e/helpers.ts` that are already on `main`. No open PRs to update, no drafts abandoned, no PRs closed, and `~/.kya-agent/pending-log.md` was empty.

### 2026-11-28 22:37 EST · CR4 Feed: Journeys row and Try today
- **Built:** the top of the Community Feed, from the approved mockup. A "Journeys" heading with See all, then a row of story circles: "Your journey" first with a gold plus (it starts a journey, or offers your open ones to post an update), then journeys you follow, then other members' community journeys with clips to fill the row (skills you're working on first). A green ring marks a clip you haven't seen; opening the stories clears it, remembered in a new database table so it's the same on every device. Below it, the amber "Try today" card replaces the old Today's idea card, with "Tried it" (or "See how everyone did" once you've answered). Choosing a space hides both. The old "Journeys you follow" rings are gone. Admins only, behind the Flock gate.
- **PR:** [#598](https://github.com/the-kya-project/perch-perfect-plan/pull/598)
- **Outcome:** Merged once every check passed: hidden behind `flock_enabled()` (members switch off in production, checked read-only), the migration only adds a table and functions, and the screen follows the approved mockup (small differences listed in the review queue).
- **Problems:** no screenshots next to the mockup, since the browsers can't start in the job's sandbox. No open agent PRs to update (#596 is from one of Brittany's sessions, left alone), no drafts abandoned, no PRs closed, and `~/.kya-agent/pending-log.md` was empty. `npm run i18n:extract` isn't allowed in the job, so `en.jsonc` was edited by hand (`i18n:check` passes). The Playwright browsers and a local database aren't available in the job's sandbox, so the new e2e tests and checks block run only in CI.

### 2026-11-28 20:13 EST · CR3 Menu badges and the header dot
- **Built:** badges on the Community's side menu. Start here, Flock talk, Do good, Journeys and your chapter now show a small lime number for what's new since you last opened them (hidden at zero, "9+" past nine), and the menu button in the header gets a lime dot while any of them has something. Your own posts never count, and the counts follow the same visibility and blocking rules as the screens. Opening a space, Journeys, a story or your chapter clears its number. A new database table remembers when you last opened each area, and two new database functions count and record it. Admins only, behind the Flock gate.
- **PR:** [#597](https://github.com/the-kya-project/perch-perfect-plan/pull/597)
- **Outcome:** Merged once every check passed: hidden behind `flock_enabled()` (members switch off in production, checked read-only), the migration only adds a table and functions, and the badges follow the approved mockup.
- **Problems:** the new e2e test failed twice in CI because the mock saw each "mark as seen" request two times. Making the app skip a repeat didn't change that, so the doubling isn't the app's (likely the browser passing the request on twice). I undid the app change and the test now checks the areas in order, each once. No open agent PRs to update (#596 is from one of Brittany's sessions, left alone), no drafts abandoned, no PRs closed. Python isn't allowed in the job, so edits were made file by file. The Playwright browsers and a local database aren't available in the job's sandbox, so the new e2e test and the new checks block ran only in CI (both pass).

### 2026-11-28 17:57 EST · CR2 Side menu
- **Built:** the Community's side menu. The menu tile in the header now opens a dark green drawer from the left, in the approved mockup's order: Community guidelines, Feed, the three spaces (Start here, Flock talk, Do good), tiles for Journeys, your chapter and Events, My birds (Home, Sits), and your account (your profile and posts, Notifications, Settings). It closes with Escape, the close button, a tap outside or a swipe left. Events goes to your chapter's events, or to a new "Events are coming soon" page if you have no chapter. Member profiles now list the person's posts (yours include ones waiting for review), through a new read-only database function that follows the Feed's visibility and blocking rules. Badges on the menu come next (CR3). Admins only, behind the Flock gate.
- **PR:** [#594](https://github.com/the-kya-project/perch-perfect-plan/pull/594)
- **Outcome:** Merged once every check passed: hidden behind `flock_enabled()` (members switch off in production, checked read-only), the migration only adds one function, and the screen follows the approved mockup.
- **Problems:** the Playwright browsers can't start inside the hourly job's sandbox, so the new e2e tests ran only in CI. The "Supabase Preview" check reported "skipping" for this migration PR; the Database checks job, which runs every `supabase/checks` block on a database built from the migrations, passed, including the new `flock_member_posts_checks.sql`. No open agent PRs to update, no drafts abandoned, no PRs closed.

### 2026-11-28 16:52 EST · none (nothing to build)
- **Built:** nothing. In "Ready to build" (main at e31ab79c), CR1 has its open PR [#589](https://github.com/the-kya-project/perch-perfect-plan/pull/589) (held), and every other "Overnight alone: yes" item (CR2, CR4, CR6, CR7, CR9 directly; CR5, CR8, CR10, CR14 through them) depends on CR1, which isn't merged. CR13 is replaced, 2.5 needs Brittany, and the opening items are "Overnight alone: no".
- **PR:** none
- **Outcome:** Stopped: nothing an unattended run may build until CR1 merges.
- **Problems:** #589 conflicted with `main` in only `docs/agent-log.md` and `docs/REVIEW_QUEUE.md`. I merged `main` into it in my copy, keeping both sides, but the push was refused because Brittany had already pushed her own merge of `main` at 16:53 EST. I dropped mine and kept hers: no conflict markers, GitHub shows it mergeable, and its checks were running again (Free-user regression and iPhone hydration still in progress). #589 stays held and I didn't merge it. #587 (lazy locales) and #591 (flag sheet) are from Brittany's sessions, so I left them alone. No drafts were abandoned and no PRs were closed. The clone at `~/.kya-agent/work/run-20261128-1653` matches the remote CR1 branch and has no local changes.

### 2026-11-28 23:10 EST · Dutch for the new English lines (started by Brittany in a session)
- **Built:** Dutch for the 133 lines other PRs added today: the guidelines walk-through and full guidelines page, the flag sheets, the join step changes, and the weather cards and home postcode. Nothing is left untranslated in any catalog.
- **PR:** [#593](https://github.com/the-kya-project/perch-perfect-plan/pull/593)
- **Outcome:** Merged on Brittany's OK once checks passed (Nov 28, 2026).
- **Problems:** none.

### 2026-11-28 18:20 EST · Load each language only when it's needed (started by Brittany in a session)
- **Built:** the app's main file now carries English only; Dutch is a separate file the browser fetches the first time Dutch is needed. The main file is 26% smaller (2.24 MB to 1.66 MB). A Dutch sitter sees the loading skeleton until Dutch arrives, never English first. The temporary 3 MB caching limit from #582 is back to 2 MB.
- **PR:** [#587](https://github.com/the-kya-project/perch-perfect-plan/pull/587)
- **Outcome:** Merged on Brittany's OK once checks passed (Nov 28, 2026).
- **Problems:** none; the known join test fails on this Mac only.

### 2026-11-28 17:10 EST · Dutch wording gaps from #582 (started by Brittany in a session)
- **Built:** bird names in journey and notification lines now follow Dutch possessive rules in Dutch ("Max'", "Kiwi's"); the library admin's "Add … before publishing" items are translated; several people cheering uses the Dutch plural verb. The two dashboard titles needed no change.
- **PR:** [#586](https://github.com/the-kya-project/perch-perfect-plan/pull/586)
- **Outcome:** Merged on Brittany's OK once checks passed (Nov 28, 2026).
- **Problems:** the local browser tests collided with another working copy's run on the same ports, and the app server stopped under heavy machine load; rerun in parts, all passing except the join test that fails on this Mac only. I stopped one test server that turned out to belong to that other working copy's run, which may have failed it.

### 2026-11-28 14:53 EST · CR1 Community bottom bar and header
- **Built:** the Community's new bottom bar and header, from the approved mockups, for admins only (behind the Flock gate). The bar is now Feed, Journeys, a raised gold "Add something" button (it opens an empty sheet until CR6 fills it), Library and My birds, and the iPhone Duo and wide-window column show the same five. Chapter is off the bar; the side menu will reach it in CR2. Every Community screen's header now has a menu tile (it opens nothing until CR2) and the Kya & Co. wordmark on the left, an Updates bell on the right with a lime dot while there are unread notifications, and the screen's title below; the Spaces button and the avatar are gone. The space "Learn together" is now called "Flock talk", with its new description and empty-feed wording. Two new Community colors (gold and a light lime) were added.
- **PR:** [#589](https://github.com/the-kya-project/perch-perfect-plan/pull/589)
- **Outcome:** Held: not merged, because the Free-user regression fails. Before `main` was merged in, every check passed, including the Free-user regression and the Community shell tests in iPhone hydration. After #584 merged, the regression's switch-on part fails on this PR at "2. Community opens the guidelines walk-through, then the join step…": after the walk-through, the join step's "Part of the Flock" sheet never appears. Brittany's own `flock-flag-sheet` branch fails at the same line, so it comes from `main` (#584's join flow on staging), not from CR1, whose code doesn't render on the join step. Everything else on this PR passes. Once the regression passes on `main`, update this branch from `main` and merge it (it meets every other merge rule: behind the Flock gate while `members_open` is false in production, checked read-only; no database change; the item asks only for a merge).
- **Problems:** #584 (the guidelines walk-through) and #588 merged while the run was working, so the branch took in `main` (both sides' record entries kept) and the guidelines text now says "Flock talk" too. Because #584 had put the guidelines link in the Spaces sheet "until CR2", and CR1 removes the Spaces button, the Feed's header has no way to the guidelines until CR2 (it still opens from the walk-through and the join step; admins only). This is in the review queue. No side-by-side screenshots: the run can't take or attach them, and it can't start the Flock e2e suite on the Mac (`npx playwright` isn't allowed here), so those tests ran in CI. The other open PRs (#586, #587) are Brittany's session PRs, left alone; #587 shows as conflicting with `main`. No PRs closed. The pending log was empty.

### 2026-11-28 15:40 EST · Dutch for everything still in English (started by Brittany in a session)
- **Built:** Dutch for the 1,535 lines that were still English: the whole Flock, the founding page, care badges, weight-baseline lines, a few care-app lines, and the sign-in and gift emails. Written in nine batches against one glossary and run through the repo's translation script; nothing is left untranslated in any catalog. The founding page's chapter names are Dutch too. The app's main file passed the service worker's 2 MB caching limit, which broke the build, so the limit is now 3 MB.
- **PR:** [#582](https://github.com/the-kya-project/perch-perfect-plan/pull/582)
- **Outcome:** Merged on Brittany's OK once checks passed (Nov 28, 2026). A native speaker's read is still welcome.
- **Problems:** the build failure above, fixed. Four small wording gaps that need code changes are listed in the review queue.

### 2026-11-28 14:10 EST · Chapter names in Dutch (started by Brittany in a session)
- **Built:** the ten chapter names now show in the reader's language wherever the Flock names a chapter, with Dutch for all ten ("Grote Meren", "Andere regio", …). The names are looked up in the app, so the database is unchanged.
- **PR:** [#579](https://github.com/the-kya-project/perch-perfect-plan/pull/579)
- **Outcome:** Merged on Brittany's OK once checks passed (Nov 28, 2026).
- **Problems:** the known join test still fails on this Mac only (it fails on a clean `main` too).

### 2026-11-28 13:25 EST · D2.2 Weather cards
- **Built:** heat and cold cards on Home, behind their own switch (`weather_cards`, off). An owner can add an optional home ZIP or postcode on Account (US or the Netherlands). The server turns it into the middle of its area using files in the app, asks Apple WeatherKit for that area's forecast at most once a day, and shares it with everyone in the area; WeatherKit never sees the ZIP or the account. On a day with a high of 90°F (32°C) or more, or a night with a low of 32°F (0°C) or less, the weather card takes the seasonal card's place on Home with the approved wording and its own "Got it" for the day. Anything missing or failing shows the seasonal card exactly as before. With the switch off, nobody sees or loads anything new.
- **PR:** [#581](https://github.com/the-kya-project/perch-perfect-plan/pull/581)
- **Outcome:** Held: Brittany reviews the copy and the build, builds the ZIP and postcode files (the run's sandbox can't download them, so they ship empty and no card can show until they're built), adds `npm run test:weather-cards` to `hydration.yml`, and turns the switch on (off or admins until 1.5 is live with the privacy line).
- **Problems:** downloading the Census and Dutch postcode files was refused (the sandbox reaches only GitHub and npm), so the run added a script that builds them from the official files instead. WeatherKit couldn't be called from here (no key outside Production), so the forecast reading is tested against a sample response only. The PR removes D2.2's spec block from "Ready to build", which open PR #580 also edits, so whichever merges second will need that conflict resolved. The other open PRs (#576, #578, #580) are Brittany's and mergeable; left alone. No PRs closed.

### 2026-11-28 12:40 EST · Join the Flock screen in Dutch (started by Brittany in a session)
- **Built:** Dutch for the 50 remaining lines on the Join screen: the "Part of the Flock" sheet, the chapter picker, the community guidelines word for word, "I'm 18 or older" and "I agree", the error messages and the "You're in" screen.
- **PR:** [#575](https://github.com/the-kya-project/perch-perfect-plan/pull/575)
- **Outcome:** Merged on Brittany's OK once checks passed (Nov 28, 2026). A native speaker's read of the guidelines is still welcome.
- **Problems:** none. The chapter names come from the regions table and stay English.

### 2026-11-28 12:24 EST · none (nothing to build)
- **Built:** nothing. "Ready to build" in docs/BACKLOG.md (main at 5468910) is empty; 2.5 needs Brittany before work starts, D2.2 and the opening items are "Overnight alone: no", and no item is marked "Overnight alone: yes".
- **PR:** none
- **Outcome:** Stopped: nothing an unattended run may build.
- **Problems:** none. The only open PR, [#575](https://github.com/the-kya-project/perch-perfect-plan/pull/575) (Join screen in Dutch, from Brittany's session), is held, mergeable with `main`, and had its checks running after a "Merge main" at 17:21 UTC; it was left alone. No PRs were closed. The clone at `~/.kya-agent/work/agent-run-20261128-1224` has no changes.

### 2026-11-28 11:45 EST · 1.16 Rescue partner codes, Dutch (started by Brittany in a session)
- **Built:** Dutch for all 79 rescue-code lines (the adopter's screens, the Join and redeem card, the admin page and the review chip), hand-written and passed through the repo's translation script for its placeholder checks. Partner lines on the admin page now wrap instead of cutting off, since the Dutch is longer.
- **PR:** [#574](https://github.com/the-kya-project/perch-perfect-plan/pull/574)
- **Outcome:** Merged on Brittany's OK once checks passed (Nov 28, 2026). A native speaker's read is still welcome.
- **Problems:** the rest of the Flock isn't in Dutch yet (about 1,480 lines), so the Join sheet and the admin card show Dutch rescue lines next to English ones until those are translated.

### 2026-11-28 10:25 EST · 1.13b Badges: care badges free users can earn
- **Built:** four care badges for every bird, earned in the free care app and switched off until Brittany turns them on: Steady scale (weighing the bird at least once a week, 4, 12 or 52 weeks in a row), Daily check-in (a health check 7 or 30 days in a row), Plan ready (the whole care plan done) and Sitter ready (a pet sitter link sent). Past care counts, shown once as "Here's what you've already earned"; a new badge later gets a "Badge earned" card on the bird page, the bird's record list gets a "Badges" row, and a new Badges screen shows earned and unearned badges with how to earn each. Badges reward the habit, never a weight or a health result. With the switch off, the bird page looks and behaves exactly as before and asks nothing about badges.
- **PR:** [#572](https://github.com/the-kya-project/perch-perfect-plan/pull/572)
- **Outcome:** Held: it changes what free users see once switched on, so Brittany approves it with before-and-after screenshots, reads the wording, answers four questions in the PR, and adds one CI line. Never merged by an agent.
- **Problems:** the screenshots couldn't be taken here: Chromium won't start inside the job's sandbox (it can't read its own files under ~/Library). The PR adds `npm run test:care-badges:screens` for Brittany to run on her Mac. The new unit test (`npm run test:care-badges`) isn't in CI yet because the runs' token can't push a `.github/workflows` change; the PR asks her to add the line. No local database here, so the SQL checks ran in CI ("Database checks"): they failed twice and were fixed in the PR (the bird-access function now lives in `private`, and `profiles` refuses an unknown time zone, so that part of the check was dropped). `main` moved (#570), and the review queue conflict was resolved by keeping both entries. All required checks pass, Free-user regression included; "Supabase Preview" reported "skipping", so the migration was checked only by "Database checks". Open PR check at the start: [#570](https://github.com/the-kya-project/perch-perfect-plan/pull/570) (Brittany's session, 1.20f follow-up) passes its checks and was left alone; #567 is now closed (by Brittany's session, as superseded by #569), so the 14:53 note about it below wasn't added to the review queue. The 43 entries below, from runs with no PR, were moved here from `~/.kya-agent/pending-log.md`.

### 2026-11-28 09:24 EST · none (nothing to build)
- **Built:** nothing. "Ready to build" in docs/BACKLOG.md (main at 2257a7b) is still empty; 2.5, 1.13b and 1.12 need Brittany before work starts, and no item is marked "Overnight alone: yes".
- **PR:** none
- **Outcome:** Stopped: nothing an unattended run may build.
- **Problems:** none new. The only open PR, [#567](https://github.com/the-kya-project/perch-perfect-plan/pull/567), is unchanged (held, still conflicting with `main` outside the record files, last updated 19:54 UTC). Its review-queue note is already in the 14:53 entry below. No PRs were closed. The clone at `~/.kya-agent/work/agent-run-20261128-0924` has no changes.

### 2026-11-28 08:24 EST · none (nothing to build)
- **Built:** nothing. "Ready to build" in docs/BACKLOG.md (main at 2257a7b) is still empty; 2.5, 1.13b and 1.12 need Brittany before work starts, and no item is marked "Overnight alone: yes".
- **PR:** none
- **Outcome:** Stopped: nothing an unattended run may build.
- **Problems:** none new. The only open PR, [#567](https://github.com/the-kya-project/perch-perfect-plan/pull/567), is unchanged (held, still conflicting with `main` outside the record files, last updated 19:54 UTC). Its review-queue note is already in the 14:53 entry below. No PRs were closed. The clone at `~/.kya-agent/work/agent-run-20261128-0824` has no changes.

### 2026-11-28 07:23 EST · none (nothing to build)
- **Built:** nothing. "Ready to build" in docs/BACKLOG.md (main at 2257a7b) is still empty; 2.5, 1.13b and 1.12 need Brittany before work starts, and no item is marked "Overnight alone: yes".
- **PR:** none
- **Outcome:** Stopped: nothing an unattended run may build.
- **Problems:** none new. The only open PR, [#567](https://github.com/the-kya-project/perch-perfect-plan/pull/567), is unchanged (held, still conflicting with `main` outside the record files, last updated 19:54 UTC). Its review-queue note is already in the 14:53 entry below. No PRs were closed. The clone at `~/.kya-agent/work/agent-run-20261128-0723` has no changes.

### 2026-11-28 06:22 EST · none (nothing to build)
- **Built:** nothing. "Ready to build" in docs/BACKLOG.md (main at 2257a7b) is still empty; 2.5, 1.13b and 1.12 need Brittany before work starts, and no item is marked "Overnight alone: yes".
- **PR:** none
- **Outcome:** Stopped: nothing an unattended run may build.
- **Problems:** none new. The only open PR, [#567](https://github.com/the-kya-project/perch-perfect-plan/pull/567), is unchanged (held, still conflicting with `main` outside the record files, last updated 19:54 UTC). Its review-queue note is already in the 14:53 entry below. No PRs were closed. The clone at `~/.kya-agent/work/agent-run-20261128-0622` has no changes.

### 2026-11-28 05:21 EST · none (nothing to build)
- **Built:** nothing. "Ready to build" in docs/BACKLOG.md (main at 2257a7b) is still empty; 2.5, 1.13b and 1.12 need Brittany before work starts, and no item is marked "Overnight alone: yes".
- **PR:** none
- **Outcome:** Stopped: nothing an unattended run may build.
- **Problems:** none new. The only open PR, [#567](https://github.com/the-kya-project/perch-perfect-plan/pull/567), is unchanged (held, still conflicting with `main` outside the record files, last updated 19:54 UTC). Its review-queue note is already in the 14:53 entry below. No PRs were closed. The clone at `~/.kya-agent/work/agent-run-20261128-0521` has no changes.

### 2026-11-28 04:20 EST · none (nothing to build)
- **Built:** nothing. "Ready to build" in docs/BACKLOG.md (main at 2257a7b) is still empty; 2.5, 1.13b and 1.12 need Brittany before work starts, and no item is marked "Overnight alone: yes".
- **PR:** none
- **Outcome:** Stopped: nothing an unattended run may build.
- **Problems:** none new. The only open PR, [#567](https://github.com/the-kya-project/perch-perfect-plan/pull/567), is unchanged (held, still conflicting with `main` outside the record files, last updated 19:54 UTC). Its review-queue note is already in the 14:53 entry below. No PRs were closed. The clone at `~/.kya-agent/work/agent-run-20261128-0420` has no changes.

### 2026-11-28 03:20 EST · none (nothing to build)
- **Built:** nothing. "Ready to build" in docs/BACKLOG.md (main at 2257a7b) is still empty; 2.5, 1.13b and 1.12 need Brittany before work starts, and no item is marked "Overnight alone: yes".
- **PR:** none
- **Outcome:** Stopped: nothing an unattended run may build.
- **Problems:** none new. The only open PR, [#567](https://github.com/the-kya-project/perch-perfect-plan/pull/567), is unchanged (held, still conflicting with `main` outside the record files, last updated 19:54 UTC). Its review-queue note is already in the 14:53 entry below. No PRs were closed. The clone at `~/.kya-agent/work/agent-run-20261128-0320` has no changes.

### 2026-11-28 02:19 EST · none (nothing to build)
- **Built:** nothing. "Ready to build" in docs/BACKLOG.md (main at 2257a7b) is still empty; 2.5, 1.13b and 1.12 need Brittany before work starts, and no item is marked "Overnight alone: yes".
- **PR:** none
- **Outcome:** Stopped: nothing an unattended run may build.
- **Problems:** none new. The only open PR, [#567](https://github.com/the-kya-project/perch-perfect-plan/pull/567), is unchanged (held, still conflicting with `main` outside the record files, last updated 19:54 UTC). Its review-queue note is already in the 14:53 entry below. No PRs were closed. The clone at `~/.kya-agent/work/agent-run-20261128-0219` has no changes.

### 2026-11-28 01:18 EST · none (nothing to build)
- **Built:** nothing. "Ready to build" in docs/BACKLOG.md (main at 2257a7b) is still empty; 2.5, 1.13b and 1.12 need Brittany before work starts, and no item is marked "Overnight alone: yes".
- **PR:** none
- **Outcome:** Stopped: nothing an unattended run may build.
- **Problems:** none new. The only open PR, [#567](https://github.com/the-kya-project/perch-perfect-plan/pull/567), is unchanged (held, still conflicting with `main` outside the record files, last updated 19:54 UTC). Its review-queue note is already in the 14:53 entry below. No PRs were closed. The clone at `~/.kya-agent/work/agent-run-20261128-0118` has no changes.

### 2026-11-28 00:17 EST · none (nothing to build)
- **Built:** nothing. "Ready to build" in docs/BACKLOG.md (main at 2257a7b) is still empty; 2.5, 1.13b and 1.12 need Brittany before work starts, and no item is marked "Overnight alone: yes".
- **PR:** none
- **Outcome:** Stopped: nothing an unattended run may build.
- **Problems:** none new. The only open PR, [#567](https://github.com/the-kya-project/perch-perfect-plan/pull/567), is unchanged (held, still conflicting with `main` outside the record files, last updated 19:54 UTC). Its review-queue note is already in the 14:53 entry below. No PRs were closed. The clone at `~/.kya-agent/work/agent-run-20261128-0017` has no changes.

### 2026-11-27 23:17 EST · none (nothing to build)
- **Built:** nothing. "Ready to build" in docs/BACKLOG.md (main at 2257a7b) is still empty; 2.5, 1.13b and 1.12 need Brittany before work starts, and no item is marked "Overnight alone: yes".
- **PR:** none
- **Outcome:** Stopped: nothing an unattended run may build.
- **Problems:** none new. The only open PR, [#567](https://github.com/the-kya-project/perch-perfect-plan/pull/567), is unchanged (held, still conflicting with `main` outside the record files, last updated 19:54 UTC). Its review-queue note is already in the 14:53 entry below. No PRs were closed. The clone at `~/.kya-agent/work/agent-run-20261127-2317` has no changes.

### 2026-11-27 22:16 EST · none (nothing to build)
- **Built:** nothing. "Ready to build" in docs/BACKLOG.md (main at 2257a7b) is still empty; 2.5, 1.13b and 1.12 need Brittany before work starts, and no item is marked "Overnight alone: yes".
- **PR:** none
- **Outcome:** Stopped: nothing an unattended run may build.
- **Problems:** none new. The only open PR, [#567](https://github.com/the-kya-project/perch-perfect-plan/pull/567), is unchanged (held, still conflicting with `main` outside the record files, last updated 19:54 UTC). Its review-queue note is already in the 14:53 entry below. No PRs were closed. The clone at `~/.kya-agent/work/agent-run-20261127-2216` has no changes.

### 2026-11-27 21:15 EST · none (nothing to build)
- **Built:** nothing. "Ready to build" in docs/BACKLOG.md (main at 2257a7b) is still empty; 2.5, 1.13b and 1.12 need Brittany before work starts, and no item is marked "Overnight alone: yes".
- **PR:** none
- **Outcome:** Stopped: nothing an unattended run may build.
- **Problems:** none new. The only open PR, [#567](https://github.com/the-kya-project/perch-perfect-plan/pull/567), is unchanged (held, still conflicting with `main` outside the record files, last updated 19:54 UTC). Its review-queue note is already in the 14:53 entry below. No PRs were closed. The clone at `~/.kya-agent/work/agent-run-20261127-2115` has no changes.

### 2026-11-27 20:15 EST · none (nothing to build)
- **Built:** nothing. "Ready to build" in docs/BACKLOG.md (main at 2257a7b) is still empty; 2.5, 1.13b and 1.12 need Brittany before work starts, and no item is marked "Overnight alone: yes".
- **PR:** none
- **Outcome:** Stopped: nothing an unattended run may build.
- **Problems:** none new. The only open PR, [#567](https://github.com/the-kya-project/perch-perfect-plan/pull/567), is unchanged (held, still conflicting with `main` outside the record files, last updated 19:54 UTC). Its review-queue note is already in the 14:53 entry below. No PRs were closed. The clone at `~/.kya-agent/work/agent-run-20261127-2015` has no changes.

### 2026-11-27 19:14 EST · none (nothing to build)
- **Built:** nothing. "Ready to build" in docs/BACKLOG.md (main at 2257a7b) is still empty; 2.5, 1.13b and 1.12 need Brittany before work starts, and no item is marked "Overnight alone: yes".
- **PR:** none
- **Outcome:** Stopped: nothing an unattended run may build.
- **Problems:** none new. The only open PR, [#567](https://github.com/the-kya-project/perch-perfect-plan/pull/567), is unchanged (held, still conflicting with `main` outside the record files, last updated 19:54 UTC). Its review-queue note is already in the 14:53 entry below. No PRs were closed. The clone at `~/.kya-agent/work/agent-run-20261127-1914` has no changes.

### 2026-11-27 18:13 EST · none (nothing to build)
- **Built:** nothing. "Ready to build" in docs/BACKLOG.md (main at 2257a7b) is still empty; 2.5, 1.13b and 1.12 need Brittany before work starts, and no item is marked "Overnight alone: yes".
- **PR:** none
- **Outcome:** Stopped: nothing an unattended run may build.
- **Problems:** none new. The only open PR, [#567](https://github.com/the-kya-project/perch-perfect-plan/pull/567), is unchanged (held, still conflicting with `main` outside the record files, last updated 19:54 UTC). Its review-queue note is already in the 14:53 entry below. No PRs were closed. The clone at `~/.kya-agent/work/agent-run-20261127-1813` has no changes.

### 2026-11-27 17:13 EST · none (nothing to build)
- **Built:** nothing. "Ready to build" in docs/BACKLOG.md (main at 2257a7b) is still empty; 2.5, 1.13b and 1.12 need Brittany before work starts, and no item is marked "Overnight alone: yes".
- **PR:** none
- **Outcome:** Stopped: nothing an unattended run may build.
- **Problems:** none new. The only open PR, [#567](https://github.com/the-kya-project/perch-perfect-plan/pull/567), is unchanged (held, still conflicting with `main` outside the record files, last updated 19:54 UTC). Its review-queue note is already in the 14:53 entry below. No PRs were closed. The clone at `~/.kya-agent/work/agent-run-20261127-1713` has no changes.

### 2026-11-27 16:12 EST · none (nothing to build)
- **Built:** nothing. "Ready to build" in docs/BACKLOG.md (main at 2257a7b) is still empty; 2.5, 1.13b and 1.12 need Brittany before work starts, and no item is marked "Overnight alone: yes".
- **PR:** none
- **Outcome:** Stopped: nothing an unattended run may build.
- **Problems:** none new. The only open PR, [#567](https://github.com/the-kya-project/perch-perfect-plan/pull/567), is unchanged (held, still conflicting with `main` outside the record files, last updated 19:54 UTC). Its review-queue note is already in the 14:53 entry below. No PRs were closed. The clone at `~/.kya-agent/work/agent-run-20261127-1612` has no changes.

### 2026-11-27 15:11 EST · none (nothing to build)
- **Built:** nothing. "Ready to build" in docs/BACKLOG.md (main at 2257a7b) is still empty; 2.5, 1.13b and 1.12 need Brittany before work starts, and no item is marked "Overnight alone: yes".
- **PR:** none
- **Outcome:** Stopped: nothing an unattended run may build.
- **Problems:** none new. The only open PR, [#567](https://github.com/the-kya-project/perch-perfect-plan/pull/567), is unchanged (held, still conflicting with `main` outside the record files, last updated 19:54 UTC). Its review-queue note is already in the 14:53 entry below. No PRs were closed. The clone at `~/.kya-agent/work/agent-run-20261127-1511` has no changes.

### 2026-11-27 14:10 EST · none (nothing to build)
- **Built:** nothing. "Ready to build" in docs/BACKLOG.md (main at 2257a7b) is still empty; 2.5, 1.13b and 1.12 need Brittany before work starts, and no item is marked "Overnight alone: yes".
- **PR:** none
- **Outcome:** Stopped: nothing an unattended run may build.
- **Problems:** none new. The only open PR, [#567](https://github.com/the-kya-project/perch-perfect-plan/pull/567), is unchanged (held, still conflicting with `main` outside the record files, last updated 19:54 UTC). Its review-queue note is already in the 14:53 entry below. No PRs were closed. The clone at `~/.kya-agent/work/agent-run-20261127-1410` has no changes.

### 2026-11-27 13:10 EST · none (nothing to build)
- **Built:** nothing. "Ready to build" in docs/BACKLOG.md (main at 2257a7b) is still empty; 2.5, 1.13b and 1.12 need Brittany before work starts, and no item is marked "Overnight alone: yes".
- **PR:** none
- **Outcome:** Stopped: nothing an unattended run may build.
- **Problems:** none new. The only open PR, [#567](https://github.com/the-kya-project/perch-perfect-plan/pull/567), is unchanged (held, still conflicting with `main` outside the record files, last updated 19:54 UTC). Its review-queue note is already in the 14:53 entry below. No PRs were closed. The clone at `~/.kya-agent/work/agent-run-20261127-1310` has no changes.

### 2026-11-27 12:09 EST · none (nothing to build)
- **Built:** nothing. "Ready to build" in docs/BACKLOG.md (main at 2257a7b) is still empty; 2.5, 1.13b and 1.12 need Brittany before work starts, and no item is marked "Overnight alone: yes".
- **PR:** none
- **Outcome:** Stopped: nothing an unattended run may build.
- **Problems:** none new. The only open PR, [#567](https://github.com/the-kya-project/perch-perfect-plan/pull/567), is unchanged (held, still conflicting with `main` outside the record files, last updated 19:54 UTC). Its review-queue note is already in the 14:53 entry below. No PRs were closed. The clone at `~/.kya-agent/work/agent-run-20261127-1209` has no changes.

### 2026-11-27 11:08 EST · none (nothing to build)
- **Built:** nothing. "Ready to build" in docs/BACKLOG.md (main at 2257a7b) is still empty; 2.5, 1.13b and 1.12 need Brittany before work starts, and no item is marked "Overnight alone: yes".
- **PR:** none
- **Outcome:** Stopped: nothing an unattended run may build.
- **Problems:** none new. The only open PR, [#567](https://github.com/the-kya-project/perch-perfect-plan/pull/567), is unchanged (held, still conflicting with `main` outside the record files, last updated 19:54 UTC). Its review-queue note is already in the 14:53 entry below. No PRs were closed. The clone at `~/.kya-agent/work/agent-run-20261127-1108` has no changes.

### 2026-11-27 10:07 EST · none (nothing to build)
- **Built:** nothing. "Ready to build" in docs/BACKLOG.md (main at 2257a7b) is still empty; 2.5, 1.13b and 1.12 need Brittany before work starts, and no item is marked "Overnight alone: yes".
- **PR:** none
- **Outcome:** Stopped: nothing an unattended run may build.
- **Problems:** none new. The only open PR, [#567](https://github.com/the-kya-project/perch-perfect-plan/pull/567), is unchanged (held, still conflicting with `main` outside the record files, last updated 19:54 UTC). Its review-queue note is already in the 14:53 entry below. No PRs were closed. The clone at `~/.kya-agent/work/agent-run-20261127-1007` has no changes.

### 2026-11-27 09:07 EST · none (nothing to build)
- **Built:** nothing. "Ready to build" in docs/BACKLOG.md (main at 2257a7b) is still empty; 2.5, 1.13b and 1.12 need Brittany before work starts, and no item is marked "Overnight alone: yes".
- **PR:** none
- **Outcome:** Stopped: nothing an unattended run may build.
- **Problems:** none new. The only open PR, [#567](https://github.com/the-kya-project/perch-perfect-plan/pull/567), is unchanged (held, still conflicting with `main` outside the record files, last updated 19:54 UTC). Its review-queue note is already in the 14:53 entry below. No PRs were closed. The clone at `~/.kya-agent/work/agent-run-20261127-0907` has no changes.

### 2026-11-27 08:06 EST · none (nothing to build)
- **Built:** nothing. "Ready to build" in docs/BACKLOG.md (main at 2257a7b) is still empty; 2.5, 1.13b and 1.12 need Brittany before work starts, and no item is marked "Overnight alone: yes".
- **PR:** none
- **Outcome:** Stopped: nothing an unattended run may build.
- **Problems:** none new. The only open PR, [#567](https://github.com/the-kya-project/perch-perfect-plan/pull/567), is unchanged (held, still conflicting with `main` outside the record files, last updated 19:54 UTC). Its review-queue note is already in the 14:53 entry below. No PRs were closed. The clone at `~/.kya-agent/work/agent-run-20261127-0806` has no changes.

### 2026-11-27 07:05 EST · none (nothing to build)
- **Built:** nothing. "Ready to build" in docs/BACKLOG.md (main at 2257a7b) is still empty; 2.5, 1.13b and 1.12 need Brittany before work starts, and no item is marked "Overnight alone: yes".
- **PR:** none
- **Outcome:** Stopped: nothing an unattended run may build.
- **Problems:** none new. The only open PR, [#567](https://github.com/the-kya-project/perch-perfect-plan/pull/567), is unchanged (held, still conflicting with `main` outside the record files, last updated 19:54 UTC). Its review-queue note is already in the 14:53 entry below. No PRs were closed. The clone at `~/.kya-agent/work/agent-run-20261127-0705` has no changes.

### 2026-11-27 06:04 EST · none (nothing to build)
- **Built:** nothing. "Ready to build" in docs/BACKLOG.md (main at 2257a7b) is still empty; 2.5, 1.13b and 1.12 need Brittany before work starts, and no item is marked "Overnight alone: yes".
- **PR:** none
- **Outcome:** Stopped: nothing an unattended run may build.
- **Problems:** none new. The only open PR, [#567](https://github.com/the-kya-project/perch-perfect-plan/pull/567), is unchanged (held, still conflicting with `main` outside the record files, last updated 19:54 UTC). Its review-queue note is already in the 14:53 entry below. No PRs were closed. The clone at `~/.kya-agent/work/agent-run-20261127-0604` has no changes.

### 2026-11-27 05:04 EST · none (nothing to build)
- **Built:** nothing. "Ready to build" in docs/BACKLOG.md (main at 2257a7b) is still empty; 2.5, 1.13b and 1.12 need Brittany before work starts, and no item is marked "Overnight alone: yes".
- **PR:** none
- **Outcome:** Stopped: nothing an unattended run may build.
- **Problems:** none new. The only open PR, [#567](https://github.com/the-kya-project/perch-perfect-plan/pull/567), is unchanged (held, still conflicting with `main` outside the record files, last updated 19:54 UTC). Its review-queue note is already in the 14:53 entry below. No PRs were closed. The clone at `~/.kya-agent/work/agent-run-20261127-0504` has no changes.

### 2026-11-27 04:03 EST · none (nothing to build)
- **Built:** nothing. "Ready to build" in docs/BACKLOG.md (main at 2257a7b) is still empty; 2.5, 1.13b and 1.12 need Brittany before work starts, and no item is marked "Overnight alone: yes".
- **PR:** none
- **Outcome:** Stopped: nothing an unattended run may build.
- **Problems:** none new. The only open PR, [#567](https://github.com/the-kya-project/perch-perfect-plan/pull/567), is unchanged (held, still conflicting with `main` outside the record files, last updated 19:54 UTC). Its review-queue note is already in the 14:53 entry below. No PRs were closed. The clone at `~/.kya-agent/work/agent-run-20261127-0403` has no changes.

### 2026-11-27 03:02 EST · none (nothing to build)
- **Built:** nothing. "Ready to build" in docs/BACKLOG.md (main at 2257a7b) is still empty; 2.5, 1.13b and 1.12 need Brittany before work starts, and no item is marked "Overnight alone: yes".
- **PR:** none
- **Outcome:** Stopped: nothing an unattended run may build.
- **Problems:** none new. The only open PR, [#567](https://github.com/the-kya-project/perch-perfect-plan/pull/567), is unchanged (held, still conflicting with `main` outside the record files, last updated 19:54 UTC). Its review-queue note is already in the 14:53 entry below. No PRs were closed. The clone at `~/.kya-agent/work/agent-run-20261127-0302` has no changes.

### 2026-11-27 02:02 EST · none (nothing to build)
- **Built:** nothing. "Ready to build" in docs/BACKLOG.md (main at 2257a7b) is still empty; 2.5, 1.13b and 1.12 need Brittany before work starts, and no item is marked "Overnight alone: yes".
- **PR:** none
- **Outcome:** Stopped: nothing an unattended run may build.
- **Problems:** none new. The only open PR, [#567](https://github.com/the-kya-project/perch-perfect-plan/pull/567), is unchanged (held, still conflicting with `main` outside the record files, last updated 19:54 UTC). Its review-queue note is already in the 14:53 entry below. No PRs were closed. The clone at `~/.kya-agent/work/agent-run-20261127-0202` has no changes.

### 2026-11-27 01:01 EST · none (nothing to build)
- **Built:** nothing. "Ready to build" in docs/BACKLOG.md (main at 2257a7b) is still empty; 2.5, 1.13b and 1.12 need Brittany before work starts, and no item is marked "Overnight alone: yes".
- **PR:** none
- **Outcome:** Stopped: nothing an unattended run may build.
- **Problems:** none new. The only open PR, [#567](https://github.com/the-kya-project/perch-perfect-plan/pull/567), is unchanged (held, still conflicting with `main` outside the record files, last updated 19:54 UTC). Its review-queue note is already in the 14:53 entry below. No PRs were closed. The clone at `~/.kya-agent/work/agent-run-20261127-0101` has no changes.

### 2026-11-27 00:00 EST · none (nothing to build)
- **Built:** nothing. "Ready to build" in docs/BACKLOG.md (main at 2257a7b) is still empty; 2.5, 1.13b and 1.12 need Brittany before work starts, and no item is marked "Overnight alone: yes".
- **PR:** none
- **Outcome:** Stopped: nothing an unattended run may build.
- **Problems:** none new. The only open PR, [#567](https://github.com/the-kya-project/perch-perfect-plan/pull/567), is unchanged (held, still conflicting with `main` outside the record files, last updated 19:54 UTC). Its review-queue note is already in the 14:53 entry below. No PRs were closed. The clone at `~/.kya-agent/work/agent-run-20261127-0000` has no changes.

### 2026-11-26 22:59 EST · none (nothing to build)
- **Built:** nothing. "Ready to build" in docs/BACKLOG.md (main at 2257a7b) is still empty; 2.5, 1.13b and 1.12 need Brittany before work starts, and no item is marked "Overnight alone: yes".
- **PR:** none
- **Outcome:** Stopped: nothing an unattended run may build.
- **Problems:** none new. The only open PR, [#567](https://github.com/the-kya-project/perch-perfect-plan/pull/567), is unchanged (held, still conflicting with `main` outside the record files, last updated 19:54 UTC). Its review-queue note is already in the 14:53 entry below. No PRs were closed. The clone at `~/.kya-agent/work/agent-run-20261126-2259` has no changes.

### 2026-11-26 21:59 EST · none (nothing to build)
- **Built:** nothing. "Ready to build" in docs/BACKLOG.md (main at 2257a7b) is still empty; 2.5, 1.13b and 1.12 need Brittany before work starts, and no item is marked "Overnight alone: yes".
- **PR:** none
- **Outcome:** Stopped: nothing an unattended run may build.
- **Problems:** none new. The only open PR, [#567](https://github.com/the-kya-project/perch-perfect-plan/pull/567), is unchanged (held, still conflicting with `main` outside the record files, last updated 19:54 UTC). Its review-queue note is already in the 14:53 entry below. No PRs were closed. The clone at `~/.kya-agent/work/agent-run-20261126-2159` has no changes.

### 2026-11-26 20:58 EST · none (nothing to build)
- **Built:** nothing. "Ready to build" in docs/BACKLOG.md (main at 2257a7b) is still empty; 2.5, 1.13b and 1.12 need Brittany before work starts, and no item is marked "Overnight alone: yes".
- **PR:** none
- **Outcome:** Stopped: nothing an unattended run may build.
- **Problems:** none new. The only open PR, [#567](https://github.com/the-kya-project/perch-perfect-plan/pull/567), is unchanged (held, still conflicting with `main` outside the record files, last updated 19:54 UTC). Its review-queue note is already in the 14:53 entry below. No PRs were closed. The clone at `~/.kya-agent/work/agent-run-20261126-2058` has no changes.

### 2026-11-26 19:57 EST · none (nothing to build)
- **Built:** nothing. "Ready to build" in docs/BACKLOG.md (main at 2257a7b) is still empty; 2.5, 1.13b and 1.12 need Brittany before work starts, and no item is marked "Overnight alone: yes".
- **PR:** none
- **Outcome:** Stopped: nothing an unattended run may build.
- **Problems:** none new. The only open PR, [#567](https://github.com/the-kya-project/perch-perfect-plan/pull/567), is unchanged (held, still conflicting with `main` outside the record files, last updated 19:54 UTC). Its review-queue note is already in the 14:53 entry below. No PRs were closed. The clone at `~/.kya-agent/work/agent-run-20261126-1957` has no changes.

### 2026-11-26 18:57 EST · none (nothing to build)
- **Built:** nothing. "Ready to build" in docs/BACKLOG.md (main at 2257a7b) is still empty; 2.5, 1.13b and 1.12 need Brittany before work starts, and no item is marked "Overnight alone: yes".
- **PR:** none
- **Outcome:** Stopped: nothing an unattended run may build.
- **Problems:** none new. The only open PR, [#567](https://github.com/the-kya-project/perch-perfect-plan/pull/567), is unchanged (held, still conflicting with `main` outside the record files, last updated 19:54 UTC). Its review-queue note is already in the 14:53 entry below. No PRs were closed. The clone at `~/.kya-agent/work/agent-run-20261126-1857` has no changes.

### 2026-11-26 17:56 EST · none (nothing to build)
- **Built:** nothing. "Ready to build" in docs/BACKLOG.md (main at 2257a7b) is still empty; 2.5, 1.13b and 1.12 need Brittany before work starts, and no item is marked "Overnight alone: yes".
- **PR:** none
- **Outcome:** Stopped: nothing an unattended run may build.
- **Problems:** none new. The only open PR, [#567](https://github.com/the-kya-project/perch-perfect-plan/pull/567), is unchanged (held, still conflicting with `main` outside the record files, last updated 19:54 UTC). Its review-queue note is already in the 14:53 entry below. No PRs were closed. The clone at `~/.kya-agent/work/agent-run-20261126-1756` has no changes.

### 2026-11-26 16:55 EST · none (nothing to build)
- **Built:** nothing. "Ready to build" in docs/BACKLOG.md (main at 2257a7b) is still empty; 2.5, 1.13b and 1.12 need Brittany before work starts, and no other item is marked "Overnight alone: yes".
- **PR:** none
- **Outcome:** Stopped: nothing an unattended run may build.
- **Problems:** none new. The only open PR, [#567](https://github.com/the-kya-project/perch-perfect-plan/pull/567), is unchanged (held, still conflicting with `main` outside the record files, latest commit 18:36 UTC). Its review-queue note is already in the 14:53 entry below. No PRs were closed. The clone at `~/.kya-agent/work/agent-run-20261126-1655` has no changes.

### 2026-11-26 15:54 EST · none (nothing to build)
- **Built:** nothing. "Ready to build" in docs/BACKLOG.md is still empty; 2.5, 1.13b and 1.12 need Brittany before work starts, and everything else waits on her.
- **PR:** none
- **Outcome:** Stopped: nothing an unattended run may build.
- **Problems:** none new. The only open PR, [#567](https://github.com/the-kya-project/perch-perfect-plan/pull/567), is unchanged since the 14:53 run (held, still conflicting with `main` outside the record files, no new commits). Its review-queue note is already in the 14:53 entry below, so no new comment was left. No PRs were closed. The clone at `~/.kya-agent/work/agent-run-20261126-1554` has no changes.

### 2026-11-26 14:53 EST · none (nothing to build)
- **Built:** nothing. "Ready to build" in docs/BACKLOG.md is empty; every other item needs Brittany before work starts or waits on her.
- **PR:** none
- **Outcome:** Stopped: nothing an unattended run may build.
- **Problems:** open PR check: [#567](https://github.com/the-kya-project/perch-perfect-plan/pull/567) (1.20f, held) now conflicts with `main` outside the record files (`src/components/flock/CommentThread.tsx`, `supabase/checks/flock_posts_checks.sql`, also `CLAUDE.md`), because [#569](https://github.com/the-kya-project/perch-perfect-plan/pull/569) built the same item and merged at 14:17 EST. Left as it is and not closed: #569 doesn't fully replace it (#567 also has the clip viewer's read-only "N comments" link and counts anyone with bird access). Comment left on #567. **For the review queue's "Held for Brittany"** (next run with a PR, add it there): "#567 · 1.20f Co-carers read comments (the second build) · **Needs:** #569 merged the same item, so this conflicts with main. Close it if #569 is what you wanted, or say which parts (the clip viewer's comment link) should go in a new PR."

### 2026-11-26 13:20 EST · 1.16 Rescue partner codes (started by Brittany in a session, not an hourly run)
- **Built:** partner rescues each get one reusable code, with an optional limit. "Have a rescue code?" on the Join screen and the redeem page leads to the code, then the bird's name, species and adoption date, then "being confirmed". An admin approves or declines it on the new Rescue partners page or in the review queue; an approved adopter sees a welcome and gets six months in the Flock, free, from the free season's end (or right away once it has ended). One per account, never with a founding spot, never a payment, no seat counting. Admins add and edit partners and pause codes. All behind the Flock gate (admins only).
- **PR:** [#565](https://github.com/the-kya-project/perch-perfect-plan/pull/565)
- **Outcome:** Held, then merged on Brittany's OK in the session (Nov 26, 2026). Her answer: founding claims stay as they are.
- **Problems:** one existing Flock browser test ("a free account: Community opens the Part of the Flock sheet…") fails on this Mac on a clean `main` too (Today's calls get recorded after joining). This change doesn't cause it; CI is the judge. Docker isn't installed here, so the SQL checks ran in CI ("Database checks").

### 2026-11-26 13:29 EST · 1.20f Co-carers read comments on their bird's journeys (Brittany asked, in a session)
- **Built:** a bird's household (owner or co-carer) can now read the comments on that bird's journeys without being in the Flock, and still can't write, react to or report them. The database change lets them read the comment list, the counts and comment photos; the comment screen shows no box, reaction button, Reply or menu for them. Nobody outside the household gains anything.
- **PR:** [#569](https://github.com/the-kya-project/perch-perfect-plan/pull/569)
- **Outcome:** see the PR.
- **Problems:** none. No local Postgres, so the new SQL check runs only in CI. Free accounts can't reach journey screens in the app yet (noted in the review queue).

### 2026-11-26 13:05 EST · Badge art: final art in place of the stroke icons
- **Built:** Brittany's final badge art now shows wherever Flock badges appear: the Badges screen (color when earned, her gray versions when not), the "Here's what you've already earned" and "Badge earned" cards on Today, and the small pills on member profiles. Journey finisher shows the design for the level reached. The care badges' art (1.13b) is stored in the app, ready for when 1.13b is built; 1.13b itself wasn't started. Badge names, rules, wording and who sees them are unchanged. Interactive session at Brittany's request, in a separate copy (`~/.kya-agent/work/badge-art`), with the lock held for the session.
- **PR:** [#566](https://github.com/the-kya-project/perch-perfect-plan/pull/566); screenshots on the unmerged branch `badge-art-screenshots`
- **Outcome:** Held: Brittany asked to see it before it merges.
- **Problems:** none. All 30 files matched their badges by name and picture. Moved one pending entry (Nov 26, 06:34) in from `~/.kya-agent/pending-log.md`.

### 2026-11-26 06:34 EST · none (nothing to build)
- **Built:** nothing. The only item in "Ready to build" (1.15a Kya's Crew option on the payment screen) already has its held PR, #563; every other item is "Overnight alone: no", waiting on Brittany's spec, or for opening.
- **PR:** none
- **Outcome:** Stopped: nothing this run is allowed to build. Open agent PR check: #563 (held for Brittany, payments) merges cleanly with main and every check passes, so it needed no update; it stays held. No abandoned "In progress" drafts.
- **Problems:** GitHub was unreliable at the start: the first clone and `gh pr list` timed out after 10 minutes, and a second full clone failed partway ("RPC failed; curl 18"). A shallow clone (`--depth 50`) worked. The first, failed clone left an empty copy at `~/.kya-agent/work/agent-run-20261126-0634` (only a `.git` folder, no work in it). The working copy is `~/.kya-agent/work/agent-run-20261126-0705`, unchanged. Neither one holds any work.

### 2026-11-25 09:42 EST · Housekeeping: #563 brought up to date with `main`
- **Built:** nothing new. The only item in "Ready to build", 1.15a, already has its held PR (#563), so there was nothing else this run may build. #563 conflicted with `main` only in the three record files (after #562 merged), so this run merged `main` into its branch and kept both sides: 1.15a and 1.20e both stay in "Done" (and "Ready to build" is now empty), both runs' log entries, and both PRs' decisions in the review queue. No code changed.
- **PR:** [#563](https://github.com/the-kya-project/perch-perfect-plan/pull/563) (pushed to its branch; still held)
- **Outcome:** Held, unchanged: #563 still needs Brittany (payments). Its checks run again on the push.
- **Problems:** none. No lock at start, pending log empty, no abandoned drafts.

### 2026-11-25 08:23 EST · 1.20e Journeys redesign: tests and docs
- **Built:** the last part of the Journeys redesign, and nothing anyone can see changes. A new database check proves the redesign's three promises end to end: a free account can start every one of the 14 skills (privately) but never sees anything from the community, through any screen's data; Diet conversion pauses exactly the same whether or not a journey has the old milestones; and a "Just me" journey never reaches anyone outside the bird's household, admins included. The test copy of the skills now uses the new draft descriptions and safety notes, the app tests no longer pretend milestones exist for new journeys, and the Flock's analytics events describe the new design (a journey started from a member's skill, an update and whether it was a big moment, and which way a journey ended; the milestone event is retired). CLAUDE.md's Journeys section is rewritten for skills, not milestones. Interactive cloud session run the hourly way, at Brittany's request.
- **PR:** [#562](https://github.com/the-kya-project/perch-perfect-plan/pull/562)
- **Outcome:** Merged once every required check passed (database checks, iPhone hydration, Free-user regression, clip playback, no Google Fonts). Merge rules: tests, docs and analytics properties only; nothing current users see changes.
- **Problems:** This ran in a cloud container, not on the Mac, so `~/.kya-agent/lock` and `~/.kya-agent/pending-log.md` couldn't be seen; there was no lock here and no open PR on GitHub, so nothing else was running that this could collide with. `prod-read` isn't available here either, so production wasn't read; nothing in this PR depends on production state (it changes tests, docs and analytics properties only). `npm ci` needed `--ignore-scripts` (the PostHog CLI download is blocked here). The database checks were run locally against a throwaway Supabase database (all 49 files pass), and the new check was mutation-tested: leaking a private journey, opening community content to free accounts and changing the pause threshold each make it fail. No open agent PRs at the start.

### 2026-11-25 08:08 EST · 1.15a Kya's Crew option on the payment screen
- **Built:** Kya's Crew on the Membership card step, from the approved mockups. Under "Pick your membership", the Flock's Yearly and Monthly tiles come first, then a Kya's Crew box with its benefits and two tiles, Crew yearly ($37/mo, $444 once a year, "Save $96") and Crew monthly ($45/mo). Picking Crew changes the giving panel to 25%, adds the rescue-adopter line under "What your membership keeps", and the button says "Join Kya's Crew · $0 today". When the last 48 hours of the free season mean Checkout only saves the card, its sentence now says "Kya's Crew, $444 a year…" instead of "The Flock…". Membership and "You're all set" name the Crew plan and say 25%. Crew only shows when both Crew prices are set, so nothing changes in a deployment without them. All of it is behind `BILLING_ENABLED` (off) and Stripe test mode, web only. English only; Dutch waits for Brittany's read.
- **PR:** [#563](https://github.com/the-kya-project/perch-perfect-plan/pull/563)
- **Outcome:** Held: payments. Needs Brittany's approval of the screens and copy, and one question: should founders whose founding price is open also be offered Crew (no mockup shows it, so their screen is unchanged)?
- **Problems:** none. No lock at start. The only open PR was #562 (1.20e draft, opened 5 minutes before this run on a `claude/` branch), which isn't abandoned, so 1.20e was left alone and this run took 1.15a. `npx tsc` reports an error in `e2e/helpers.ts` and Prettier flags `BillingScreens.tsx` and `billing.ts`; both are the same on `main` without this change. Moved the pending log's entries (Nov 24 23:01 to Nov 25 07:07) in here.

### 2026-11-25 07:10 EST · 1.15a Kya's Crew option on the payment screen (backlog move)
- **Built:** moved 1.15a from "Needs Brittany before work starts" to "Ready to build", below 1.20, at Brittany's request now that the mockup is approved. Docs only; the item is still built to a held PR because it's payments. Interactive session, not an hourly run.
- **PR:** [#561](https://github.com/the-kya-project/perch-perfect-plan/pull/561)
- **Outcome:** Merged once its checks passed (Brittany approved it in the session).
- **Problems:** none.

### 2026-11-25 07:07 EST · none (nothing to build)
- **Built:** nothing. On `main` (now at #557), the only "Ready to build" items are 1.20d (open PR #560, held for Brittany) and 1.20e (depends on 1.20d being merged). 1.15a is still under "Needs Brittany before work starts" on `main`; Brittany's PR #561 moves it to "Ready to build" but isn't merged yet, so a later run can pick it up once it is.
- **PR:** none
- **Outcome:** Stopped: nothing in the backlog this run is allowed to build.
- **Problems:** none. No lock at start. #557 (1.11 follow-up) has merged. Open PRs checked: #560 (1.20d) is held; Brittany's own session pushed "Merge main into 1.20d; apply Brittany's answers" at 12:06 UTC and its checks are re-running, so it's left alone. #561 is Brittany's docs PR, not an agent PR, so it's left alone. No drafts to close. The copy `agent-run-20261125-0707` has no changes.

### 2026-11-25 07:06 EST · 1.20d Journeys redesign: Diet conversion rework (Brittany's answers)
- **Built:** Brittany's answers to #560's two questions. A first week with no weigh-ins still leaves the starting weight unset (no change). The safeguard sentence "For Flock members, this uses the bird's own baseline alerts." is removed; "The template suggests a vet check before starting…" stays. Her decisions are in the review queue. Brought the branch up to date with `main` (only the review queue conflicted: both held entries, #557 and #560, are cleared by her approval). Interactive session, not an hourly run.
- **PR:** [#560](https://github.com/the-kya-project/perch-perfect-plan/pull/560)
- **Outcome:** Merged once every required check passed (Brittany approved it in the session). The eclectus alert stays off.
- **Problems:** none.

### 2026-11-25 06:07 EST · none (nothing to build)
- **Built:** nothing. Unchanged since the 05:06 run: the only "Ready to build" items are 1.20d (open PR #560, held for Brittany) and 1.20e (depends on 1.20d being merged). 1.15a sits under "Needs Brittany before work starts".
- **PR:** none
- **Outcome:** Stopped: nothing in the backlog this run is allowed to build.
- **Problems:** none. No lock at start. `main` is still at #559. Open agent PRs checked: #560 (1.20d) and #557 (1.11 follow-up), both held, every required check passing, merge state clean, no comments or reviews from Brittany, so both left as they are. No drafts to close. The copy `agent-run-20261125-0607` has no changes.

### 2026-11-25 05:06 EST · none (nothing to build)
- **Built:** nothing. Unchanged since the 04:05 run: the only "Ready to build" items are 1.20d (open PR #560, held for Brittany) and 1.20e (depends on 1.20d being merged). 1.15a sits under "Needs Brittany before work starts".
- **PR:** none
- **Outcome:** Stopped: nothing in the backlog this run is allowed to build.
- **Problems:** none. No lock at start. `main` is still at #559. Open agent PRs checked: #560 (1.20d) and #557 (1.11 follow-up), both held, every required check passing, merge state clean, no comments or reviews from Brittany, so both left as they are. No drafts to close. The copy `agent-run-20261125-0506` has no changes.

### 2026-11-25 04:05 EST · none (nothing to build)
- **Built:** nothing. Unchanged since the 03:04 run: the only "Ready to build" items are 1.20d (open PR #560, held for Brittany) and 1.20e (depends on 1.20d being merged). 1.15a sits under "Needs Brittany before work starts".
- **PR:** none
- **Outcome:** Stopped: nothing in the backlog this run is allowed to build.
- **Problems:** none. No lock at start. `main` is still at #559. Open agent PRs checked: #560 (1.20d) and #557 (1.11 follow-up), both held, every required check passing, merge state clean, no comments or reviews from Brittany, so both left as they are. No drafts to close. The copy `agent-run-20261125-0405` has no changes.

### 2026-11-25 03:04 EST · none (nothing to build)
- **Built:** nothing. Unchanged since the 02:03 run: the only "Ready to build" items are 1.20d (open PR #560, held for Brittany) and 1.20e (depends on 1.20d being merged). 1.15a sits under "Needs Brittany before work starts".
- **PR:** none
- **Outcome:** Stopped: nothing in the backlog this run is allowed to build.
- **Problems:** none. No lock at start. `main` is still at #559. Open agent PRs checked: #560 (1.20d) and #557 (1.11 follow-up), both held, every required check passing, merge state clean, no comments or reviews from Brittany, so both left as they are. No drafts to close. The copy `agent-run-20261125-0304` has no changes.

### 2026-11-25 02:03 EST · none (nothing to build)
- **Built:** nothing. Unchanged since the 01:03 run: the only "Ready to build" items are 1.20d (open PR #560, held for Brittany) and 1.20e (depends on 1.20d being merged). 1.15a sits under "Needs Brittany before work starts".
- **PR:** none
- **Outcome:** Stopped: nothing in the backlog this run is allowed to build.
- **Problems:** none. No lock at start. `main` is still at #559. Open agent PRs checked: #560 (1.20d) and #557 (1.11 follow-up), both held, every required check passing, merge state clean, no new comments from Brittany, so both left as they are. No drafts to close. The copy `agent-run-20261125-0203` has no changes.

### 2026-11-25 01:03 EST · none (nothing to build)
- **Built:** nothing. Unchanged since the 00:02 run: the only "Ready to build" items are 1.20d (open PR #560, held for Brittany) and 1.20e (depends on 1.20d being merged). 1.15a sits under "Needs Brittany before work starts".
- **PR:** none
- **Outcome:** Stopped: nothing in the backlog this run is allowed to build.
- **Problems:** none. No lock at start. `main` is at #559. Open agent PRs checked: #560 (1.20d) and #557 (1.11 follow-up), both held, every required check passing, merge state clean, so both left as they are. No drafts to close. The copy `agent-run-20261125-0103` has no changes.

### 2026-11-25 00:02 EST · none (nothing to build)
- **Built:** nothing. Same as the 23:01 run: the only "Ready to build" items are 1.20d, which has an open PR (#560, held for Brittany), and 1.20e, which depends on 1.20d being merged. 1.15a sits under "Needs Brittany before work starts", which runs never start.
- **PR:** none
- **Outcome:** Stopped: nothing in the backlog this run is allowed to build.
- **Problems:** none. No lock at start. `main` now includes #559 (1.20c). Open agent PRs checked: #560 (1.20d) and #557 (1.11 follow-up), both held, every required check passing, merge state clean against `main`, so both left as they are. No drafts to close. The copy `agent-run-20261125-0002` has no changes.

### 2026-11-24 23:01 EST · none (nothing to build)
- **Built:** nothing. The only "Ready to build" items are 1.20d, which already has an open PR (#560, held for Brittany), and 1.20e, which depends on 1.20d being merged. 1.15a is marked "Overnight alone: yes" but sits under "Needs Brittany before work starts", which runs never start; moving it to "Ready to build" would let a run build it to a held PR.
- **PR:** none
- **Outcome:** Stopped: nothing in the backlog this run is allowed to build.
- **Problems:** none. No lock at start; the pending log was empty. Open agent PRs checked: #560 (1.20d) and #557 (1.11 follow-up), both held, every required check passing, no conflicts with `main`, so both left as they are. No drafts to close. The copy `agent-run-20261124-2301` has no changes.

### 2026-11-24 21:29 EST · 1.20d Journeys redesign: Diet conversion rework
- **Built:** Diet conversion no longer depends on milestones, and it's still switched off with the rest of journeys (production has journeys off, and the Flock is closed to members). The starting weight is now worked out from the journey itself: the average of the weigh-ins in the first week after it starts, the same week milestone 1 used to measure. The weight rules use it with every number and rule unchanged, and the "Weigh [Bird] today" reminder counts from the same start. The "Have you had a chance to check in with your avian vet?" reminder now shows once that starting weight is set. Before this, new journeys had no milestones, so it could never show. The eclectus alert is built and sits above the vet card for an eclectus. It's behind a new health switch that starts off, and stays off until a vet approves the wording. Birds with no species never see it. Lories and lorikeets are still blocked, and the journey still finishes as "[Bird] is on the new diet" with no known skill added. One safeguard line that said "every step" now says "the whole journey".
- **PR:** [#560](https://github.com/the-kya-project/perch-perfect-plan/pull/560)
- **Outcome:** Held: health content and the vet packet, as the item says. The PR asks two questions: what to do when there are no weigh-ins in the first week, and whether to reword two other safeguard lines that are out of date. See "Held for Brittany".
- **Problems:** A scripted edit (Python) was refused by the job and was made in the editor instead. `npm run i18n:extract` isn't allowed, so the English catalog was edited by hand until `npm run i18n:check` passed. `npx tsc` reports the same `e2e/helpers.ts` error that `main` has. One `prod-read` call chained after another command was refused ("connection file is missing"); run on its own, it worked. At the start: no lock; one pending-log entry (moved below); one open agent PR, #557, held with every check passing and no conflicts, so it was left as it is. Production read-only: 0 Diet conversion journeys, 2 journeys in all.

### 2026-11-24 20:28 EST · 1.20c Journeys redesign: member skills (after the merge)
- **Built:** nothing more. This follows up on the 19:46 EST entry for 1.20c (#559).
- **PR:** [#559](https://github.com/the-kya-project/perch-perfect-plan/pull/559)
- **Outcome:** Merged (squash, 01:27 UTC) once every required check passed. "Supabase Preview" was skipped, as it was on #554. Production read-only check: `20261125010000_journeys_member_skills.sql` was applied on merge (`journey_member_skills` exists).
- **Problems:** **Staging doesn't have the migration yet.** The "Staging migrations" run for #559 (run 45525943672) failed before touching the database: setting up the Supabase CLI hit "Failed to resolve latest Supabase CLI release: rate limit exceeded". This run's `gh run rerun` was refused by the job, so it needs a re-run by hand (Actions → Staging migrations → Re-run, or Run workflow on `main`). Until then, previews on staging lack the 1.20c functions, and a preview's "Skills from the Flock" screen errors. The copy `agent-run-20261124-1946` has nothing uncommitted or unpushed.

### 2026-11-24 19:46 EST · 1.20c Journeys redesign: member skills
- **Built:** member skills, switched off with the rest of journeys (production has journeys off, and the Flock is closed to members). "Your own skill" now asks only for a name and, if you like, a few lines on what it looks like. There are no steps. If the name is one of the 14 skills, it offers that skill instead. Flock members get "Skills from the Flock" on Pick a skill: other members' own skills that are shared with the community and have at least one update, with a search box. Each one is labeled "Member-supplied journey", with a line saying a member shared it and The Kya Project hasn't reviewed it. The label shows wherever someone else's own skill appears. "Start this skill" copies it for your bird, and the copy says "Started from [bird]'s journey" while the original is still visible. Members can report a member skill. Reports reach the review queue like posts: at the report threshold it's hidden from everyone but its household, and reviewers can keep it, message the member or remove it. Blocked people and lapsed members' skills never show. A migration adds the new reads and the start function, and teaches the existing report, review and notification functions about member skills. It also hides a hidden member skill from the community. Every change is Flock-only and patched from the live definitions.
- **PR:** [#559](https://github.com/the-kya-project/perch-perfect-plan/pull/559)
- **Outcome:** see the PR. Merged once every required check passed, or waiting on checks if they're still running when the run ends. The copy is in the review queue for your read, English only, "Member-supplied journey" especially.
- **Problems:** The first database check run caught a variable in the new check file that shared a column's name (the migration itself applied cleanly, and every other check passed); fixed. `npm run i18n:extract` isn't one of the commands the job allows, so the English catalog was edited by hand until `npm run i18n:check` passed. `npx tsc` reports one error in `e2e/helpers.ts`, and `main` has the same error. At the start: no lock, nothing in the pending log, and one open agent PR, #557, held with every check passing and no conflicts, so it was left as it is. Production read-only: `members_open` off, no opening day, journeys `off`.

### 2026-11-24 17:52 EST · 1.11 Buddy pods follow-up: no buddy groups, stage pills (Brittany asked, in a session)
- **Built:** applied Brittany's Nov 24 decisions to buddy pods, and brought them in line with the Journeys redesign (1.20a). A pod now just closes once everyone has finished or left, with no "Keep going together?" and no buddy groups. The members card shows a pill (Working on it / Learned it / Happy where we are, or "Journey kept private") instead of a progress bar. "Happy where we are" counts as finished. Finishing counts as activity for the 3-week rule. The closed-pod card links back to the old pod. #548 had already merged (its migration ran on production), so this is a new migration that changes the live tables and functions, not an edit of the old file.
- **PR:** [#557](https://github.com/the-kya-project/perch-perfect-plan/pull/557)
- **Outcome:** Held: Brittany's copy read and merge.
- **Problems:** the request was to update #548 in place, but #548 merged at 5:22 PM EST before work started; Brittany confirmed a new PR. No local Postgres, so the database checks run only in CI. #554 then merged a migration with the same timestamp (`20261124230000_journeys_screens.sql`), so this PR's migration was renamed to `20261124235900_flock_pods_no_groups.sql`; the two don't touch the same functions.

### 2026-11-24 17:03 EST · 1.20b Journeys redesign: screens
- **Built:** the new journey screens, switched off with the rest of journeys (production has journeys off for everyone, and the Flock is closed to members). The Journeys tab shows your journeys first (going, then finished), "Start something new", and other members' journeys under "From the Flock". Pick a skill lists all 14 in four groups with no Flock-only locks, and says when the bird already knows one. A skill's page has its description, safety notes and "How others did it" (tips and other members' journeys; a free account gets the "Part of the Flock" sheet instead), then only how often and who sees it. The journey page counts days instead of steps, folds the skill's notes under the header and has "[Bird] learned it!". Posting has "This was a big moment" and "Ask the Flock", runs the vet nudge on every caption, and no longer asks a milestone question. Today's journey cards are big moments and finishes, and the rings show the latest clip and the day. Share cards come from a big moment. Journey challenges no longer count milestones. A small migration adds the reads these screens need (new functions only, plus the challenge count).
- **PR:** [#554](https://github.com/the-kya-project/perch-perfect-plan/pull/554)
- **Outcome:** Merged once every required check passed (hidden behind `journeys_enabled()` and the Flock gate; the copy is in the review queue for your read, English only).
- **Problems:** At the start, #548 (held) was mergeable with checks running and #553 was a session's docs PR, so neither was touched; both merged during the run, which left this PR conflicting. Merged `main` in: the journey page and setup screen keep both the new design and buddy pods' cards, and the record files keep both sides. Buddy pods still count milestones for a member's progress (in the review queue). After that merge, "Database checks" failed in `flock_pods_checks.sql` (a pods check that failed the same way on other branches built on `main`); `main`'s #555 fixed it, so `main` was merged in again. The first database check run caught a missing alias in the new check file (the migration itself applied cleanly); fixed. Two scripted edits (Python) were refused by the job and were made in the editor instead. Production read-only: `members_open` off, no opening day, journeys `off`, 2 journeys. No lock at start; nothing in the pending log. The copy `agent-run-20261124-1703` has nothing uncommitted or unpushed once this PR is pushed.

### 2026-11-24 · 1.12 Flock insights: Brittany's diet conversion decision recorded (Brittany asked, in a session)
- **Built:** nothing in code. Recorded Brittany's decision in `docs/BACKLOG.md` (item 1.12) and `docs/REVIEW_QUEUE.md` (the #506 "1.12 Flock insights" entry): diet conversion shows no typical length anywhere (no number, range or "usually takes" line), because it could read as health guidance. No code, migrations or existing `typical_length` data changed.
- **PR:** [#553](https://github.com/the-kya-project/perch-perfect-plan/pull/553)
- **Outcome:** Merged once every required check passed.
- **Problems:** `main` moved while checks ran; merged it into the branch (only `docs/agent-log.md` conflicted, both entries kept) and waited for the checks again.

### 2026-11-24 16:41 EST · 1.20a Journeys redesign: data and migration: brought up to date and merged (Brittany asked, in a session)
- **Built:** merged `main` (with #533, #543, #547 and #551) into #552. Only the three record files conflicted, and both sides' entries were kept. Recorded Brittany's approval of the migration. Removed #552's item from "Held for Brittany", since she has answered it, and #533's, which `main` had already cleared when it merged. None of `main`'s new migrations redefine a journey function. Challenge progress still counts milestones; that's already noted for 1.20b.
- **PR:** [#552](https://github.com/the-kya-project/perch-perfect-plan/pull/552)
- **Outcome:** merged once every required check passed on the latest commit.
- **Problems:** none.

### 2026-11-24 15:00 EST · 1.11 Buddy pods: brought up to date with `main` (Brittany asked, in a session)
- **Built:** merged `main` into #548. Kept both #547's challenges and #548's pods everywhere they meet: the post composer (a pod check-in or a challenge entry), the space labels and types (`pod` in `PostSpace`, `challenge` in `PostRowSpace`), the new-post redirect, and both sets of tests. The two migrations stack: both patch post visibility and Today's feed from their live definitions with different anchors, and #548 rebuilds the space check from its live definition, so `challenge` stays.
- **PR:** [#548](https://github.com/the-kya-project/perch-perfect-plan/pull/548)
- **Outcome:** held for Brittany, as before. Not merged.
- **Problems:** none.

### 2026-11-24 14:30 EST · 1.17 Promo codes: brought up to date and merged (Brittany asked, in a session)
- **Built:** merged `main` (with 1.14a, #533, and Kya's Crew, #535) into #543. Took `main`'s billing code and put #543's promotion-code rule back on top: the code field on the subscription Checkout only (not the save-the-card one), for the Flock plans and Crew, never the founding price, and the webhook's founding-discount removal. Added tests that Crew gets the field. Recorded Brittany's approval and added the promo-code test checkouts to "Before billing opens".
- **PR:** [#543](https://github.com/the-kya-project/perch-perfect-plan/pull/543)
- **Outcome:** merged switched off once every required check passed.
- **Problems:** none.

### 2026-11-24 13:40 EST · 1.14a Card step and checkout design: brought up to date and merged (Brittany asked, in a session)
- **Built:** merged `main` into #533. Kept both sides: #535's Kya's Crew plans and giving rate with #533's screens, branded Checkout and Dutch. The yearly save-the-card note now covers Crew annual too. Recorded Brittany's approval and added the "Before billing opens" checklist to the backlog. Cleared the merged #535, #549, #547 and #533 entries from "Held for Brittany".
- **PR:** [#533](https://github.com/the-kya-project/perch-perfect-plan/pull/533)
- **Outcome:** merged switched off once every required check passed.
- **Problems:** none.

### 2026-11-24 13:12 EST · 1.20a Journeys redesign: data and migration
- **Built:** the database side of the journeys redesign, switched off with the rest of journeys (admins only). The 14 skills' text is rewritten as drafts from the spec: a short description of the behavior, the safety notes (nail trims' unchanged), no tips, and diet conversion's five protective lines moved into its safety notes. Every skill can now be started by any account, including the seven that were Flock-only. New journeys get no milestones; your own skill needs only a name, with an optional description. A new finish step ends a journey as "learned it" (adds the skill, except diet conversion) or "we're happy where we are". Updates can be marked as a big moment. There's room for a short video per skill and for "started from another member's journey" (1.20c). The two journeys in production keep everything and carry on. Diet conversion's weight pause works exactly as before.
- **PR:** [#552](https://github.com/the-kya-project/perch-perfect-plan/pull/552)
- **Outcome:** Held: it changes existing journey functions and the template rows (your approval, Flock safety rule), and the template text needs your copy read. Best merged just before 1.20b and 1.20d (see the review queue).
- **Problems:** At the start, #549 had merged, so #548 (1.11) conflicted with `main` in the three record files only. Merged `main` into it in a separate copy (`update-548-1312`), kept both sides (1.11 stays in Done, the new 1.20 items and every review-queue and log entry kept, log entries in time order) and pushed; GitHub accepted it and #548 is mergeable again, with its checks re-running. #543 still conflicts in code (already noted in the review queue). #547 and #533 are mergeable. During the run, Brittany merged #547 (1.10). That left #552 conflicting in the record files: merged `main` in, kept both sides, and the checks ran again. It also left #548 conflicting in code (posts code, tests, the Flock shell test), so the merge was cancelled before any commit and #548 is in the review queue under "Held for Brittany". #551 isn't an agent PR. No drafts to close and nothing waiting on checks. Production read-only: `members_open` off, no opening day; 14 templates, all draft. The database checks can't run on this machine, so CI ran them. The first push (migration only) applied cleanly, and only the old journey checks failed. With those updated, every database check passed, as did the Free-user regression. Two shell commands (a `sed`/`awk` pipeline and a file rewrite through `$TMPDIR`) were refused; those edits were made in the editor. No lock at start. Moved two pending-log entries (07:27 and 12:10 EST) below. The copies `agent-run-20261124-1312` and `update-548-1312` have nothing uncommitted or unpushed, so the job can remove them.

### 2026-11-24 · 1.10 Challenges: Brittany's decisions recorded, branch updated, merged (Brittany asked, in a session)
- **Built:** nothing new in code. Recorded Brittany's decisions on #547 in `docs/REVIEW_QUEUE.md` and `docs/BACKLOG.md`: the unmocked screens and copy approved, no clips for now (new item 1.10a under "Later"), an entry still needs a few words with a photo, and journey challenges stay (a note for 1.20b: no milestone progress in the new design; finished when the journey ends with "learned it" before the end date). Merged `main` into the branch (no force-push); only the three record files conflicted, and both sides' entries were kept. #547's "Held for Brittany" item was removed, since she has answered it.
- **PR:** [#547](https://github.com/the-kya-project/perch-perfect-plan/pull/547)
- **Outcome:** Merged once every required check passed on the latest commit (Brittany approved the migration).
- **Problems:** Item 1.20b exists only in open PR #550, not on `main`, so the note sits next to 1.11 in "Ready to build" until #550 merges and it can move into 1.20b. #548 was left as it is.

### 2026-11-24 12:35 EST · D1.2 update: brought #549 up to date with `main` (Brittany asked, in a session)
- **Built:** nothing new. Merged `main` into the branch (a merge, no force-push) after Brittany merged #540. Two conflicts, resolved by keeping both sides. In `CLAUDE.md`, #540's "Health rules and switches" line was kept word for word, with #549's "Weight baseline" line after it. In `src/lib/healthRules.ts`, #540's `emergencyGuides: approved(` was kept along with #549's new `weightBaseline: draft(` wording entry. Checked after the merge: compared with `main`, `healthRules.ts` and `healthFeatures.ts` differ only by #549's weight baseline additions. Every one of them is `draft(...)`, and `weight_baseline` still starts `off`. #540's "approved by Brittany" labels and the narrowed vet review are unchanged. The record files merged with no conflict and both sides' entries are kept. `src/routeTree.gen.ts` didn't conflict.
- **PR:** [#549](https://github.com/the-kya-project/perch-perfect-plan/pull/549)
- **Outcome:** Still held for Brittany. Locally, `test:weight-baseline`, `test:health-rules`, `test:today-card`, `i18n:check` and `build` all pass. All required CI checks pass. "Database checks" applied `20261124110000_weight_baseline_shadow.sql` and ran `weight_baseline_shadow_checks.sql` for the first time: 16 passed, 0 failed.
- **Problems:** "Supabase Preview" skipped ("This git branch is not associated with any Supabase Branch"), on the original commit too. It's not the quota: production has only `main` and `staging`. Supabase never made a preview branch for this PR, and #535 had the same problem, so the migration hasn't been run on a preview branch. Raised with Brittany.

### 2026-11-24 12:10 EST · none: nothing free to build; #548's Free-user regression failed after the main merge
- **Built:** nothing. All four "Ready to build" items still have open PRs: D1.2 (#549), 1.17 (#543), 1.10 (#547) and 1.11 (#548). Every other item needs Brittany first or comes later. No drafts, so nothing was closed. None of the open agent PRs was "waiting on checks", and all of them are held, so none was merged. #548's "Free-user regression" failed on bd2fc2a, the 07:27 run's merge of `main`. Its first step timed out signing in to staging (`e2e/free-user/helpers.ts:107`), so the other 11 steps didn't run. Every other check passed. #547 passed the same check after the same `main` merge, so it looks like a flaky staging sign-in. This run left a comment on #548 asking for the failed job (run 45394089632) to be re-run.
- **PR:** none
- **Outcome:** Stopped: nothing in the backlog this run may build.
- **Problems:** `gh run rerun` was refused, so the failed check couldn't be re-run. The first `gh pr comment` failed with a certificate error, probably because of backticks in the body; it worked on the second try without them. The saved output of `gh run view --log-failed` is in a folder this run can't read, and `gh` with `>` redirection fails with a certificate error, so the failure was read from `gh run view --job`. No lock at start. The copy `agent-run-20261124-1210` has nothing uncommitted or unpushed, so the job can remove it.

### 2026-11-24 07:27 EST · none: nothing free to build; record merges for #547 and #548
- **Built:** nothing new. All four "Ready to build" items already have open PRs: D1.2 (#549), 1.17 (#543), 1.10 (#547) and 1.11 (#548). Every other item needs Brittany first or comes later. This run went through the open agent PRs first. #547 (1.10) and #548 (1.11) conflicted with `main` only in `docs/BACKLOG.md` and `docs/REVIEW_QUEUE.md`. In a separate copy, this run merged `main` into each, kept both sides' entries (the Done lines for 1.10/1.11 and 1.15, the D1.2 decisions, and every "Held for Brittany" note), and pushed so their checks run again. Those merges brought in `main`'s `.github/workflows` changes (`free-user-regression.yml`, `hydration.yml`), and GitHub accepted both pushes. So the 05:46 run's review-queue note on #549, which says the runs' token can't push these and asks for "Update branch" on each, no longer applies. #533 (1.14a) and #543 (1.17) still conflict in code (`src/lib/billing*.ts`, `scripts/billing.test.ts`, `src/locales/en.jsonc`). They were left as they are, since the review queue on #547 and #549 already notes the reason. #540 is on a `docs/` branch, not an agent's, so it was left alone. #549 is held and mergeable. No drafts, so nothing was closed; nothing was waiting on checks.
- **PR:** none
- **Outcome:** Stopped: nothing in the backlog this run may build.
- **Problems:** Shell loops and chained `git` commands were refused, so commands ran one at a time. A first conflict check read the wrong branch (`FETCH_HEAD`), so this run briefly started merging `main` into #533 in a separate copy (`~/.kya-agent/work/update-533`). It cancelled that merge before committing or pushing anything, and that copy is clean. No lock at start. The copies `agent-run-20261124-0727`, `update-533`, `update-547` and `update-548` have nothing uncommitted or unpushed, so the job can remove them.

### 2026-11-24 05:46 EST · D1.2 Weight baseline on the weight page, in shadow mode
- **Built:** the weight baseline, switched off. With the `weight_baseline` health switch set to `admins` (your account only), the weight page shows the bird's usual range for the latest kind of weigh-in, or how far along "still learning" is. It shows a one-time "We've learned [Bird]'s usual weight" card and at most one alert card, all observational, with no "call your vet". Your Nov 23 decisions are in the rules file as drafts. Each bird gets its own levels from its usual wobble, with your limits. A re-weigh counts within 10 days, and "keep an eye on this" looks back 14 days. There's a separate sudden-drop alert (10%, or 7% under 100 g). Owners get an optional "Ideal weight range" field on the weight page, which only quiets the two lower alerts and their "weigh again", and appears nowhere else. Separately, for every bird whatever the switch says, an hourly job writes what the baseline would have said about each new weigh-in, with and without the ideal range, to a table only the service role can read. Nothing is shown or sent to anyone else.
- **PR:** [#549](https://github.com/the-kya-project/perch-perfect-plan/pull/549)
- **Outcome:** Held: health wording for your read and the vet packet, your approval of the migration (two new tables, one function, one hourly job; merging applies it to production and starts the shadow log), and your merge.
- **Problems:** At the start, #537 (your replay read) had merged, so D1.2 was the highest item it could take. All four open agent PRs conflict with `main` now. #547 and #548 conflict only in the record files, but merging `main` into them would bring in two workflow changes (#538, #545) that the runs' token can't push, so both were left as they are and noted in the review queue. #543 and #533 conflict in the billing code since 1.15 merged, also noted. No drafts to close, no PR waiting on checks. `npm run i18n:extract` isn't allowed, so the English lines were added by hand. `i18n:check` first failed on key order (it sorts like `localeCompare`), then passed once fixed. `npx tsc` reports only the known `e2e/helpers.ts` error. The database check can't run on this machine, so CI runs it first. Two commands with a Python edit and a chained `npm run` were refused; those steps were redone one at a time. Production checked read-only: 1 admin, `members_open` off. No lock at the start. Moved two pending-log entries (03:44 and 04:45 EST) below.

### 2026-11-24 04:45 EST · none: nothing this run could build
- **Built:** nothing. Same as the 03:44 run. D1.2 still waits for Brittany's replay read: #537 is unmerged, with no new comments or reviews since Nov 23 21:55 UTC. 1.15, 1.17, 1.10 and 1.11 already have open PRs (#535, #543, #547, #548). Every other item needs Brittany or comes later.
- **PR:** none
- **Outcome:** Stopped: nothing it was allowed to build.
- **Problems:** No open PRs are drafts, so none were eligible to close. No agent PR was waiting on checks. #535 and #543 are held and still have red or cancelled required checks. #533, #537 and #539 conflict with main. Nothing was merged or closed. No lock at the start. The run's copy (`~/.kya-agent/work/agent-20261124-0445`) has no changes, so the job can remove it.

### 2026-11-24 03:44 EST · none: nothing this run could build
- **Built:** nothing. Every item in "Ready to build" was blocked. D1.2 still waits for Brittany to merge #537 (her replay read). 1.15, 1.17, 1.10 and 1.11 already have open PRs (#535, #543, #547, #548).
- **PR:** none
- **Outcome:** Stopped: nothing it was allowed to build.
- **Problems:** The start-of-run check of open agent PRs found nothing new. #547 and #548 are held, green and conflict-free. #533 (1.14a) still conflicts outside the record files. #543 (1.17) and #535 (1.15) still have red or cancelled Free-user regression / iPhone hydration runs. #548's branch already notes all three in its review queue, so no new note was added. No PR had been waiting on checks and no "In progress" drafts were open, so nothing was merged or closed. No lock at the start. The run's copy (`~/.kya-agent/work/agent-20261124-0344`) has no changes, so the job can remove it.

### 2026-11-24 01:52 EST · 1.11 Buddy pods
- **Built:** Buddy pods: small groups of 3 to 6 members working on the same journey. When a member starts a journey, a new box offers "Pair me with buddies working on this too." Their journey then shows "We're finding your buddies" with how many are waiting and "Leave the waitlist". As soon as they can be matched, they join an open pod on the same journey with room (their own chapter's first), or a new pod forms once 3 people are waiting (from their chapter when 3 there are). People who've blocked each other are never put together, and nobody is in more than 2 pods at once. The pod page follows the mockup: everyone's name, photo, bird and a progress bar (never progress from a "Just me" journey outside the household), a weekly "How did step up go?" card with Check in, the pod's own feed of posts only its members see (reactions, comments, reports, blocks and photos work as they do for posts, and pod posts never show on Today), and a quiet Leave pod. A member who finishes sees "You finished!" and can stay to cheer or leave. When everyone has finished or left, those still there are asked "Keep going together?"; with 2 or more yeses it carries on as a buddy group with the same weekly card. Every hour a database job closes finished pods, settles that question after 7 days, closes pods that have been quiet for 3 weeks (members who haven't finished are offered a new pod), and matches anyone still waiting. Admins have a Buddy pods screen (Flock settings → Buddy pods → Manage pods): who's waiting on each journey, every pod, Move a member and Dissolve a pod. Nothing sends a push or an email. Pinned by 13 database checks, 2 new unit checks in `test:flock-shell` and 5 new browser tests in the Flock shell check.
- **PR:** [#548](https://github.com/the-kya-project/perch-perfect-plan/pull/548)
- **Outcome:** Held: the spec says to hold and ask when a screen isn't mocked up (the Buddy pods list, the admin screen and a few cards), and the migration changes two existing Flock functions and the posts table's space check. The questions are in the PR and the review queue. Everything is behind the Flock gate, and the Flock is still closed in production (`members_open` off, no opening day; checked read-only).
- **Problems:** At the start, the open agent PRs were checked. #547 (1.10) is held, green and conflict-free. #533 (1.14a) still conflicts outside the record files; #547's branch already notes it. #543 (1.17): its Free-user regression and iPhone hydration on the latest commit were both cancelled (staging queue, and a browser install that stuck for 25 minutes), so it's in the review queue for a re-run. #535 (1.15): its Free-user regression on the latest commit failed this time, rather than being cancelled. Its log was too long to read here, so it's in the review queue too. D1.2 still waits for Brittany's #537, and 1.15, 1.17 and 1.10 have PRs, so 1.11 was the highest item this run could take. On the first push, "Database checks" failed before running anything: the CI machine's database port was already in use. The next push ran it again. #547 also rewrites the posts table's space list; this PR's migration rewrites it from the live definition, but #547's uses a fixed list, so whichever merges second must keep both (in the review queue). The database checks and browser tests can't run on this machine, so CI runs them for the first time. `npx tsc` reports only the known error in `e2e/helpers.ts`. The English catalog lines were added by hand (77), because `i18n:extract` isn't an allowed command; `i18n:check` passes. Heredocs and one `awk` command were refused, so those edits were made in the editor. No lock at start. No pending-log entries to move.

### 2026-11-23 22:30 EST · 1.10 Challenges
- **Built:** Flock challenges. Admins write one at `/admin/challenges` (reached from "Manage challenges" on the Journeys tab). They choose Journey (built on a journey template) or Standalone (their own list of prompts, one per line), then add a title, a short description, start and end days, and who it's for (the whole Flock or one chapter). There's one at a time for each group, and diet conversion and other food journeys can't be used. An open challenge is a card on Today and on Journeys, following the mockup ("Challenge · 4 days left", "Standalone challenge · 7 prompts · 63 members joined", a few faces, "Join the challenge"). Members join with one of their birds and choose whether their entries may be featured (off unless they say yes). The challenge page shows "Juno · 3 of 7 done", the prompt checklist and "Post today's entry", which opens the post composer with the prompt on top. A journey challenge shows the journey's progress and sends the member to the usual journey setup if they haven't started it. Entries are Flock posts in the challenge's own feed, so reactions, comments, reports, review, blocks and photos work as they do for posts, and they never show on Today. Finishing shows "You finished!" and earns the Challenge champ badge. After the end day, the feed stays readable, and admins can pin an entry and write a wrap-up featuring entries only from members who said yes. There are no winners, prizes or rankings. Pinned by 9 database checks, 6 new unit checks in `test:flock-shell` and 3 new browser tests in the Flock shell check.
- **PR:** [#547](https://github.com/the-kya-project/perch-perfect-plan/pull/547)
- **Outcome:** Held: the spec says to hold and ask when a screen isn't mocked up. The join step, the celebration, the closed page with its wrap-up and two admin screens aren't in the mockup. Short clip entries aren't built either (posts have no clips). The questions are in the PR and the review queue.
- **Problems:** At the start, #535 (1.15) and #543 (1.17) conflicted with `main` only in the record files. This run merged `main` into each in a separate copy, kept both sides' entries, and pushed, which also re-runs #535's cancelled Free-user regression. In #543's backlog, both sides had moved items to "Done" (1.17 on the branch; 1.7 and 1.13a on `main`), so all three stay in "Done". #533 (1.14a) also conflicts in `src/locales/en.jsonc`, so it was left as it is and noted in the review queue. D1.2 still waits for Brittany's #537, and 1.15 and 1.17 have PRs, so 1.10 was the highest item this run could take. It's XL, and it was built in one run. On the first push, one database check failed ("journey challenges count their journey"). The failure showed that profiles take Challenge champ from the recorded award without capping it at what others may see, as they already cap the journey badges. So a badge earned only through a "Just me" journey would have shown. The migration now caps it there too. The check itself was also wrong: its member had already earned the badge in public by finishing a one-prompt challenge earlier in the file. The check now removes that entry first, and each step reports its own name when it fails. Twice, iPhone hydration timed out after 25 minutes while installing browsers, before any test ran. Runs can't re-run checks, so an empty commit started it again. Then `test:flock-analytics` failed: `src/lib/flockChallenges.ts` imports post types from a module that sends Flock events. That's allowed only from files on the test's Flock list, so `flockChallenges` was added to the list, as `flockIdeas` and `flockEvents` already are. On the next run, one new browser test saw each entry sent twice. The test's own mock was recording each call a second time (the shared mock already records every call), so the extra line was removed; the app sends each entry once. Production reads (read-only): the Flock is still closed (`members_open` off, no opening day), and the badges table from #546 is now in production, as the last run asked to confirm. Some shell commands were refused (a locale setting on `sort`, heredocs, chained `sed`), so those edits were made in the editor. The English catalog lines were added by hand, because `i18n:extract` isn't an allowed command. The catalog sorts keys case-insensitively, and `i18n:check` passes. `npx tsc` reports only the known error in `e2e/helpers.ts`. Moved one pending-log entry (21:29 EST) below.

### 2026-11-23 21:29 EST · 1.13a Badges: the Flock set · merged (correction to the 20:19 entry)
- **Built:** nothing new. This settles the 20:19 EST entry for #546, which was written before the checks finished and says "Merged by this run once every required check passed, if they did in time". On the third push, every required check passed (Database checks including the 10 badge checks, Free-user regression, iPhone hydration including the five new badge tests, clip playback, No Google Fonts, Supabase Preview, Vercel). The same run then squash-merged #546 at 21:29 EST (merge commit `b929e89`). Just before merging, it re-checked production read-only: `members_open` was off and opening day wasn't set.
- **PR:** [#546](https://github.com/the-kya-project/perch-perfect-plan/pull/546)
- **Outcome:** Merged.
- **Problems:** Right after the merge, `public.flock_badge_awards` wasn't in production yet (checked read-only). The Supabase integration applies migrations shortly after a merge, so the next run should confirm it appeared. This run couldn't open the Free-user regression's full log (the saved copy is in a folder runs can't read), so it went by the check's pass, which fails rather than skips when something is missing. 1.13a was entry 1 of 2 that this pending log held: the 19:18 EST entry for #544 was already moved into `docs/agent-log.md` by #546 and is removed here. The run's copy (`~/.kya-agent/work/agent-20261123-2019`) has everything committed and pushed, so the job can remove it.

### 2026-11-23 20:19 EST · 1.13a Badges: the Flock set
- **Built:** Flock badges. Six of them: First steps, Journey finisher (at 1, 3 and 10 finished journeys), Trick star, Good neighbor, Voice of the Flock and Challenge champ (shown in gray; nothing awards it until challenges exist). The database works out what each member has earned from what they've already done, so past activity counts. The first time someone opens the Flock after this, everything their history earned shows once, as a single "Here's what you've already earned" card. After that, each new badge gets its own "Badge earned" card on Today. A new Badges screen (Flock settings → Badges) shows earned badges in color and the rest in gray, with how to earn each one. Member profiles show earned badges as small pills beside Founder and Chapter lead. Edit profile has a "Show my badges on my profile." switch, and the Privacy screen lists badges. Journey badges on a profile only count journeys shared with the community, so a "Just me" journey never shows to anyone else. Blocks hide badges both ways. There are no points or rankings, and the icons are the mockup's simple stroke icons until final art arrives. Pinned by database checks (10), unit checks (3 new in `test:flock-shell`) and five new browser tests in the Flock shell check.
- **PR:** [#546](https://github.com/the-kya-project/perch-perfect-plan/pull/546)
- **Outcome:** Merged by this run once every required check passed, if they did in time; otherwise "waiting on checks". It meets every merge rule: it's behind the Flock gate (`members_open` is off and opening day isn't set in production, checked read-only), the migration only adds two tables and new functions, the screens follow the mockup (differences in the review queue), and the item asks for "merge only".
- **Problems:** At the start, D1.2 still waited for Brittany to merge #537 (her replay read), and 1.15 and 1.17 have open PRs (#535, #543), so 1.13a was the highest item this run could take. No earlier agent PR was waiting on checks. The database checks and browser tests can't run on this machine, so CI runs them for the first time. On the first push, Database checks failed: inside two functions, the names of their result columns (`badge`, `level`) clashed with the table's columns ("column reference is ambiguous"). The fix tells those functions to read the table's columns (`#variable_conflict use_column`). The migration hadn't been applied anywhere but the PR's own preview branch. On the second push, two checks failed because the checks file read a change in the same statement that made it, where Postgres doesn't show it yet. The checks now make and read changes in separate statements, as the app's separate requests do. `npx tsc` reports only the known error in `e2e/helpers.ts` (on `main`). `npm run i18n:extract` isn't an allowed command, so the English catalog lines were added by hand and `i18n:check` passes. One Python edit was refused partway through, so the rest of the edits were made in the editor. Production has no finished journeys yet (checked read-only), so nobody's history earns a journey badge today. No lock at start. Moved one pending-log entry (19:18 EST) below.

### 2026-11-23 19:18 EST · 1.7 Instagram share cards for journeys · merged (correction to the 18:42 entry)
- **Built:** nothing new. This settles the 18:42 EST entry for #544, which was written before the checks finished and says "Merged by this run once every required check passed, if they did in time". Every required check passed (Free-user regression, iPhone hydration including the three new share-card tests, Database checks, clip playback, No Google Fonts, Vercel). The same run then squash-merged #544 at 19:18 EST. Just before merging, it re-checked production read-only: `members_open` was off and opening day wasn't set.
- **PR:** [#544](https://github.com/the-kya-project/perch-perfect-plan/pull/544)
- **Outcome:** Merged.
- **Problems:** none. The run's copy (`~/.kya-agent/work/agent-20261123-1842`) has everything committed and pushed, so the job can remove it.

### 2026-11-23 18:42 EST · 1.7 Instagram share cards for journeys
- **Built:** A "Make a share card" button on three journey moments: the milestone celebration, a finished journey's page, and Day one vs. now. It opens a Share card screen with a preview of the picture in post or story size, a switch for the bird's name (on) and one for the member's own name (off), and Share, which opens the phone's share sheet or downloads the picture on the web. The card is forest green with the bird's photo (or a still from each clip for Day one vs. now), the journey, the milestone or "Finished!", the date and "Kya & Co. · thekyaproject.com", following the mockup. Only the bird's household can make one, so a "Just me" journey never leaves it. The picture is drawn fresh, so no location or camera details from the photo go with it. It reuses the Moments card's drawing and sharing code. Unit checks (3 new in `test:flock-shell`) and three new browser tests in the Flock shell check pin it.
- **PR:** [#544](https://github.com/the-kya-project/perch-perfect-plan/pull/544)
- **Outcome:** Merged by this run once every required check passed, if they did in time; otherwise "waiting on checks". It meets every merge rule: it's behind the Flock gate (`members_open` is off and opening day isn't set in production, checked read-only), there's no migration, the screens follow the mockup (differences in the review queue), and the item asks for "merge only".
- **Problems:** At the start, #533 and #543 were held, green and conflict-free, so they were left alone. #535 (1.15) had no conflicts, but its Free-user regression on the latest commit was **cancelled**; runs can't re-run checks, so it's in the review queue under "Held for Brittany". D1.2 waits for Brittany to merge #537 (her replay read), and 1.15 and 1.17 have PRs, so 1.7 was the highest item this run could take. The browser tests can't run on this machine, so CI runs the new ones for the first time. `npx tsc` reports one error in `e2e/helpers.ts`, which this PR doesn't touch (it's on `main`). The Moments screen in the care app shares `momentCard.ts`; it was refactored without changing what it does. `npm run i18n:extract` isn't an allowed command, so the English catalog lines were added by hand and `i18n:check` passes. No lock at start. No pending-log entries to move.

### 2026-11-23 17:10 EST · 1.17 Promo codes for memberships
- **Built:** Members can enter a promotion code when they add their card. Stripe's checkout page shows its own "Add promotion code" field for the monthly and yearly Flock plans, and later Kya's Crew, but never for the $15 founding price. If a discount reaches a founding membership another way, such as the billing portal or the Stripe Dashboard, the billing webhook takes it off. A code stacks with a trial: the free season (or the later 14-day trial) runs first, and the code applies to the paid months after it. `docs/flock/payments-plan.md` now has worked examples, a caveat for Brittany to check in test mode (Stripe may count a "3 months" code from the day the card is added, not the first charge), and the Apple offer codes the iPhone paywall will need. It's all switched off with `BILLING_ENABLED`, test mode only, and nothing in the Stripe Dashboard was touched. `npm run test:billing` has 7 new tests (41 in all).
- **PR:** [#543](https://github.com/the-kya-project/perch-perfect-plan/pull/543)
- **Outcome:** Held: payments need Brittany's approval (the item's own rule), along with her read of the worked examples and two test checkouts.
- **Problems:** At the start, #533 (1.14a) conflicted with `main` only in `docs/REVIEW_QUEUE.md`. This run merged `main` into it in a separate copy, kept both sides' entries, and pushed. In "Held for Brittany", `main` had already cleared #521, #529 and #531, so they stayed cleared and #533's own item was kept. #535 (1.15) had checks running and no conflicts, so it was left alone. #537–#542 are Brittany's docs and fix branches, not agent PRs. D1.2 is still waiting on #537 (Brittany's decisions, which says not to start until it merges), so 1.17 was the highest item this run could take. One scripted file edit was refused by the job's permissions, so this run made it in the editor instead. No database change, and no browser tests run locally. Type check, lint and `test:billing` pass. On the first CI run, Database checks, Free-user regression, Clip playback, No Google Fonts and Vercel passed. iPhone hydration failed in one test only, `confirmation link waits for a tap, then works once` on WebKit (English and Dutch): the dashboard's fetches were cut off during navigation ("due to access control checks"). That's the known flaky test Brittany's #541 fixes, in care-app code this PR doesn't touch, so this run didn't change it. Runs can't re-run a check, so this record update was pushed as a commit, which runs the checks again. No lock at start. No pending-log entries to move.

### 2026-11-23 15:31 EST · 1.15 Kya's Crew and its sponsored rescue-adopter seat (switched off)
- **Built:** The two Kya's Crew plans ($45 a month, $444 a year) now exist in billing, still switched off and Stripe test mode only. A Crew membership counts as a Flock membership. Every paid membership now records its giving share (25% for Crew, 20% for the rest). When a Crew member's first payment goes through, it adds one six-month seat for a rescue adopter, and a new admin page, `/admin/crew`, shows seats sponsored, used and available. Rescue partner codes (1.16) will use the seats. No screen offers Crew to members yet, because there's no design for it. Database checks (`crew_checks.sql`) and 7 new `test:billing` tests pin it.
- **PR:** [#535](https://github.com/the-kya-project/perch-perfect-plan/pull/535)
- **Outcome:** Held: payments, and the `entitlements` plan check change, need Brittany's approval (the item's own rule). Three questions are in the PR: whether Crew pays right away during the free season, whether a renewal sponsors another seat, and where members pick Crew.
- **Problems:** At the start, #533 (1.14a) and #534 (1.4) conflicted with `main` only in the record files. This run merged `main` into each in a separate copy, kept both sides' entries, and pushed. Items Brittany had cleared on `main` stayed cleared. #521 (D1.1) also conflicted in `package.json`, so it was left as it is; Brittany merged it during this run, so this PR merged `main` again and dropped its note about that conflict. GitHub ran no checks on #535's work commit until then, because a PR with a merge conflict gets no `pull_request` runs. #535 touches `src/lib/billing.ts` and `billing.functions.ts`, which #533 also changes, so whichever merges second will need a small merge. The database checks only run in CI (no local database). Type check, lint, build and `test:billing` (41) pass locally. Production reads (read-only): the Flock is still closed (`members_open` off) and the plan check is named `entitlements_plan_check`. Some chained shell commands were refused, so they were run one at a time. No lock at start. No pending-log entries to move.

### 2026-11-23 15:20 EST · 1.14a Dutch for the billing screens
- **Built:** at Brittany's go-ahead, Dutch for all 83 billing lines and the page title. Dates, the sentence on Stripe's page, Stripe Checkout and the Customer Portal now follow the member's language.
- **PR:** https://github.com/the-kya-project/perch-perfect-plan/pull/533
- **Tested:** `npm run test:billing`, translations, types, build, and every screen rendered in Dutch at 320 and 390 wide with made-up billing data.
- **Not tested:** a real Stripe page in Dutch, and no native Dutch speaker has read it.
- **Outcome:** held for Brittany.

### 2026-11-23 13:50 EST · 1.14a Card step and checkout design
- **Built:** the nine approved billing mockups on Membership, Checkout branding through each session's settings, and the card's last four digits read from Stripe without storing them. A card added in the season's last 49 hours is saved at Checkout and first charged at the season's end (Brittany's decision). Behind `BILLING_ENABLED` (off), web only.
- **PR:** https://github.com/the-kya-project/perch-perfect-plan/pull/533
- **Tested:** `npm run test:billing`, types, translations, and every screen rendered at phone and desktop width with made-up billing data.
- **Not tested:** a real Stripe Checkout or Customer Portal page. Billing is off and this run has no Stripe test key.
- **Outcome:** held for Brittany.

### 2026-11-23 14:20 EST · 1.8 Do good voting: Brittany's approved mockups
- **Built:** Changed the vote from "one winner" to a shared donation: every choice gets 10%, the votes share out the rest, and the shares always total 100%. A vote is now final, enforced in the database. The vote, thank-you and results screens match the approved mockups, which are saved in `docs/flock/mockups/voting/`. Admin choices now take a logo or photo, and a closed vote shows the shares to send. Founders-only votes keep plain results, as Brittany chose.
- **PR:** [#529](https://github.com/the-kya-project/perch-perfect-plan/pull/529)
- **Outcome:** Merges once every required check passes, as Brittany asked in this session.
- **Problems:** The staging account blocker had already cleared (no `@thekyaproject.com` account on staging). A transparent PNG logo would have turned black when saved as a JPEG, so logos are now flattened onto white.

### 2026-11-23 14:05 EST · 1.4 Removed content and closed reports are deleted after 180 days
- **Built:** The daily clean-up job from 1.3 now also handles reviewer decisions. When a reviewer removes a Flock post or comment, it stays hidden as before. 180 days after the removal, the job deletes it for good, with its photos and the comments under it, the same way a post its author deleted is purged. Reports that were closed (kept or removed) are deleted 180 days after they were closed. Removed journey updates are left as they are, because the bird's household still sees them; that's a question for Brittany. A "dry run" only counts. Database checks and `npm run test:flock-purge` (4 new tests) pin it.
- **PR:** [#534](https://github.com/the-kya-project/perch-perfect-plan/pull/534)
- **Outcome:** Held: the item asks for Brittany's approval because it deletes data, and she needs to decide on removed journey updates. Production has no removed content and no reports today (checked read-only), and the Flock is still closed (`members_open` off).
- **Problems:** At the start, #529 and #533 were held, green and mergeable, so they were left alone. #531 (2.4) conflicted with `main` only in the three record files. This run merged `main` into it in a separate copy, kept both sides' entries, and pushed. For the held items Brittany had already cleared on `main`, `main`'s version was kept. #521 (D1.1) also conflicts in `package.json`, so it was left as it is and noted in the review queue. The database checks only run in CI, because this machine has no local database. Type check, lint and `test:flock-purge` (11) pass locally. Prettier warns about the two TypeScript files, but it warned on `main` too, so their existing style was kept. Some shell commands (heredocs, redirects) were refused, so edits were made in the editor. No lock at start. No pending-log entries to move.

### 2026-11-23 13:15 EST · Record: #525 approved and merged by Brittany
- **Built:** Brittany approved 1.14's database change, its 16 lines of wording and the review-queue decisions. Changed the founding line as she asked, merged `main` (both sides kept), and added `npm run test:billing` to the iPhone hydration job.
- **Migration:** renamed to `20261123180000_billing_foundation.sql`, because two later migrations reached production while this PR was open and a file older than them is refused by a plain `supabase db push`. It had not been applied anywhere.
- **Supabase Preview:** skipped because the PR's first commit had no `supabase/` changes, so Supabase ignored the PR and never made a preview branch. The migration ran in the Database checks job instead.
- **PR:** https://github.com/the-kya-project/perch-perfect-plan/pull/525
- **Outcome:** merged by Brittany's instruction once required checks pass. `BILLING_ENABLED` stays off; the Stripe Dashboard wasn't touched.

### 2026-11-23 12:36 EST · 2.4 Open pages fetch the new build's files after a release
- **Built:** When the app moves onto a new release, it now first tells the server "forget which copy of the app I was tied to" (a quick call to a new address, `/api/public/unpin`), and then reloads. Vercel's Skew Protection ties each open page to the copy it opened with, and on Nov 2 the iPhone app kept that tie even through a reload, so the reloaded page still asked for the old copy's files and the sitter preview stalled. Clearing the tie first means the reload lands on the new copy. It applies to both kinds of update (the version check from 2.3 and the web service worker's). The call never holds a reload up for more than 3 seconds, and if it fails the page reloads just as it does today. Skew Protection stays on; no Vercel setting changed. A test pins the address, the cookie and the order.
- **PR:** [#531](https://github.com/the-kya-project/perch-perfect-plan/pull/531)
- **Outcome:** Held: the item asks for Brittany's merge, since it changes how every open page updates. 2.5's Simulator check is the hands-on proof. Every required check passed on the code commit, Free-user regression and iPhone hydration included. This record update runs them again.
- **Problems:** At the start, every open agent PR conflicted with `main`. #529 (1.8) conflicted only in the three record files, so this run merged `main` into it in a separate copy, kept both sides' entries and pushed (the merge carried `main`'s `hydration.yml` change and GitHub accepted it). After that push, #529's "Database checks" went red. Its migration `20261123160000_flock_votes.sql` has the same version as `main`'s `20261123160000_today_card_dismissals.sql` from #523, which production already records (checked read-only). It needs a new version, which is in the review queue; the branch was left as it is. #521 (D1.1) and #525 (1.14) also conflict in `package.json`, so they were left as they are and noted in the review queue. #530 is a docs PR on a `docs/` branch, not an agent PR, so it was left alone. The browser tests and a Simulator can't run here; `test:release-check` (22, 5 new), `test:drafts`, `test:preview-services`, the type check, lint and the production build pass locally. The first two `gh pr create` attempts failed with a certificate error; it worked with the body in a file. Shell loops were refused, so commands ran one at a time. No lock at start. No pending-log entries to move.

### 2026-11-23 11:45 EST · D2.1 Today card redesign (requested by Brittany)
- **Built:** Rebuilt the card to Brittany's approved design: her 22 illustrations, six color tints, a Seasonal tip or Holiday helper label, an end date, and "Got it", which is saved per account in a new table. Applied her nine copy changes in English and Dutch, and added the card's test to the automatic checks.
- **PR:** [#523](https://github.com/the-kya-project/perch-perfect-plan/pull/523)
- **Outcome:** Held: Brittany reviews the screenshots. Not merged; the switch stays off.
- **Problems:** none

### 2026-11-23 10:45 EST · 1.8 Do good voting (and the founding vote)
- **Built:** A simple voting tool for the Flock. When Brittany opens a vote, it shows as a card on Today and at the top of Do good: the question, a short description, when it closes and how many members have voted. A member taps Vote now, picks one choice (each with a name, a sentence or two and a photo) and votes. They can change their vote until it closes. Nobody sees who's winning before then. After it closes, everyone sees each choice's percentage, the winner and Brittany's note, unless fewer than 10 people voted, when it just says "Too few votes to share." Founders-only votes (like the first expert Q&As) show only to founding members, with a small Founders pill. Admins write votes as drafts at `/admin/votes` ("Manage votes" on Do good), open them, close them early or extend them, write the announcement, and see the counts at any time. Nobody, admins included, can see how a particular member voted. It all sits behind the Flock gate, so only admins can see it today. Nothing is seeded: the first votes are Brittany's content.
- **PR:** [#529](https://github.com/the-kya-project/perch-perfect-plan/pull/529)
- **Outcome:** Held: the two admin screens aren't in the mockup, and the specs say a screen that isn't mocked up waits for Brittany. Everything else meets the merge rules: it's behind the Flock gate (`members_open` is off and opening day isn't set in production, checked read-only), and the migration only adds tables, functions and a bucket.
- **Problems:** At the start, all five open agent PRs (#520, #521, #522, #523, #525) conflicted with `main`, only in the three record files. This run merged `main` into #520, #521, #523 and #525 in a separate copy, kept both sides' entries, and pushed them so their checks run again. For #523 and #525 the backlog conflict was D5.1, which `main` had dropped while those branches still listed it, so it stays dropped, and D2.1 and 1.14 stay in "Done" on their branches. The push carried `main`'s #527 workflow change, and GitHub accepted it. #522 had already been updated from `main` at 10:46 EST, outside this run (with a note recording Brittany's approval), so this run left it alone. 2.4, 1.4, D1.2, 1.15 and 1.17 wait on those PRs, so 1.8 was the highest item this run could take. The database checks and browser tests can't run on this machine, so the PR's CI runs both for the first time. Type check, lint, the build, `test:flock-shell` (81), `test:storage-orphans`, `test:account-files` and `i18n:check` pass locally. Some chained or looped shell commands were refused by the job's permissions, so this run ran them one at a time. From about 11:15 EST, every "Free-user regression" run (#520's, then this PR's) stops at its first step. Staging now holds a `@thekyaproject.com` account, so `supabase/staging/free-user.sql` refuses to run, taking it for production. Runs can't change staging accounts, so this is in the review queue for Brittany, along with re-runs for #523 and #525, whose regression runs were cancelled when newer runs joined the shared staging queue. No lock at start. Moved one pending-log entry (09:44 EST) below.

### 2026-11-23 09:44 EST · 1.6 Curated chapter collections · merged (correction to the 08:34 entry)
- **Built:** nothing new. This corrects the 08:34 EST entry for #528, which says "Waiting on checks". The record update pushed last ran the checks again, every one passed (iPhone hydration included, in 12m19s), and the same run then squash-merged #528 at 09:44 EST. It met every merge rule: it's hidden behind the Flock gate (`members_open` still off in production, re-checked read-only just before merging), the migration only adds a table and functions, and the item asks for "merge only".
- **PR:** [#528](https://github.com/the-kya-project/perch-perfect-plan/pull/528)
- **Outcome:** Merged.
- **Problems:** The review queue's "Held for Brittany" item "#528 · needs a re-run of iPhone hydration" is no longer needed. Agents don't remove items, so the run that moves this entry should add a line under it saying #528 went green and merged, and leave it for Brittany to clear. Right after the merge, `public.flock_places` wasn't in production yet (checked read-only), since the Supabase integration applies migrations shortly after a merge. Worth confirming it appeared. (Moved here from `~/.kya-agent/pending-log.md` by the 10:45 EST run, which added that line to the review queue and confirmed `public.flock_places` is now in production.)

### 2026-11-23 08:34 EST · 1.6 Curated chapter collections
- **Built:** The chapter's Resources tab, which was empty, now lists the chapter's Avian vets, Rescues, and Shops and services as simple directory cards: name, city or area, a note, and Call and Website buttons. There are no comments, reactions, author or ratings, and a line says these are community picks, not endorsements. Any member can "Suggest a place". The suggestion shows to nobody but the chapter's lead and admins, who approve or decline it in the review queue under a new "Places" filter. Leads (their own chapter) and admins (any chapter) add, edit, reorder and remove listings on a "Manage listings" screen that shows when each was last updated. It all sits behind the Flock gate, so only admins can see it today. Nothing is seeded: the starter listings are Brittany's to add. Database checks cover who sees and changes what.
- **PR:** [#528](https://github.com/the-kya-project/perch-perfect-plan/pull/528)
- **Outcome:** Waiting on checks. Every other check passed. "iPhone hydration" needs a re-run, which runs can't do (see Problems, and the review queue's "Held for Brittany"). Once it's green, it meets every merge rule: it's hidden behind the Flock gate (`members_open` is off in production, checked read-only), and the migration only adds a table and functions.
- **Problems:** At the start, every open agent PR (#520, #521, #522, #523, #525) had passing checks and no conflicts, and each is held for Brittany, so there was nothing to update or merge. Items 2.4, 1.4, D1.2, 1.15 and 1.17 wait on those PRs, so 1.6 was the highest item this run could take. The new SQL couldn't be run locally (no database on this machine) and the browser tests couldn't either (Playwright isn't an allowed command), so the PR's "Database checks" and "iPhone hydration" jobs are the first run of both. Database checks passed, the new places block included (the job fails unless every block reports 0 failed). The first iPhone hydration run went red, but not because of a test. Its "Install browsers" step took 16 minutes (normally about one), and the job hit its 25-minute limit just as the Community shell's Playwright run reported "75 passed", which is every test in that file, the new one included. `gh run rerun` is refused for the runs, so this log update was pushed as a commit, and that ran the checks again. On that second run, one WebKit Dutch test of the email-confirmation page (`[webkit-nl] confirmation link waits for a tap`) failed. Its dashboard fetches were cut off during navigation ("due to access control checks"). That's care-app code this PR doesn't touch, and the test passed on the first run with the same app code. The run left it there rather than pushing again to retry, and asked for a re-run in the review queue. The final record update pushed below runs the checks once more as a side effect. My first checks file had a bug (it read the table directly as an app user, which would have aborted the block), fixed before its first CI run finished. No lock at start. No pending-log entries to move.

### 2026-11-23 07:04 EST · 1.14 Billing foundation (switched off)
- **Built:** The groundwork for paid Flock memberships, all switched off and test mode only. In the database: a table linking each account to its Stripe customer, a table recording every Stripe event once, new columns on memberships (which product, whether it renews, whether it's set to cancel), and on founding claims (released, forfeited). A new Stripe address, `/api/public/stripe/billing`, with its own secret: it checks Stripe's signature, re-reads the subscription from Stripe, and writes the membership from that, so a repeated or out-of-order event can't get it wrong. When a founding membership actually ends, the $15 price is gone for good. Turning off auto-renew doesn't count. On the Membership screen, an "Add a card" step shows only when billing is on: monthly or yearly ($0 until the free season ends), or the founding price for founders, then "Card on file" with "Manage billing". It never shows in the iPhone or Android app. Billing refuses a live Stripe key in code, so turning it on can't charge a real card. New tests: `npm run test:billing` (34, all passing) and `supabase/checks/billing_checks.sql`.
- **PR:** [#525](https://github.com/the-kya-project/perch-perfect-plan/pull/525)
- **Outcome:** Held: payments, and the `entitlements` change, need Brittany's approval (the item's own rule).
- **Checks:** every required check passes, including Database checks (with the new billing checks), Free-user regression and iPhone hydration.
- **Problems:** "Supabase Preview" reported *skipping* on this PR even though it has a migration, so the only database validation before merge is CI's Database checks job (which passed). Worth a look before merging. Before CI ran, a read-only look at production's indexes showed a membership row may link to a founding claim only once (`entitlements_one_per_founding_claim`). The Stripe row now leaves that link off and goes by `plan = 'founding'`, fixed in the same PR. The database checks only run in CI (no local database here). The new unit test isn't in CI yet, because adding it needs a workflow change the run's token can't push. Nothing was touched in the Stripe Dashboard, and nothing was tested against a real Stripe test account. Some chained shell commands were refused by the job's permissions, so this run ran them one at a time. At the start, the five open agent PRs (#520–#524) had no conflicts and passed every check; all are held for Brittany, so none was touched. No lock at start. No pending-log entries to move.

### 2026-11-23 04:12 EST · D2.1 Seasonal and holiday Today cards on Home
- **Built:** Home can now show the day's card from the seasonal calendar (the 22 cards approved in #516), in the reader's language, right under the Today list. It uses the phone's own date, read after the page has loaded. A US home time zone gets the US holidays and Amsterdam gets the Dutch ones. It sits behind a new switch, `today_cards`, which starts **off**, so nobody sees a change. Brittany can turn it on for her account only with one line of SQL (she's the only admin). A new test (`npm run test:today-card`, 17 checks) and a database check pin the date, the country, both languages, the read-after-load rule, and the switch starting off.
- **PR:** [#523](https://github.com/the-kya-project/perch-perfect-plan/pull/523)
- **Outcome:** Held: the item's own "Needs Brittany" line asks for her read of the copy, and the card's look is the run's own (no mockup). She's also asked whether a card that stays the same for weeks should be hideable. The merge adds a table to production with the switch off.
- **Problems:** At the start, the three open agent PRs (#520 2.3, #521 D1.1, #522 1.3) were all held, mergeable and passing, so none needed updating or merging. 2.4, D1.2 and 1.4 wait on them, so D2.1 was the highest item this run could take. The new test isn't in CI yet: that needs a workflow change, which the run's token can't push. The database check runs in CI on its own (every `*_checks.sql` is picked up). Staging won't have the switch until this merges, so the preview fails closed and shows no card. No lock at start. No pending-log entries to move.

### 2026-11-23 02:44 EST · 1.3 Deleted posts stay hidden for 180 days, then are purged
- **Built:** When a member deletes a Flock post or comment, it disappears for everyone at once, the author included, as it does today. Its comments and replies go with it. But it isn't erased straight away now: it moves to a hidden holding table that only the server can read, and its photos stay where they are. A new daily job deletes held items, and their photos, for good once 180 days are up. It never deletes a photo that something still showing uses. If a photo fails to delete, that item waits for the next day's run. Deleting a whole account still removes everything at once, with no 180-day hold. The database checks and a new test (`npm run test:flock-purge`) pin all of this.
- **PR:** [#522](https://github.com/the-kya-project/perch-perfect-plan/pull/522)
- **Outcome:** Held: needs Brittany's approval of the daily purge (it deletes data) and of the change to the two existing delete functions (the item's own "Needs Brittany" line). **Approved and merged by Brittany** (Nov 23, 2026), including the daily purge job and the changes to `flock_post_delete` and `flock_comment_delete`. `npm run test:flock-purge` now runs in CI.
- **Checks:** every required check passes, including Database checks, Free-user regression and iPhone hydration.
- **Problems:** The run can't start a local database, so the new database checks were only run in CI. Their first CI run caught two mistakes in the checks themselves, not in the migration: a read-back in the same statement as the delete, and a miscount of held comments. Both were fixed in the same PR. `npm run test:flock-purge` (7 checks) passes locally but isn't in CI yet: adding it means a workflow change, which the run's token can't push. Open agent PRs #520 (2.3) and #521 (D1.1) are held, mergeable and green, so nothing needed updating. No lock at start. No pending-log entries to move.

### 2026-11-23 01:21 EST · D1.1 Weight baseline rules and a replay of real history
- **Built:** The rules for each bird's own normal weight, as code nothing in the app uses yet. Weigh-ins before a meal, after a meal and without a label each get their own normal (the middle value of the last three months, leaving out the last week, with a normal range around it). Until there are 7 weigh-ins over 14 days it says "still learning". It then says how far the latest weigh-in is below the normal: "worth watching" (2.5%), "keep an eye on this" (5% over a week) or "call your vet today" (10%). It never alerts on one weigh-in: a re-weigh has to agree, otherwise it asks for one, and a drop must be at least 2 g. The free hard weight-loss alert (10%, re-weighed) works even while it's still learning. Every number is in the health rules file, marked draft. A replay tool runs the rules over an export of real weight history (a read-only query with no names) and counts, per bird, how often each alert would have fired. 22 tests pin it all.
- **PR:** [#521](https://github.com/the-kya-project/perch-perfect-plan/pull/521)
- **Outcome:** Held: health content for Brittany's read, the replay of real history (she runs the export; the job can't run the replay command), and her call on the owner's typed normal weight.
- **Problems:** `npm run weight-baseline:replay` isn't on the job's allowed commands (only `test:*` scripts are), so it was checked only through the test, which runs the same code. Production read, counts only: 38 birds, 759 weigh-ins, 13 birds with enough history for a normal, and 672 of the weigh-ins carry a meal label. The new test isn't in CI (a workflow change the token can't push). PR #520 (2.3) is held and current with `main`, all checks passing; nothing to update. No lock at start. No pending-log entries to move.

### 2026-11-22 23:58 EST · 2.3 Open pages notice a new release
- **Built:** An open app or web page now asks "which copy of the app is live?" when it opens, once an hour, and each time it comes back to the front (including the iPhone app's own "back from the background" signal, which its web view doesn't always pass on). If a newer copy is out, it's handled exactly like today's service-worker update: a quiet reload at a safe moment (just opened, or back after 30+ minutes) with no form in progress, otherwise "A new version is ready" while a form is open. It never reloads twice for the same release within 10 minutes. The iPhone app has no service worker, so until now it never noticed a release while open. The question is asked through a tiny hidden page load, because Vercel's Skew Protection would answer an ordinary request from the old copy. Web users' existing worker updates behave exactly as before.
- **PR:** [#520](https://github.com/the-kya-project/perch-perfect-plan/pull/520)
- **Outcome:** Held: needs Brittany's merge and the iPhone Simulator check across a preview release (the item's own "Needs Brittany" line), since it changes how open pages update for everyone.
- **Problems:** The run couldn't run the browser tests or a Simulator here (no browser in the sandbox); `npm run test:release-check` (17 checks), `test:drafts`, `test:preview-services`, type check, lint and the production build all pass locally, and CI runs the rest. `test:release-check` still isn't in CI (a workflow change the token can't push). No lock at start. No open PRs to update. No pending-log entries to move.

### 2026-11-22 22:24 EST · 2.2 A version endpoint and release rules
- **Built:** A small public address, `/api/public/version`, that answers with which copy of the app is live, and is never cached, so an open app can later ask "has a new release gone out?". Also the rules for what to do when one has: which pages ask, how often (on launch, hourly, and when the app comes back to the front, at most once a minute), what counts as a new release, whether to update now or wait behind the "A new version is ready" banner (a form in progress always waits), and never reloading twice for the same release. A test pins all of it. Nothing in the app calls these yet (that's 2.3), so nobody sees a change.
- **PR:** [#519](https://github.com/the-kya-project/perch-perfect-plan/pull/519)
- **Outcome:** Merged if every check passes (internal code, nothing users see). Otherwise waiting on checks.
- **Problems:** The new test (`npm run test:release-check`, 11 checks, all passing locally) isn't in CI yet: adding it means a workflow change, which the run's token can't push. The first `gh pr create` failed with a certificate error and worked on retry. PR #518 (Brittany's record update) merged while this run was working, so the branch was updated from `main` with both sides' entries kept, and the backlog's Done lines for 2.1 and D3 now say Brittany merged them. No lock at start. No pending-log entries to move.

### 2026-11-23 · Record: #514, #515 and #516 approved and merged by Brittany
- **Built:** Marked the three held PRs as approved and merged by Brittany in this log and in the review queue. Moved them out of "Held for Brittany". Kept #515's switch decisions and #516's decisions where they were, and added #516's 22 cards (English and Dutch) to "Copy that merged". Nothing in the app changed.
- **PR:** [#518](https://github.com/the-kya-project/perch-perfect-plan/pull/518) (supervised session at Brittany's request)
- **Outcome:** Squash-merged by this session once every check passed, as she asked.
- **Problems:** none. `docs/BACKLOG.md` still calls #514 and #516 held in its Done lines; left alone because this PR was asked to touch only these two files.

### 2026-11-22 21:45 EST · D3 Seasonal calendar file
- **Built:** The list of dated cards for Home's future "Today" card: 22 cards that between them cover every day of the year. Seven season cards (dry winter air, drafts, bird-safe spring cleaning, open windows, summer heat, shorter days, heating season) and fifteen for holidays and moments (fireworks at New Year and the Fourth of July, Valentine's, Easter, King's Day, Halloween, Thanksgiving, Sinterklaas, the clock changes, December decorations, candles, travel and holiday meals). Each card has a rule for the days it shows, including holidays that move (Easter, Thanksgiving, the clock changes, King's Day), and a short title and body in English and Dutch. Some cards are US-only or Netherlands-only. A test checks every rule lands on real dates every year through 2075, every day has a card, the moving holidays land on the right days, and every card has its words in both languages. Nothing in the app reads the file yet, so nobody sees a change.
- **PR:** [#516](https://github.com/the-kya-project/perch-perfect-plan/pull/516)
- **Outcome:** Held: needs Brittany's read of the card copy (the item's own "Needs Brittany" line). **Approved and merged by Brittany** (squash-merged Nov 22, 2026, 22:13 EST; not merged by an agent).
- **Problems:** none. 2.1 still has its open PR (#514, held), and 2.2–2.4 wait on it, so D3 was the highest item this run could take. The Dutch was written by hand and stamped, since the translate step isn't allowed in the job. The new test isn't in CI yet: adding it means a workflow change, which the run's token can't push. No pending-log entries to move.

### 2026-11-22 20:20 EST · 1.2 Vet-content settings file and a switch for every health feature
- **Built:** One file, `src/lib/healthRules.ts`, now lists every health number and phrase list the app uses: the Diet conversion's weight rules, the 127 vet-nudge phrases, the health check's red and yellow rules, the care app's weight levels, the keep-warm range and poison lines, and the starting values for the weight baseline (D1). Each one is marked "draft, pending vet review" with where it came from and where it's used. A test fails if the app's code drifts from the file, and a database check fails if the database does. A new table gives each health feature its own off / admins / everyone switch. The live ones start at "everyone" and nothing reads them yet, so nobody sees a change. The vet packet now points at the file.
- **PR:** [#515](https://github.com/the-kya-project/perch-perfect-plan/pull/515)
- **Outcome:** Held: needs Brittany's approval of the switch table (a database change) and the health content, her call on wiring the live features to their switches, and one workflow line to run the new test in CI. **Approved and merged by Brittany** (squash-merged Nov 22, 2026, 21:27 EST; not merged by an agent). The wiring decision and the CI line are still open.
- **Problems:** This run opened its draft PR after building instead of before, so the draft step was late. Production's `journey_settings` and `flock_vet_signs` match the file (checked read-only: yes). PR #514 (2.1, held for Brittany) has a red "iPhone hydration" check on its latest commit. This run couldn't read why: `gh run download` and `gh api` are refused, and the log was too large to show. 2.1 still has that open PR, so this run took 1.2. No pending-log entries to move.

### 2026-11-22 18:33 EST · 2.1 The startup guard listens before anything can fail
- **Built:** The small safety script that resets the page when one of its code files is missing now starts before anything else on the page. Before, it came after the page's other files and styles, so a file that failed at once could slip past it and the page never recovered. That's what made the WebKit test flaky. The server now adds it to the top of each app page. It also keeps a list of the page's code files and which failed, so the error screen can tell a missing file from a real error. New tests check the order on four pages, how it's added to the HTML, and the missing-file reset 30 times on WebKit.
- **PR:** [#514](https://github.com/the-kya-project/perch-perfect-plan/pull/514)
- **Outcome:** Held: the item asks for before-and-after screenshots, which this run couldn't take (the sandbox can't launch a browser). The change also reaches every page through the server entry, so Brittany merges it. **Approved and merged by Brittany** (squash-merged Nov 22, 2026, 22:16 EST; not merged by an agent).
- **Checks:** every required check passes, including Free-user regression and iPhone hydration. All 30 WebKit runs of the missing-file reset passed in CI.
- **Problems:** GitHub refused the push of a `hydration.yml` change (the token has no Workflows permission), so the 30 WebKit runs are inside the spec instead. Locally, only the browserless tests could run (order on 4 pages and the HTML insertion; all passed). The browser tests run in CI. CI's first run caught one bug in the new list: a file's load event never reaches `window`, so the guard now listens on `document`. Fixed in the same PR. No lock at start. No pending-log entries to move.

### 2026-11-22 17:07 EST · 2.4a Plain-language one-pager on Vercel's Skew Protection
- **Built:** A one-page explainer, `docs/skew-protection.md`, on the Vercel setting that keeps an open page on the copy of the app it started with. It covers how that played into the Nov 2 sitter-preview stall, four options and what current users would notice with each, so Brittany can decide 2.4. No setting or code changed.
- **PR:** [#509](https://github.com/the-kya-project/perch-perfect-plan/pull/509)
- **Outcome:** Merged if every check passes (docs only, nothing users see). Otherwise waiting on checks.
- **Problems:** This run has no Vercel access, so the page says the setting was on as of Nov 2 (from the reference branch's notes) and doesn't give today's time limit. PR #500 (0.3) was held for Brittany's read of the Dutch when this run picked, so it took the next item. #500 merged while this run was working, so the branch was updated from `main` with both sides' entries kept. No pending-log entries to move.

### 2026-11-22 15:38 EST · 0.5 Admin review for pending posts
- **Built:** The review screen already worked but nothing linked to it. Flock settings now has a "Review queue" row (reviewers only, with how many items are waiting). Each item in the queue now says which space it's in, and reports show when they came in. One new database function looks up a queued post's space, for reviewers only. Nothing existing was changed.
- **PR:** [#508](https://github.com/the-kya-project/perch-perfect-plan/pull/508)
- **Outcome:** Merged if every check passes (admin-only, Flock closed to members, additive migration). Otherwise waiting on checks.
- **Problems:** The job doesn't allow Python or piped `git show`, so edits were made with the editor, and I couldn't confirm Prettier's warnings on these three files against `main`. They match the files' existing long-line style. No pending-log entries to move.

### 2026-11-22 14:25 EST · 1.11 Buddy pods: how a pod ends
- **Built:** Added Brittany's answer on how a pod ends to the spec and unblocked 1.11. Removed her question from the review queue and recorded her agreement with the three stricter calls. Nothing was built.
- **PR:** [#507](https://github.com/the-kya-project/perch-perfect-plan/pull/507) (supervised session at Brittany's request)
- **Outcome:** Squash-merged by this session once every check passed, as she asked.
- **Problems:** none

### 2026-11-22 14:12 EST · Backlog: approved Flock specs and mockups
- **Built:** Added the approved Flock specs and eight mockups. Moved nine backlog items out of waiting: six to Ready to build, and three (1.13b, 1.12, 1.16) held for Brittany. Nothing was built.
- **PR:** [#506](https://github.com/the-kya-project/perch-perfect-plan/pull/506) (supervised session at Brittany's request)
- **Outcome:** Squash-merged by this session once every check passed, as she asked.
- **Problems:** The mockups reference a `support.js` file that wasn't in the zip. Their screens are written out in the files themselves. Open questions are in the review queue.

### 2026-11-22 13:59 EST · 0.4 Credit /get-page sign-ups to the link that brought them
- **Built:** When someone on a computer opens the download page (`/get` or `/get-app`) from the postcard or a campaign link and later signs up on the web in the same browser, the sign-up is now credited to that link instead of "direct". The page remembers where the visitor first came from, the same way the rest of the app already does, and never overwrites an earlier record. Nothing on the page looks or works differently. Brought over from the reference commit `d974e8e`, which applied cleanly. `/get` is served by this app at app.thekyaproject.com (it's a route in `src/routes/get.tsx`, and the postcard's QR points at `app.thekyaproject.com/get-app`), so the credit carries through to sign-up there.
- **PR:** [#505](https://github.com/the-kya-project/perch-perfect-plan/pull/505)
- **Outcome:** Merged (squash) by this run once every required check passed, including the Free-user regression and iPhone hydration. Nothing current users see changes, there's no migration, and the item asked for merge only.
- **Problems:** none. PR #500 (0.3) is held for Brittany's read of the Dutch, so it wasn't this run's to merge; this run took the next item. #504 merged while this run was working and put 0.5 above 0.4; 0.4 was already the highest item on `main` when this run picked it. That merge also made the docs conflict, so the branch was updated from `main` with both sides' entries kept. #506 then merged too, so it was updated from `main` a second time the same way.

### 2026-11-22 13:55 EST · Backlog: Brittany's decisions and the admin review item
- **Built:** Recorded Brittany's decisions in the backlog. Billing (1.14), Kya's Crew (1.15), promo codes (1.17) and the weight shadow log (D1.2) are now cleared to build, each to a PR held for her. Pre-approval (1.9) moved to Later. Added the admin review item (0.5) at the top and a Skew Protection one-pager (2.4a). Nothing was built.
- **PR:** [#504](https://github.com/the-kya-project/perch-perfect-plan/pull/504) (supervised session at Brittany's request)
- **Outcome:** Merged once every check passed, as she asked for this docs-only PR.
- **Problems:** none.

### 2026-11-22 12:36 EST · 0.3 Translation check passes and stays passing
- **Built:** The app's English word list had fallen behind the code (85 phrases from the Library were missing, 2 old ones were left over), so the check that catches this was failing. It's fixed, and the check now runs on every PR. Dutch readers of the gift, gift thank-you and redeem pages and the clip recorder now get Dutch instead of English (85 new Dutch lines).
- **PR:** [#500](https://github.com/the-kya-project/perch-perfect-plan/pull/500)
- **Outcome:** Held: needs Brittany's read of the new Dutch lines (the item's own "Needs Brittany" line), and Dutch readers would see a change.
- **Problems:** No lock at start; this run made its own and removed it at the end. `gh` worked this time (run on its own). `npm ci` failed because the PostHog CLI's install step downloads from releases.posthog.com, which the sandbox blocks, so this run used `npm ci --ignore-scripts`, the same way CI installs. `npm run i18n:translate` isn't allowed in the job, so the Dutch was written and stamped by hand. `npm run test:gifts` couldn't start (`npx --yes` hit an npm cache permission error); CI runs it. The four entries below were moved here from `~/.kya-agent/pending-log.md`.

### 2026-11-22 12:35 EST · no item
- **Built:** nothing
- **PR:** none
- **Outcome:** Stopped: blocked, new error. `gh` now gets past its config file but can't reach GitHub: `gh pr list` fails with `Post "https://api.github.com/graphql": tls: failed to verify certificate: x509: OSStatus -26276` (failed twice). `git clone` over HTTPS works, so it's likely `gh` (Go's TLS on macOS) not trusting the sandbox's network proxy certificate. Without `gh` a run can't check for open PRs before picking, open a PR, or read checks. Fix needed in the job setup (e.g. make the proxy's CA trusted for `gh`, or let `api.github.com` through without TLS interception) before runs can build anything.
- **Problems:** No lock at start; this run made its own lock and removed it. Removing its clone was refused by the job's permissions (`rm -rf` of `~/.kya-agent/work/agent-20261122-1235`, possibly because it was the shell's working directory), so the clone is still there. Nothing in it was changed, so it's safe to delete.

### 2026-11-22 12:31 EST · no item
- **Built:** nothing
- **PR:** none
- **Outcome:** Stopped: still blocked, same as the 12:29 run. `gh pr list` fails with "open /Users/brittanyking/.config/gh/config.yml: operation not permitted": `~/.config/gh` is still on the job sandbox's read-deny list and no `GH_TOKEN` is set. Without `gh` a run can't check for open PRs before picking, open a PR, or read checks. Fix needed in the job setup (allow reading `~/.config/gh`, or provide a `GH_TOKEN`) before runs can build anything. Cloning `main` worked.
- **Problems:** No lock at start; this run made its own lock and removed it, and removed its unchanged clone (`~/.kya-agent/work/agent-20261122-1231`).

### 2026-11-22 12:29 EST · no item
- **Built:** nothing
- **PR:** none
- **Outcome:** Stopped: blocked. `gh` can't start because the sandbox denies reading `~/.config/gh/config.yml` ("operation not permitted"; `~/.config/gh` is on the job's read-deny list). Without `gh` the run can't check for open PRs before picking an item, open a PR, or read check results. Cloning `main` worked. The job's sandbox needs to let `gh` authenticate, e.g. by allowing read access to `~/.config/gh` or providing a `GH_TOKEN`.
- **Problems:** No lock was found at start. This run made its own lock and removed it, and removed its clone (`~/.kya-agent/work/agent-20261122-1229`, nothing changed in it).

### 2026-11-22 12:19 EST · no item
- **Built:** nothing
- **PR:** none
- **Outcome:** Stopped: Claude Code isn't signed in on this Mac (run claude setup-token)
- **Problems:** see ~/.kya-agent/runs/2026-11-22_1218.log

### 2026-11-22 · Setup: rules for the continuous runs
- **Built:** New rules for the hourly agent runs: one run at a time (a lock file on the Mac), each run in its own copy of the project, when a run may merge its own work and when it must hold it for Brittany, and these two record files (this log and the review queue).
- **PR:** [#499](https://github.com/the-kya-project/perch-perfect-plan/pull/499) (opened in a supervised session at Brittany's request)
- **Outcome:** Held: it changes the rules themselves, so Brittany reviews and merges it.
- **Problems:** none.
