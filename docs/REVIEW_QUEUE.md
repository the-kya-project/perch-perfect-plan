# Review queue

Things for Brittany to look over from the unattended agent runs, with PR links. Agents add new items at the **top** of their section, in the same PR as the work.

**Brittany clears items as she reviews them. Agents never remove or rewrite an item she hasn't cleared,** including items another run added. The rules are in CLAUDE.md, "Working the backlog unattended"; the run-by-run record is [`agent-log.md`](agent-log.md).

---

## Copy that merged

Every new or changed line of wording that merged, so it can be read after the fact. One item per PR.

Format:

```
### [#606](https://github.com/the-kya-project/perch-perfect-plan/pull/606) · Share cards: Save to Photos (merged Nov 29, approved by Brittany)
- "Save to Photos" (new), "Save image" (new, desktop and Android browsers), "Tap Save Image in the menu that opens to add the card to your Photos." (new, iPhone), "Saved to your Photos." (new, native builds), "Kya & Co. can't add photos yet" and the two Settings lines (new, native builds). Dutch to match. The old line under the button, "The card is in your downloads, ready to post.", is now a toast with the same words.

### <PR link> · <item ID> <item title>
- **Where:** <screen, email or file the line appears in>
  - Before: "<old wording>" (or "new")
  - After: "<new wording>"
```

### [#648](https://github.com/the-kya-project/perch-perfect-plan/pull/648) · CD9 The "Get the app" card (admins only, desktop browsers) · **merged Dec 7, 2026, on Brittany's "merge on e2e" without screenshots; the Dutch hasn't been read by a native speaker yet**
- The English is your approved wording, word for word: "Get the Kya & Co. app for daily care", "Weigh-ins, health checks, and reminders work best on your phone.", "Not now". Only the Dutch is new:
- **Where:** the card's title
  - Before: new
  - After: "Download de Kya & Co.-app voor de dagelijkse zorg"
- **Where:** the card's body
  - Before: new
  - After: "Wegen, gezondheidschecks en herinneringen werken het best op je telefoon."
- **Where:** the card's button
  - Before: new
  - After: "Niet nu" (the app's usual Dutch for "Not now")

### [#643](https://github.com/the-kya-project/perch-perfect-plan/pull/643) · CD6 The Journeys grid page (admins only, desktop windows) · **merged on Brittany's OK without screenshots (Dec 2, 2026); wording and Dutch not yet read**
- **Where:** Journeys, the band under the title (only when the community's journeys are shown)
  - Before: new
  - After: "What members are teaching their birds, and how they're doing it." (the mockup's line; Dutch "Wat leden hun vogels leren, en hoe ze dat aanpakken.")
- **Where:** Journeys, the titles in Your journeys and on the grid's cards
  - Before: "[Bird] · [skill]" (the phone's, kept for finished journeys)
  - After: "[Bird] is learning [skill]" for journeys still going (the mockup's; Dutch "[Bird] leert [skill]"). CD4 (#641) adds the same words under its own key for the Feed's right-hand column.
- Reused, no new wording: "Start a journey" (Add something's), "Your journeys", "From the Flock", "Following", "Everyone", "Post an update", "Filter journeys" (the switch's label for screen readers), the phone's "Last posted…", "Paused" and "Learned it" lines.

### [#641](https://github.com/the-kya-project/perch-perfect-plan/pull/641) · CD4 The Feed's desktop layout and right-hand column (admins only, desktop windows) · **merged on Brittany's OK without screenshots (Dec 2, 2026); wording not yet read**
- **Where:** the right-hand column's "Your journeys" card, each journey
  - Before: new
  - After: "{{bird}} is learning {{skill}}", e.g. "Echo is learning step up" (Dutch "{{bird}} leert {{skill}}")
- **Where:** the right-hand column's chapter card, under the event
  - Before: new
  - After: "See the chapter" (Dutch "Bekijk de afdeling")
- Everything else reuses existing wording: the prompt is New post's body placeholder, "Ask a question, share what worked, or say hello." (the mockup has no full stop); "Today's idea", "Share how it went" (the idea page's button) or "See how everyone did" once you've answered; "[chapter] chapter"; "Online"; "Your journeys"; "Post an update"; "Last posted 2 days ago" and the other "Last posted…" lines from "Post an update for…".

### [#638](https://github.com/the-kya-project/perch-perfect-plan/pull/638) · 1.22 Membership in the apps (Apple and Google in-app purchase) · **draft, held, not merged; switched off**
English only (Dutch after your read). Lines already approved in `docs/flock/specs/app-billing-copy.md` (sections 4 and 9) are used as written: "Pick your membership", "Start with your Apple ID. Apple charges your first payment today.", "Your membership renews automatically at the same price until you cancel.", the iPhone "cancel anytime" line, "Continue with Apple", "You'll pay {price} a year, and it renews automatically until you cancel.", "You'll pay with your Apple ID.", "Restore purchases", "Terms of Use", "Privacy Policy", "You pay through Apple.", "Manage in Settings", the Apple-handles-it line, "Please update the app to join the Flock from your iPhone.", both founder lines, the web-member line, both Restore results (Apple), the Ask to Buy line, and the failed-purchase line. **New, for your read:**
- **The purchase screen, with a trial:**
  - "{count} months free" / "{count} days free" (on each plan, from the store's own trial)
  - "{price}/yr", "{price}/mo"
  - "Start your free trial with your Apple ID. Apple won't charge you until it ends." and "Start your free trial with your Google Play account. Google won't charge you until it ends."
  - Under the button, the disclosure: "6 months free, then $299.99 a year. It renews automatically until you cancel, and you can cancel anytime before the trial ends to pay nothing." (and the monthly version)
  - Monthly without a trial: "You'll pay {price} a month, and it renews automatically until you cancel."
  - "We couldn't load the plans from the store. Check your connection and try again."
  - After buying: "Welcome to the Flock." (the approved line, without the renewal date, which the app doesn't know at that moment)
- **Android versions:**
  - "Start with your Google Play account. Google charges your first payment today."
  - "You can cancel anytime in the Play Store. Tap your profile picture, then Payments and subscriptions, at least a day before it renews."
  - "Continue with Google Play", "You'll pay with your Google Play account."
  - "You pay through Google Play.", "Manage in Google Play", "Google Play handles your payment, so you can change your plan or cancel in the Play Store."
  - "Please update the app to join the Flock from your phone."
  - "We couldn't find a Flock membership on this Google account. If you joined on the website, sign in with the same account."
- **Paid through the other store** (an Apple member on Android, or the reverse): "Your membership is with Apple, so you can change your plan or cancel in Settings on your iPhone or iPad." / "Your membership is with Google Play, so you can change your plan or cancel in the Play Store on your Android phone."
- **On the web, for store members** (Membership and billing):
  - "You pay for your membership through Apple. To change your plan or cancel, open Settings on your iPhone, tap your name, then Subscriptions."
  - "You pay for your membership through Google Play. To change your plan or cancel, open the Play Store app, tap your profile picture, then Payments and subscriptions."



### [#628](https://github.com/the-kya-project/perch-perfect-plan/pull/628) · Trial-first billing: reminder email and billing screens · **draft, held, not merged; switched off**
English only (Dutch after your read). Every line below is agent wording waiting for your read.
- **Reminder email, 30 days out** (sent by the app; `src/lib/billingEmails.ts`):
  - Subject: "Your free Flock membership runs until {date}" · preview "A month to go. Add a card whenever suits you."
  - "Hi {first name}," / "Your free time in the Flock runs until {date}, about a month from now. We hope it's been a good place for you and your bird."
  - Members: "If you'd like to stay, add a card any time before then. Nothing is charged until your free time ends, and you can cancel whenever you like." · Founders: "If you'd like to stay, add a card any time before then. Your founding price of $15 a month stays yours, and nothing is charged until your free time ends."
  - "If you'd rather not, there's nothing to do. Your membership will pause, everything you've shared stays saved, and your birds and the care app stay free."
  - Button "Add a card" (opens Membership and billing).
- **Reminder email, 7 days out:**
  - Subject: "Your free Flock membership ends on {date}" · preview "One week left of your free time."
  - "Just a note that your free time in the Flock ends on {date}, a week from now."
  - Members: "To keep your membership going, add a card before then. Your first charge would be on that day, and you can cancel any time." · Founders: "To keep your membership going at your founding price of $15 a month, add a card before then. Your first charge would be on that day."
  - "No card is fine too. Your membership will pause, nothing you've shared is lost, and you can add a card later to pick up where you left off. Your birds and the care app stay free either way."
  - Footer: "You're getting this because your free Flock membership is ending. It's about your account, so there's no unsubscribe link."
- **In-app reminder** (Membership and the top of the Feed): 30 days: "Your free trial runs until {date}. Add a card whenever suits you, and nothing is charged before then." · 7 days: "Your free trial ends on {date}. Add a card to keep your membership going. No card, and it pauses until you add one." · Button "Add a card".
- **Paused** (Feed): "Your membership is paused. Add a card to pick up where you left off." · (Membership): title "Your membership is paused"; "Your free trial ended without a card. Your journeys and posts are all saved. Add a card to pick up where you left off." (founders: "…Your journeys, posts and founding price are all waiting. Add a card to pick up where you left off."); button "Add a card and resume"; "Your first charge is today, when you add the card. Your birds and the care app stay free either way."
- **Trial with no card** (Membership): "Free trial · no card yet", "Free trial ends", "Add a card", "Nothing is charged until your trial ends. If it ends without a card, your membership pauses and everything you've shared stays saved.", "Have a promotion code?", "Apply", "Code added. It applies once your paid membership starts.", "That code didn't work. Check it and try again."
- **Start screens** (replacing the "add your card" wording on the approved 1.14a card step):
  - Before: "Add a card now to stay in the Flock after the free season. You won't pay anything until {date}." → After: "Start your free trial today. No card needed: you'll pay nothing until {date}."
  - Before: "Add your card. $0 due today." → After: "Your free trial starts. No card needed."
  - Before: "Your first charge of {price}, then monthly. Cancel before this date and you won't be charged." → After: "If you've added a card, your first charge of {price}, then monthly. No card, and your membership pauses until you add one." (and the yearly version)
  - Before: "Add my card · $0 today" / "Join Kya's Crew · $0 today" → After: "Start my free trial" / "Start my Kya's Crew trial"; "Secure checkout with Stripe · Cancel anytime" → "No card needed · Cancel anytime"
  - Founders, before: "Add a card by {date} to hold your founding spot and price. You won't pay anything until then." → After: "Start your free trial at your founding price. No card needed: you'll pay nothing until {date}."; "Add your card. Your founding spot is safe. $0 due today." → "Your free trial starts at your founding price. No card needed."; "Without a card on file by {date}, your founding spot is released and can't be claimed again." → "If your trial ends without a card, your membership pauses and your founding price waits for you. Add a card any time to pick it back up."; "Keep my founding spot · $0 today" → "Start my founding membership"
  - "You're all set": "Your place in the Flock is saved for after the free season. Nothing changes until then." → "Your card is saved. Nothing is charged until your free trial ends."; Membership "Free season · you're all set for after" → "Free trial · you're all set for after"
- **Join step:** new "You've had a free trial before. Add a card on Membership and billing to join again."
- **Membership summary card** (English only, as before): "Free trial until {date}", "Paused · add a card to pick up where you left off", "Your last payment didn't go through", "Founding · $15/mo for life".
- **Founding payment alert** (to you only): subject "A founding member's payment didn't go through", with the member's email and links to the invoice and subscription in Stripe's test dashboard.


### [#603](https://github.com/the-kya-project/perch-perfect-plan/pull/603) · CR9 Library search and filters
English only; behind the Flock gate (admins only). Dutch waits for CR14 (English shows until then). From the mockups (Final-06-Library, Final-07-Filters) and spec §7.
- **Where:** Library, the button beside the search
  - Before: new (the Type and Subject chip rows, with "All", are gone)
  - After: "Filters" (read aloud as "Filters, 2 on" when filters are on)
- **Where:** Library, the line under the search
  - Before: new
  - After: "Newest first" / "Oldest first" / "A to Z"
- **Where:** Library, the filters on (each chip and the link after them)
  - Before: new
  - After: "[filter] ×" (read aloud as "Remove [filter]") / "Clear all"
- **Where:** the Filters sheet
  - Before: new
  - After: title "Filters"; "TYPE · pick as many as you like"; "SUBJECT"; "SORT" with "Newest", "Oldest", "A to Z"; "Clear all"; "Show 1 resource" / "Show N resources" ("Show resources" for the moment before the count arrives)
- **Where:** Library tiles, the eyebrow
  - Before: "GUIDE" (the type alone)
  - After: "GUIDE · FORAGING" (the type and the first subject)

### [#601](https://github.com/the-kya-project/perch-perfect-plan/pull/601) · CR7 New post screen
English only; behind the Flock gate (admins only). Dutch waits for CR14 (English shows until then). From the mockup (Final-04-Post) and spec §6.
- **Where:** New post, the Start here tile's line
  - Before: new
  - After: "Say hi and ask first questions"
- **Where:** New post, the Do good tile's line
  - Before: new
  - After: "Rescue needs and causes"
- **Where:** New post, your chapter tile's line
  - Before: new
  - After: "Members near you"
- **Where:** New post, the Flock talk tile's line (the existing `flock.space.learnLine`, now also on this screen)
  - Before: new here
  - After: "Questions, wins, and everyday life with your bird"
- **Where:** New post, the attached bird's box
  - Before: "Change" (the box showed the bird with Change)
  - After: "Remove" (to pick a different bird, tap Attach a bird again)
- **Where:** New post, the "Post to" label
  - Before: "Post to" (sentence case)
  - After: "POST TO" (same string, shown in capitals by the eyebrow style, as in the mockup)

### [#600](https://github.com/the-kya-project/perch-perfect-plan/pull/600) · CR6 Add something sheet
English only; behind the Flock gate (admins only). Dutch waits for CR14 (English shows until then). All from the mockup and spec §5.
- **Where:** the Add something sheet, first row
  - New: "Weigh & check your flock" / "Opens your daily check for all your birds"
- **Where:** the Add something sheet, second row
  - New: "Post to the community" / "Share a win, ask a question, or say hello"
- **Where:** the Add something sheet, third row
  - New: "Post a journey update", with your open journeys under it ("[Bird] · [skill]", joined with "or": "Echo · Step up or Willow · Spin"; three or more read "A, B, or C")
  - New: "Start a journey" (the same row when no journey is open)

### [#599](https://github.com/the-kya-project/perch-perfect-plan/pull/599) · CR5 Feed: From the spaces
English only; behind the Flock gate (admins only). Dutch waits for CR14 (English shows until then).
- **Where:** the Feed, the heading above the posts
  - New: "From the spaces"
- **Where:** the Feed with a space chosen, the chip under the title
  - New: "Feed" with an ×; for screen readers "Show the whole Feed"
- **Where:** a compact post card's photo square, when the post has more photos
  - New: "+{{count}}" (for example "+2")
- **Where:** the Feed title with a space chosen
  - Before: "Feed"
  - After: the space's name ("Start here", "Flock talk", "Do good")
- **Removed with the chips:** "Everything" and, for screen readers, "Filter Today"; the Feed no longer shows "Share something with the Flock" (the chapter's Posts tab still does)

### [#598](https://github.com/the-kya-project/perch-perfect-plan/pull/598) · CR4 Feed: Journeys row and Try today
English only; behind the Flock gate (admins only). Dutch waits for CR14 (English shows until then).
- **Where:** the Feed, the heading above the story circles, and its link
  - New: "Journeys" · "See all"
- **Where:** the first story circle
  - New: "Your journey"; for screen readers "Start a journey" (nothing open) or "Your journeys: post an update"
- **Where:** each story circle, for screen readers only (the circle shows the bird's name)
  - New: "{{name}}'s {{skill}}" and, with an unseen clip, "{{name}}'s {{skill}}, new clip"
- **Where:** the Try today card
  - New: eyebrow "Try today"; button "Tried it", or "See how everyone did" once you've answered
- **Removed with the old cards:** "Today's idea · {{category}}", "We tried it", "You tried it · See how everyone did" (Today's idea card) and "Journeys you follow", "Learned it", "{{name}}'s {{skill}}, {{day}}" (the old rings)

### [#597](https://github.com/the-kya-project/perch-perfect-plan/pull/597) · CR3 Menu badges and the header dot
English only; behind the Flock gate (admins only). Dutch waits for CR14 (English shows until then). Both lines are for screen readers only.
- **Where:** the header's menu tile, while anything in the menu has a badge
  - New: "Menu, new activity" (otherwise it stays "Menu")
- **Where:** each badge in the side menu (the pill itself shows the number or "9+")
  - New: "{{n}} new" (e.g. "3 new", "9+ new")

### [#594](https://github.com/the-kya-project/perch-perfect-plan/pull/594) · CR2 Side menu
English only; behind the Flock gate (admins only). Dutch waits for CR14 (English shows until then).
- **Where:** the side menu (from the header's menu tile)
  - New: "Close menu" (the close button's name for screen readers)
  - New: "How we take care of each other" (under "Community guidelines")
  - New: "Spaces" (eyebrow) · "Introductions and first questions" (under Start here) · "Rescue, conservation, ways to help" (under Do good); Flock talk's line is CR1's "Questions, wins, and everyday life with your bird"
  - New: "Home" · "Sits" (under the existing "My birds")
  - New: "Your profile and posts" · "Settings"
  - Reused: "Community guidelines", "Feed", "Journeys", "{{name}} chapter", "Events", "Notifications"
- **Where:** `/flock/events`, for a member with no chapter
  - New: "Events are coming soon" / "Meetups and online get-togethers happen in chapters. Once you choose your region, your chapter's events will be listed here."
- **Where:** a member's profile
  - New: "Posts" (yours: "Your posts") / empty: "No posts yet" (yours: "You haven't posted yet.")

### [#589](https://github.com/the-kya-project/perch-perfect-plan/pull/589) · CR1 Community bottom bar and header
English only; behind the Flock gate (admins only). Dutch for these waits for CR14: until then Dutch shows the old Dutch for the four changed lines ("Samen leren" and its line and empty state) and English for the new ones.
- **Where:** the Community bottom bar and the Duo / wide-window column
  - Before: "Today" · After: "Feed"
  - New: "Add something" (the gold center button's name for screen readers, and its sheet's title) / "Close" (the sheet's close button)
  - Removed from the bar: "Chapter"
- **Where:** every Community screen's header
  - New: "Menu" (the menu tile's name for screen readers)
  - New: "Kya & Co." (the wordmark)
  - New: "Updates" / "Updates, new activity" (the bell's name for screen readers, without and with unread notifications)
  - Removed: "Spaces" (button) and "You" (the avatar link's name)
- **Where:** the Feed (`/flock`), its title
  - Before: "Today" · After: "Feed"
- **Where:** the space's name everywhere it's shown (the Feed's chips, Post to, post tags, `/admin/review`)
  - Before: "Learn together" · After: "Flock talk"
- **Where:** the space's line (the Spaces sheet, which nothing opens since this PR)
  - Before: "Questions, guides, and what members are working out with their birds." · After: "Questions, wins, and everyday life with your bird" (the spec's wording, no full stop, as written)
- **Where:** the Feed's empty state for Flock talk
  - Before: "No questions yet" / "When members ask, answer, and share what's working with their birds, it will gather here."
  - After: "Nothing here yet" / "Questions, wins, and everyday life with members' birds will gather here." (the spec's proposal)
- **Where:** the Community guidelines page, "How the Flock works" (from #584)
  - Before: "…Learn together is for questions, setups, and what you're working on.…"
  - After: "…Flock talk is for questions, setups, and what you're working on.…" (only the space's name changed; the guidelines version wasn't bumped, see "Decisions agents made")
- **Where:** the Spaces sheet's "Community guidelines" row (from #584): still in the code, but nothing opens the sheet now, so the row isn't shown until CR2's menu row replaces it.

### [#593](https://github.com/the-kya-project/perch-perfect-plan/pull/593) · Dutch for the new English lines · **merged on Brittany's OK (Nov 28, 2026), not yet read by a native speaker**
133 lines, all new Dutch, listed English next to Dutch in [`docs/translations/nl-2026-11-28-new-lines.md`](translations/nl-2026-11-28-new-lines.md). For a native speaker's read.
- **Where:** the guidelines walk-through (44) and full guidelines page (45), the flag sheets (29), the join step (3) and guidelines link (1), all in the Flock; the weather cards on Home and the home postcode in Account (11, behind the `weather_cards` switch).
- **Terms:** "flag" is "melden" ("Meld dit bericht"), the same word as "report"; the promises Dutch-speaking members agree to are in the walk-through section of the list.

### [#591](https://github.com/the-kya-project/perch-perfect-plan/pull/591) · Flagging: one options sheet and the flag sheet (mockups 04–06) · **merged on Brittany's OK (Nov 28, 2026)**
All new member-facing wording, word for word from the approved mockups (source: `src/components/flock/FlagSheets.tsx`). English only; Dutch in the next translation pass.
- **Where:** the ··· options sheet on someone else's post, comment, journey update or member skill
  - Before: "Reply", "Report", "Block [name]", "Block and report", "Cancel"
  - After: "Flag this post" (or "Flag this comment", "Flag this update", "Flag this skill") / "The Kya team reviews it privately. [Name] won't know who flagged it."; "Block [name]" / "You won't see each other's posts, comments, or journeys. You can undo this in Settings."; "Cancel"
- **Where:** the flag sheet (replaces the report sheet)
  - Before: "Report this post", "What's wrong with it?", "Unkind or harassing", "Unsafe advice for birds", "Spam or selling", "Something else", "Anything we should know? (optional)", "Send report"
  - After: "What's going on?" / "The Kya team reviews every flag. [Name] won't know who flagged it."; "Harmful or unkind" / "Harassment, hateful content, or harm to an animal."; "Goes against Kya care standards" / "Like a seed-only diet, clipping, a cage that looks too small, or punishment-based training."; "Spam or selling" / "Ads, affiliate links, or selling or trading birds."; "Something else" / "Tell us a little in the note below."; "Add a note (optional)" with the example "For example, I think this cage may be too small for a macaw."; "Send to the Kya team"; "Sending…"
  - New (not in the mockups; when sending fails): "We couldn't send that. Check your connection and try again."
- **Where:** after sending
  - Before: "Thanks for telling us" / "We'll take a look. Your report is private: the person who posted it won't know it was you." / "Done"
  - After: "Thanks for looking out" / "The Kya team will take a look. If anything needs a follow-up, we'll reach out to [Name] privately, so you won't see a public reply." / then "Flags like this one are reviewed within 24 hours." (Harmful or unkind) or "You can keep scrolling. There's nothing else you need to do." (every other reason) / "Back to the Feed" (from the feed) or "Done" (elsewhere)
- **Where:** the journey story's flag button (screen-reader label) and a member skill's link
  - Before: "Report this update", "Report this skill" · After: "Flag this update", "Flag this skill"
- **Where:** the review queue: new flags show "Harmful or unkind" and "Goes against Kya care standards"; older reports keep "Unkind or harassing" and "Unsafe advice for birds".
- **Gone:** "Block and report", "Report and block", and its thank-you ("We'll take a look. You've also blocked …").

### [#586](https://github.com/the-kya-project/perch-perfect-plan/pull/586) · Dutch wording gaps from #582 · **merged on Brittany's OK (Nov 28, 2026)**
English is unchanged everywhere. New Dutch:
- **Where:** a bird's name in journey and notification lines ("Started from Max' journey")
  - Before: always the English form ("Max's")
  - After: Dutch rules in Dutch: "Kiwi's", "Mango's", "Sunny's"; "Max'", "Iris'"; "Pieters", "Charlies"
- **Where:** `/admin/library`, "Add … before publishing" (admins only)
  - Before: the missing items were always English ("a title, at least one topic")
  - After: "een titel", "een korte samenvatting", "minstens één onderwerp", "de weblink (video's en links hebben er een nodig)"
- **Where:** Community notifications, when several people cheer
  - Before: "3 mensen moedigde … aan" (singular verb)
  - After: "3 mensen moedigden … aan"

### [#584](https://github.com/the-kya-project/perch-perfect-plan/pull/584) · Community guidelines walk-through and guidelines page · **merged on Brittany's OK (Nov 28, 2026)**
All new member-facing wording, word for word from the approved mockups and the prompt (source: `src/flock/guidelines/content.ts`). English only so far: Dutch shows the English until the next translation pass.
- **Where:** walk-through screen 1 (`/flock/agree`)
  - New: "1 of 3" (and "2 of 3", "3 of 3"); "Welcome to the Flock"; "Before you join, here's a quick look at what we're all about."
  - New: "Bridging research and life with birds"; "Researchers"; "Conservationists"; "Parrot owners"; "The Flock brings these communities together. Our care recommendations come from avian research and veterinary science, and our mission is a place where all of us collaborate."
  - New: "What we advocate for"; "A varied, fresh diet" / "We advocate for fresh foods and a quality pellet."; "Fully flighted birds" / "Research shows how beneficial flight is for birds, so we advocate for keeping them flighted whenever possible."; "Good husbandry" / "That means an appropriately sized cage, daily enrichment, plenty of foraging, and time out of the cage."; "Positive reinforcement training" / "Research shows it's the best way to train and bond with a bird. We don't advocate for dominance or punishment-based methods."
  - New: "Most importantly, we're building a bigger table" / "We separate the issue from the person. We're all still learning, so wherever you and your bird are today, you're welcome here."; "Next"
- **Where:** walk-through screen 2 (`/flock/agree?step=2`)
  - New: "How we look after each other"; "This is what makes the Flock different."; "Back" (the arrow's label)
  - New: "We give feedback only when it's asked for" / "If someone asks, "What do you think of my setup?", share kind, honest ideas. If someone just shares a photo of their bird, celebrate the bird, and please don't pile on in the comments."
  - New: "We flag it instead of calling it out" / "If something someone shares worries you, tap flag. The Kya team reviews every single one and reaches out privately, so nobody gets corrected in front of everyone."
  - New: "Health questions go to your vet" / "We never give medical advice here. You're welcome to share what's worked for you, but none of us are avian vets, and posts that give medical advice will be taken down."
  - New: "What you share stays here" / "We never feature your posts or photos anywhere else without asking you first."
- **Where:** walk-through screen 3 (`/flock/agree?step=3`)
  - New: "Our promises to each other"; "This is what every member agrees to before coming in."
  - New, the six promises: "I'll be kind, and I'll give feedback only when someone asks for it." · "I'll flag anything that worries me instead of calling someone out." · "I'll follow science-based care and positive reinforcement training when I share." · "I'll take health questions to an avian vet." · "I won't sell, trade, or breed birds here." · "I understand that harassment and harmful content mean removal from the Flock."
  - New: "Read the full guidelines →"; "I agree, take me to the Flock"; "Saving…"; "Questions? Write to brittany@thekyaproject.com"
  - New (not in the mockups; the error when saving fails): "We couldn't save that just now. Check your connection and tap the button again."
- **Where:** the Community guidelines page (`/flock/guidelines`) and the guidelines box on the join step
  - Before: the six short guidelines ("Welcome to the Flock", "Be kind.", "Put the birds first.", "The Flock isn't your vet.", "No selling or spam.", "Share only what's yours.", "Meet up safely.", and the closing "If something feels wrong, you can report or block anyone…")
  - After: the full text from the prompt, in four sections: "What we believe", "How the Flock works", "How we treat each other", "The rules" (every line in `fullGuidelines()`), with "Questions? Write to brittany@thekyaproject.com" as the footer.
- **Where:** the Spaces sheet
  - New: a "Community guidelines" row at the top, above the three spaces.
- **Where:** walk-through screen 1 (not in the mockup; added at your request)
  - New: a close button (an ×, labelled "Close" for screen readers) where screens 2 and 3 have Back
- **Where:** the join step (`/flock/join`): the guidelines box and the "I agree to the community guidelines" checkbox are gone (agreed in the walk-through)
  - Before: "Choose your chapter, read the community guidelines, and you're in." · After: "Choose your chapter, confirm you're 18 or older, and you're in."
  - Before: "Please confirm you're 18 or older and agree to the guidelines." · After: "Please confirm you're 18 or older."
  - New: "Read the community guidelines →" (a link under "I'm 18 or older")

### [#581](https://github.com/the-kya-project/perch-perfect-plan/pull/581) · D2.2 Weather cards · **held, not merged; switched off**
English only (Dutch after you approve the English). All of it is new and behind the `weather_cards` switch (off). Lines marked "spec" are word for word from the item.
- **Where:** Home, the weather card
  - New: "Hot day ahead: {temp}" (spec) / "Cold night ahead: {temp}" (spec)
  - New: "Keep {bird}'s cage out of direct sun and away from windows, and check the water more often today. A cool shower or misting helps on a hot afternoon." (spec)
  - New: "Keep your birds' cages out of direct sun and away from windows, and check the water more often today. A cool shower or misting helps on a hot afternoon." (the spec's several-birds rule applied)
  - New: "Move the cage away from drafty windows and outside doors tonight. A cover over part of the cage helps hold in warmth, and space heaters stay well away from it." (spec)
  - New: "Forecast for {ZIP}. Change it in Account." (spec) / "Got it" (the seasonal card's existing line)
- **Where:** Home, with no ZIP saved
  - New: "Want a heads-up on very hot or cold days? Add your home ZIP or postcode in Account." (spec)
- **Where:** Account → Home ZIP or postcode
  - New: "Home ZIP or postcode" (spec; the row, the sheet's title and the field label)
  - New: "Optional. We use it only to show heat and cold reminders on Home. We never use your phone's location." (spec)
  - New: "That doesn't look like a ZIP or postcode. Check it and try again." (spec)
  - New: "Remove" (not in the spec). The row reuses "Not set yet", and the sheet reuses "Save changes" / "Saving…".

### [#582](https://github.com/the-kya-project/perch-perfect-plan/pull/582) · Dutch for everything still in English · **merged on Brittany's OK (Nov 28, 2026), not yet read by a native speaker**
1,535 lines, too many to list here: every one, English next to Dutch, is in [`docs/translations/nl-2026-11-28.md`](translations/nl-2026-11-28.md), grouped by screen. For a native speaker's read.
- **Where:** the whole Flock (journeys, posts, chapter, events, places, pods, challenges, votes, library, badges, review and admin screens); the public `/founding` page (48 lines, all English until now); care badges (behind their switch); the weight-baseline lines (draft, behind their switch); a few live care-app lines (6 weight, 16 sitter-check, 2 dashboard, 4 sit form and link); and the emails: sign-in and confirmation (35, the old Dutch kept where it still matched) and gifts (40).
- **Terms:** journey = traject (tab "Trajecten"), chapter = afdeling, chapter lead = afdelingsleider, comment = reactie, reactions = aanmoedigingen, buddy pod = buddygroep, challenge = uitdaging, Today's idea = Idee van de dag, review queue = beoordelingslijst, Resources tab = Bronnen, avian vet = vogeldierenarts, free season = de gratis periode. Brand names stay (Do good, Founding 50, Kya's Crew).
- **Badge names (new):** Vaste weger, Klaar voor de oppas, Trajectafronder, Trucjesster, Uitdagingskampioen, Goede buur.

### [#579](https://github.com/the-kya-project/perch-perfect-plan/pull/579) · Chapter names in Dutch · **merged on Brittany's OK (Nov 28, 2026), not yet read by a native speaker**
Chapter names were rows in the regions table, so they stayed English. The app now shows them in the reader's language wherever the Flock names a chapter (the picker, the Chapter tab, profiles, posts, events, pods, challenges, notifications, the review queue). State codes stay as they are. Not changed: the public `/founding` page (nothing else on it is Dutch yet) and the English-only `/admin/founding`.
- **Where:** every chapter name in the Flock
  - "California" → "Californië"
  - "Florida" → "Florida"
  - "Great Lakes" → "Grote Meren"
  - "Mid-Atlantic" → "Mid-Atlantische staten"
  - "Northeast" → "Noordoosten"
  - "Pacific Northwest" → "Pacifisch Noordwesten"
  - "Southeast" → "Zuidoosten"
  - "Southwest" → "Zuidwesten"
  - "Texas" → "Texas"
  - "Other region" → "Andere regio"

### [#575](https://github.com/the-kya-project/perch-perfect-plan/pull/575) · Join the Flock screen in Dutch · **merged on Brittany's OK (Nov 28, 2026), not yet read by a native speaker**
Dutch ("je") for the rest of the Join screen, after #574. Chapter is "afdeling", community guidelines "communityrichtlijnen"; "de Flock" and "Word lid van de Flock" as in the billing Dutch. The chapter names themselves come from the regions table and stay English.
- **Where:** The "Part of the Flock" sheet (also used wherever a free account taps a Flock-only journey)
  - "Part of the Flock" → "Onderdeel van de Flock"
  - "The Flock is The Kya Project's community, where you'll find your local chapter, a library of guides and recordings, and every training journey, including tricks, nail trims, and stationing." → "De Flock is de community van The Kya Project. Je vindt er je eigen afdeling bij jou in de buurt, een bibliotheek met gidsen en opnames, en elk trainingstraject, ook trucjes, nagels knippen en stationing."
  - "Join the Flock early, while it's free for everyone." → "Word nu al lid van de Flock, nu het nog gratis is voor iedereen."
  - "Join the Flock" → "Word lid van de Flock"
  - "Join the Flock free" → "Word gratis lid van de Flock"
  - "Close" → "Sluiten"
- **Where:** The Join step, chapter picker and messages
  - "Back to my birds" → "Terug naar mijn vogels"
  - "Join the Flock" → "Word lid van de Flock"
  - "Before you go in" → "Voordat je naar binnen gaat"
  - "Choose your chapter, read the community guidelines, and you're in." → "Kies je afdeling, lees de communityrichtlijnen en je bent binnen."
  - "Your chapter" → "Je afdeling"
  - "Members see your region, never your address." → "Leden zien je regio, nooit je adres."
  - "Not chosen yet" → "Nog niet gekozen"
  - "Choose" → "Kiezen"
  - "Change" → "Wijzigen"
  - "Choose your chapter" → "Kies je afdeling"
  - "Your chapter is the members near you. Members see your region, never your address." → "Je afdeling bestaat uit de leden bij jou in de buurt. Leden zien je regio, nooit je adres."
  - "Please read them before you join." → "Lees ze voordat je lid wordt."
  - "I'm 18 or older" → "Ik ben 18 jaar of ouder"
  - "I agree to the community guidelines" → "Ik ga akkoord met de communityrichtlijnen"
  - "Join the Flock" → "Word lid van de Flock"
  - "Joining…" → "Lid worden…"
  - "Loading" → "Laden"
  - "Choose your chapter first." → "Kies eerst je afdeling."
  - "Please confirm you're 18 or older and agree to the guidelines." → "Bevestig dat je 18 jaar of ouder bent en ga akkoord met de richtlijnen."
  - "Joining for the free season has closed." → "Lid worden tijdens de gratis periode kan niet meer."
  - "The Flock isn't open to new members yet." → "De Flock is nog niet open voor nieuwe leden."
  - "The guidelines have just changed. Reload the page to read the new version." → "De richtlijnen zijn net gewijzigd. Laad de pagina opnieuw om de nieuwe versie te lezen."
  - "We couldn't save that. Check your connection and try again." → "We konden dat niet opslaan. Controleer je verbinding en probeer het opnieuw."
  - "You're in" → "Je bent binnen"
  - "The Flock opens on {{date}}. We'll see you there." → "De Flock gaat open op {{date}}. Tot dan!"
  - "The Flock opens soon. We'll see you there." → "De Flock gaat binnenkort open. Tot dan!"
  - "Community guidelines" → "Communityrichtlijnen"
- **Where:** The community guidelines (Join step and /flock/guidelines)
  - "Welcome to the Flock" → "Welkom in de Flock"
  - "We're a community of people who love parrots and want to give them good lives. These are the few things we ask of everyone here." → "We zijn een community van mensen die van papegaaien houden en ze een goed leven willen geven. Dit zijn de paar dingen die we van iedereen hier vragen."
  - "Be kind." → "Wees vriendelijk."
  - "Everyone here is learning, including the people who've had birds for decades. Disagree with ideas, never with people, and assume the best of each other." → "Iedereen hier is aan het leren, ook mensen die al tientallen jaren vogels hebben. Je mag het oneens zijn met ideeën, nooit met mensen, en ga uit van het beste in elkaar."
  - "Put the birds first." → "De vogels komen eerst."
  - "Share what keeps parrots safe and healthy. Posts that encourage harmful care, or the sale of wild-caught birds, will be removed." → "Deel wat papegaaien veilig en gezond houdt. Berichten die schadelijke verzorging aanmoedigen, of de verkoop van in het wild gevangen vogels, worden verwijderd."
  - "The Flock isn't your vet." → "De Flock is niet je dierenarts."
  - "Members share experience, not medical advice. If your bird seems unwell, please call an avian vet before posting." → "Leden delen ervaring, geen medisch advies. Lijkt je vogel ziek? Bel dan eerst een vogeldierenarts voordat je iets plaatst."
  - "No selling or spam." → "Geen verkoop of spam."
  - "Please don't advertise products, services, or birds for sale. Sharing a rescue that needs help is always welcome." → "Maak geen reclame voor producten, diensten of vogels die te koop zijn. Een opvang delen die hulp nodig heeft, is altijd welkom."
  - "Share only what's yours." → "Deel alleen wat van jou is."
  - "Post your own photos, videos, and stories, and don't share anything another member told you privately." → "Plaats je eigen foto's, video's en verhalen, en deel niets wat een ander lid je privé heeft verteld."
  - "Meet up safely." → "Spreek veilig af."
  - "Chapter events happen in public places, and you're never obligated to share where you live." → "Afdelingsevenementen vinden plaats op openbare plekken, en je hoeft nooit te vertellen waar je woont."
  - "If something feels wrong, you can report or block anyone, and the Kya team reviews every report. Members who break these guidelines may have posts removed or lose access to the Flock." → "Voelt er iets niet goed? Je kunt iedereen melden of blokkeren, en het Kya-team bekijkt elke melding. Bij leden die zich niet aan deze richtlijnen houden, kunnen berichten worden verwijderd of kan hun toegang tot de Flock worden ingetrokken."
  - "Questions or a problem?" → "Vragen of een probleem?"
  - "Email the Kya team at {{email}}." → "Mail het Kya-team op {{email}}."

### [#578](https://github.com/the-kya-project/perch-perfect-plan/pull/578) · CR1–CR14 Community navigation redesign (spec and mockups only)
- **Needs:** merge, once you've read the copy below. All nine answers (Nov 28) are recorded in the spec's "Decisions". Merging puts CR1–CR14 at the top of "Ready to build" for the hourly runs.
- **Update, Nov 28 (after merge):** the guidelines walk-through (a separate session) replaces CR11 and CR12, so the placeholder guidelines and agreement copy below won't be built; your final text from that work is used instead. CR13: you chose "flag" (Nov 28), so the walk-through's post options, flag sheet and flag sent (04–06) replace Final-08, and that copy below won't be built either.
- **Space renamed** (your call, Nov 28; built in CR1):
  - "Learn together" → "Flock talk" (sentence case: "Flock" is the community's name, "talk" lowercase)
  - "Questions, guides, and what members are working out with their birds." (Spaces sheet) and "Questions and what's working" (mockups) → "Questions, wins, and everyday life with your bird"
  - Feed empty state for the space: "No questions yet" / "When members ask, answer, and share what's working with their birds, it will gather here." → "Nothing here yet" / "Questions, wins, and everyday life with members' birds will gather here." (proposed)
- **Placeholder copy for your review** (from the approved mockups; you'll supply the final text, and it must be final before opening, step 6 of the opening checklist):
  - **Guidelines page (Final-10):**
    - Intro: "The Flock is a place to get better at caring for our birds, together. These guidelines keep it kind, useful, and safe for everyone."
    - What we believe: "Every bird deserves a good life, and most mistakes come from not knowing, not from not caring." / "We share what we've learned so the next bird, and the next person, has an easier time."
    - How we treat each other: "Kindness first, no shaming, and assume good intent."
    - Health questions go to your vet: "We share experiences, but we never diagnose."
    - Posting and sharing: "What belongs where, and how Do good posts are reviewed."
    - How moderation works: "How the Kya team handles reports and removals."
    - Button: "Report something"; its sheet: "Report a post or comment", "Report a member", "Email the Kya team"
  - **Agreement screen (Final-11):**
    - "Welcome to the Flock" / "Before you join in, take a minute to read how we take care of each other here."
    - "Be kind" · "No shaming. Assume everyone here loves their birds."
    - "Health questions go to your vet" · "We share experiences, never diagnoses."
    - "Share what's yours" · "Your own photos, stories, and questions."
    - "Zero tolerance for abuse" · "Harassment or harmful content is removed, and the person may be removed too." (keep this line in the final version: Apple 1.2)
    - "Read the full guidelines" / "I agree, take me to the Flock" / "You'll see this again if the guidelines change."
- **Other new copy** (from the mockups; each item lists its exact lines again when it's built):
  - Bottom bar: "Today" → "Feed"; "Add something" (center button, screen readers)
  - Header: "Menu", "Menu, new activity", "Updates"
  - Menu: "Community guidelines" · "How we take care of each other"; "Spaces"; space lines (changed from the Spaces sheet's longer ones) "Introductions and first questions", "Questions, wins, and everyday life with your bird", "Rescue, conservation, ways to help"; "[Chapter] chapter"; "Events"; "My birds"; "Home"; "Sits"; "Your profile and posts"; "Notifications"; "Settings"; page "Events are coming soon"
  - Feed: "Journeys", "See all", "Your journey", "Start a new journey", "Try today", "Tried it", "See how everyone did", "From the spaces", "(you)"
  - Add sheet: "Add something"; "Weigh & check your flock" · "Opens your daily check for all your birds"; "Post to the community" · "Share a win, ask a question, or say hello"; "Post a journey update" · "[Bird] · [skill]"; "Start a journey"
  - New post: tile lines "Questions, wins, and everyday life with your bird", "Say hi and ask first questions", "Rescue needs and causes", "Members near you"; "Remove"; "Save to [bird]'s moments too"; "Saved to [bird]'s moments"; "Your post is up. We couldn't save it to [bird]'s moments."
  - Post options: "Post options", "Report this post", "Report this comment", "Report this member", "Block this member", "Reports go to the Kya team. Blocking hides their posts and comments from you.", "Edit", "Delete", "Report [name]"
  - Library: "Search the library", "Filters", "Newest first", "TYPE · pick as many as you like", "Subject", "Sort", "Newest", "Oldest", "A to Z", "Clear all", "Show N resources"
  - Moments (care side, Flock members only): "Also share with the community" · "Posts to the community Feed with [bird]'s photo"
  - Join: the "I agree to the community guidelines" checkbox and "Join the Flock" give way to "Continue" (chapter and 18+ screen) and the agreement screen's button

### [#572](https://github.com/the-kya-project/perch-perfect-plan/pull/572) · 1.13b Care badges · **merged on Brittany's OK (Nov 28, 2026), switched off**
English only (Dutch after you approve the English). Everything is behind the `care_badges` switch (off). All new. Lines marked "mockup" are word for word from `SpecBadges.dc.html`.
- **Where:** the bird page's record list
  - New: "Badges" / "{n} of 4 earned"
- **Where:** the launch pop-up on the bird page
  - New: "New: badges" (mockup) / "Here's what you've already earned" (mockup) / "See all badges" (mockup) / "Not now" (mockup)
  - New: "You've been caring for {name} for a while. These count." (the mockup has "You've been caring for Juno and the flock for a long time. These count."; "the flock" left out for free users)
- **Where:** the "Badge earned" card on the bird page
  - New: "Badge earned" (mockup) / "Got it" / "See all badges"
  - New: "You've weighed {name} {n} weeks in a row." (mockup)
  - New: "You've checked on {name} {n} days in a row."
  - New: "{name}'s care plan is ready for anyone who looks after {name}."
  - New: "You sent a pet sitter link for {name}."
- **Where:** the bird's Badges screen
  - New: "Badges" / "{n} of 4 earned" / "{name}'s care badges"
  - New: "Steady scale", "Daily check-in", "Plan ready", "Sitter ready" (mockup), "{n} weeks", "{n} days"
  - New: "Steady scale: weigh {name} at least once a week, 4 weeks in a row. There are levels at 12 and 52 weeks."
  - New: "Daily check-in: do {name}'s daily health check 7 days in a row. There's a level at 30 days."
  - New: "Plan ready: finish every section of {name}'s care plan."
  - New: "Sitter ready: send a pet sitter link for {name}."
  - New: "Earned {date}." / "{level} reached {date}." / "Next level at {n} weeks." / "Next level at {n} days."
  - New: "Badges reward the care you keep up, never a weight, a trend or a health result." (the mockup's line is "Badges reward the habit of weighing, never a weight or a trend.")

### [#574](https://github.com/the-kya-project/perch-perfect-plan/pull/574) · 1.16 Rescue partner codes, Dutch · **merged on Brittany's OK (Nov 28, 2026), not yet read by a native speaker**
Dutch (informal "je", as the rest of the app) for every rescue-code line from #565, for you or a native speaker to read. Same terms as the billing and gift Dutch: "de Flock", "Word lid van de Flock", "de gratis periode"; "rescue" is "opvang", "rescue code" is "opvangcode".
- **Where:** Join screen card (Join sheet, Join step, redeem page)
  - "Have a rescue code?" → "Heb je een opvangcode?"
  - "Your adoption is being confirmed" → "We bevestigen je adoptie"
  - "We'll send a welcome message once it's confirmed, usually within a day or two." → "We sturen je een welkomstbericht zodra die bevestigd is, meestal binnen een dag of twee."
  - "Your rescue adoption is confirmed" → "Je adoptie via de opvang is bevestigd"
  - "You have six months in the Flock, free." → "Je krijgt zes maanden in de Flock, gratis."
  - "We couldn't confirm your adoption" → "We konden je adoptie niet bevestigen"
  - "See what happened and try again." → "Bekijk wat er is gebeurd en probeer het opnieuw."
- **Where:** Code screen, form, being confirmed, welcome, declined, founder (`/flock/rescue`)
  - "Have a rescue code?" → "Heb je een opvangcode?"
  - "Adopted from a partner rescue? Your code gives you six months in the Flock." → "Geadopteerd via een partneropvang? Met je code krijg je zes maanden in de Flock."
  - "Back" → "Terug"
  - "Back to Join the Flock" → "Terug naar lid worden"
  - "Rescue code" → "Opvangcode"
  - "Continue" → "Doorgaan"
  - "Checking…" → "Controleren…"
  - "Enter the code your rescue gave you." → "Vul de code in die je van de opvang hebt gekregen."
  - "That code didn't work. Check it with your rescue and try again." → "Die code werkt niet. Check hem bij de opvang en probeer het opnieuw."
  - "This account has already used a rescue code." → "Met dit account is al een opvangcode gebruikt."
  - "Congratulations on your new bird. Tell us a little about the adoption so we can confirm it." → "Gefeliciteerd met je nieuwe vogel. Vertel ons iets over de adoptie, dan kunnen we die bevestigen."
  - "Bird's name" → "Naam van je vogel"
  - "Species" → "Soort"
  - "Adoption date" → "Adoptiedatum"
  - "Send for confirmation" → "Verstuur ter bevestiging"
  - "Sending…" → "Versturen…"
  - "You'll get a welcome message once it's confirmed, usually within a day or two." → "Je krijgt een welkomstbericht zodra die bevestigd is, meestal binnen een dag of twee."
  - "Add your bird's name." → "Vul de naam van je vogel in."
  - "Add your bird's species." → "Vul de soort van je vogel in."
  - "Choose the adoption date. It can't be in the future." → "Kies de adoptiedatum. Die kan niet in de toekomst liggen."
  - "Your adoption is being confirmed" → "We bevestigen je adoptie"
  - "We're confirming {{bird}}'s adoption with {{rescue}}." → "We bevestigen de adoptie van {{bird}} bij {{rescue}}."
  - "You'll get a welcome message here once it's confirmed, usually within a day or two." → "Je krijgt hier een welkomstbericht zodra die bevestigd is, meestal binnen een dag of twee."
  - "Welcome to the Flock" → "Welkom in de Flock"
  - "{{rescue}} confirmed {{bird}}'s adoption. You have six months in the Flock, free." → "{{rescue}} heeft de adoptie van {{bird}} bevestigd. Je krijgt zes maanden in de Flock, gratis."
  - "Your six months: {{start}} to {{end}}." → "Je zes maanden: {{start}} tot {{end}}."
  - "Your six months start when the free season ends." → "Je zes maanden beginnen als de gratis periode afloopt."
  - "Continue" → "Doorgaan"
  - "We couldn't confirm this adoption" → "We konden deze adoptie niet bevestigen"
  - "{{rescue}} couldn't confirm {{bird}}'s adoption. If you think that's a mistake, check with your rescue and try again, or email us at {{email}}." → "{{rescue}} kon de adoptie van {{bird}} niet bevestigen. Denk je dat dit niet klopt? Check het bij de opvang en probeer het opnieuw, of mail ons op {{email}}."
  - "Try again" → "Opnieuw proberen"
  - "You already have a founding spot" → "Je hebt al een oprichtersplek"
  - "Rescue codes can't be combined with a founding spot, and your founding membership already includes the Flock." → "Een opvangcode kan niet samen met een oprichtersplek worden gebruikt, en je lidmaatschap als oprichter hoort al bij de Flock."
- **Where:** `/admin/rescues` and the add/edit sheet (admins only)
  - "Rescue partners" → "Partneropvangen"
  - "Admin · each adoption gives six months in the Flock, free" → "Beheer · elke adoptie geeft zes maanden in de Flock, gratis"
  - "Partner rescues and their codes" → "Partneropvangen en hun codes"
  - "Waiting for confirmation" → "Wacht op bevestiging"
  - "Partners" → "Partners"
  - "Rescue adoption" → "Adoptie via de opvang"
  - "{{bird}} · {{species}}" → "{{bird}} · {{species}}"
  - "{{rescue}} · adopted {{date}}" → "{{rescue}} · geadopteerd op {{date}}"
  - "From {{name}}" → "Van {{name}}"
  - "This account has a founding spot, so it can't use a rescue code. Decline it." → "Dit account heeft een oprichtersplek en kan dus geen opvangcode gebruiken. Wijs het af."
  - "{{count}} redeemed" → "{{count}} ingewisseld"
  - "{{count}} redeemed" → "{{count}} ingewisseld"
  - "{{count}} of {{limit}} redeemed" → "{{count}} van {{limit}} ingewisseld"
  - "{{count}} of {{limit}} redeemed" → "{{count}} van {{limit}} ingewisseld"
  - "{{count}} waiting" → "{{count}} wacht"
  - "{{count}} waiting" → "{{count}} wachten"
  - "Paused" → "Gepauzeerd"
  - "Edit" → "Bewerken"
  - "Add a partner rescue" → "Partneropvang toevoegen"
  - "No partner rescues yet. Add one to give it a code for its adopters." → "Nog geen partneropvangen. Voeg er een toe om een code voor haar adoptanten te maken."
  - "We couldn't load the partners. Try again." → "We konden de partners niet laden. Probeer het opnieuw."
  - "Add a partner rescue" → "Partneropvang toevoegen"
  - "Edit partner rescue" → "Partneropvang bewerken"
  - "Rescue name" → "Naam van de opvang"
  - "Code" → "Code"
  - "One code the rescue shares with every adopter. Letters and numbers only." → "Eén code die de opvang met elke adoptant deelt. Alleen letters en cijfers."
  - "Limit on uses (optional)" → "Maximaal aantal keer gebruiken (optioneel)"
  - "Leave blank for no limit. Adoptions waiting and approved both count." → "Laat leeg voor geen maximum. Adopties die wachten en die zijn goedgekeurd tellen allebei mee."
  - "Pause this code" → "Deze code pauzeren"
  - "While it's paused, adopters can't use the code. Adoptions already sent can still be approved." → "Zolang de code gepauzeerd is, kunnen adoptanten hem niet gebruiken. Adopties die al zijn verstuurd, kun je nog wel goedkeuren."
  - "Add partner" → "Partner toevoegen"
  - "Save changes" → "Wijzigingen opslaan"
  - "Saving…" → "Opslaan…"
  - "Add the rescue's name." → "Vul de naam van de opvang in."
  - "Codes are 4 to 30 letters or numbers." → "Een code is 4 tot 30 letters of cijfers."
  - "Leave the limit blank, or use a whole number." → "Laat het maximum leeg, of vul een heel getal in."
  - "Another partner already uses that code." → "Een andere partner gebruikt die code al."
- **Where:** `/admin/review` chip
  - "Rescues {{count}}" → "Opvang {{count}}"
  - "Rescues {{count}}" → "Opvang {{count}}"

### [#565](https://github.com/the-kya-project/perch-perfect-plan/pull/565) · 1.16 Rescue partner codes · **merged on Brittany's OK (Nov 26, 2026)**
English only (Dutch comes after you approve the English). Everything is behind `flock_enabled()` (admins only). All new: there was no wording here before. Lines marked "mockup" are word for word from `SpecRescueCodes.dc.html`.
- **Where:** the Join screen's "Join the Flock" sheet, under "Join the Flock free", and at the bottom of the Join step; the redeem page under "Redeem my gift"
  - New: "Have a rescue code?" (mockup)
  - New: "Adopted from a partner rescue? Your code gives you six months in the Flock." (mockup)
- **Where:** the same card on the Join screen, once a code is sent
  - New: "Your adoption is being confirmed" / "We'll send a welcome message once it's confirmed, usually within a day or two."
  - New: "Your rescue adoption is confirmed" / "You have six months in the Flock, free."
  - New: "We couldn't confirm your adoption" / "See what happened and try again."
- **Where:** the code screen (`/flock/rescue`)
  - New: "Back to Join the Flock" (header link)
  - New: "Have a rescue code?" (title), "Rescue code" (field, mockup), placeholder "BIRDSANDBEAKS" (mockup), "Continue", "Checking…"
  - New: "Enter the code your rescue gave you."
  - New: "That code didn't work. Check it with your rescue and try again." (wrong, paused and full codes all get this)
  - New: "This account has already used a rescue code."
  - Reused: "That's a lot of tries in a short time. Please wait an hour, then try again." (the gift page's line)
- **Where:** the adoption form (mockup screen 2)
  - New: "Back" (header link), "Rescue code" (title) with the rescue's name under it (mockup)
  - New: "Congratulations on your new bird. Tell us a little about the adoption so we can confirm it." (mockup)
  - New: "Bird's name", "Species", "Adoption date" (mockup)
  - New: "Send for confirmation" (mockup), "Sending…"
  - New: "You'll get a welcome message once it's confirmed, usually within a day or two." (mockup)
  - New: "Add your bird's name." / "Add your bird's species." / "Choose the adoption date. It can't be in the future."
- **Where:** after sending
  - New: "Your adoption is being confirmed" (title)
  - New: "We're confirming {bird}'s adoption with {rescue}."
  - New: "You'll get a welcome message here once it's confirmed, usually within a day or two."
  - Reused: "Back to my birds"
- **Where:** the welcome, once you approve it
  - New: "Welcome to the Flock"
  - New: "{rescue} confirmed {bird}'s adoption. You have six months in the Flock, free."
  - New: "Your six months: {start} to {end}." (once the dates are set) or "Your six months start when the free season ends." (before opening day is set)
  - New: "Continue" (goes on to the Join screen's chapter and guidelines)
- **Where:** if you decline it
  - New: "We couldn't confirm this adoption"
  - New: "{rescue} couldn't confirm {bird}'s adoption. If you think that's a mistake, check with your rescue and try again, or email us at brittany@thekyaproject.com."
  - New: "Try again", "Back to Join the Flock"
- **Where:** a founder who opens the code screen
  - New: "You already have a founding spot"
  - New: "Rescue codes can't be combined with a founding spot, and your founding membership already includes the Flock."
- **Where:** `/admin/rescues` (admins only; mockup screen 3 without "Sponsored seats")
  - New: "Rescue partners" (title, mockup), "Admin · each adoption gives six months in the Flock, free"
  - New: "Waiting for confirmation", "Partners" (mockup)
  - New card: "Rescue adoption", "{bird} · {species}" (mockup), "{rescue} · adopted {date}" (mockup), "From {name}" (the adopter's name on their care account), "Approve" / "Decline" (mockup)
  - New: "This account has a founding spot, so it can't use a rescue code. Decline it."
  - New partner line: "{code} · {count} redeemed" (mockup) or "{count} of {limit} redeemed", plus "{count} waiting"; "Paused"; "Edit" (mockup)
  - New: "Add a partner rescue" (mockup)
  - New: "No partner rescues yet. Add one to give it a code for its adopters." / "We couldn't load the partners. Try again."
- **Where:** the add/edit sheet on `/admin/rescues`
  - New: "Add a partner rescue" / "Edit partner rescue"
  - New: "Rescue name", "Code", "One code the rescue shares with every adopter. Letters and numbers only."
  - New: "Limit on uses (optional)", "Leave blank for no limit. Adoptions waiting and approved both count."
  - New: "Pause this code", "While it's paused, adopters can't use the code. Adoptions already sent can still be approved."
  - New: "Add partner" / "Save changes" / "Saving…"
  - New: "Add the rescue's name." / "Codes are 4 to 30 letters or numbers." / "Leave the limit blank, or use a whole number." / "Another partner already uses that code."
- **Where:** `/admin/review`
  - New chip: "Rescues {count}" (admins only)
- **Where:** Flock settings, under "Review queue" (admins only)
  - New row: "Rescue partners" / "Partner rescues and their codes"

### [#563](https://github.com/the-kya-project/perch-perfect-plan/pull/563) · 1.15a Kya's Crew on the payment screen · **approved by Brittany (Nov 26, 2026)**
English only (Dutch waits for your read). All behind `BILLING_ENABLED` (off), web only. Prices come from Stripe; the amounts below are the ones in your mockup. Everything is from `CrewCardStep.dc.html` word for word unless marked "not in the mockup".
- **Where:** the card step, above the tiles (only when the Crew prices are set)
  - Before: "Pick how you pay"
  - After: "Pick your membership", then a small heading "Flock membership" above Yearly and Monthly
- **Where:** the Kya's Crew box under the Flock tiles
  - New: "Kya's Crew" / "For members who want to give a little more"
  - New: "Everything in a Flock membership" / "**25%** of what you pay goes to parrot rescue and conservation partners" / "Crew memberships help support free Flock access for rescue adopters"
  - New tiles: "Crew yearly", "$37/mo", "$444 once a year", "Save $96"; "Crew monthly", "$45/mo", "Billed monthly"
- **Where:** the giving panel at the top, with a Crew plan picked
  - Before: "Every membership gives back" / "20%"
  - After: "Kya's Crew gives back more" / "25%"
- **Where:** "What your membership keeps", with a Crew plan picked
  - New last line: "Crew memberships help support free Flock access for rescue adopters"
- **Where:** the button, with a Crew plan picked
  - Before: "Add my card · $0 today"
  - After: "Join Kya's Crew · $0 today"
- **Where:** the card step after the free season, with a Crew plan picked (not in the mockup)
  - Before: "Join the Flock"
  - After: "Join Kya's Crew"
- **Where:** Stripe's save-the-card page in the free season's last 48 hours, for a Crew plan (not in the mockup)
  - Before: "The Flock, {{price}} a year. You won't be charged until {{date}}. Cancel anytime before then from Membership and billing." (and "a month")
  - After: "Kya's Crew, {{price}} a year. You won't be charged until {{date}}. Cancel anytime before then from Membership and billing." (and "a month")
- **Where:** "You're all set" for a Crew member (not in the mockup)
  - Before: "**Thank you.** 20% of your membership will go to parrot rescue and conservation partners."
  - After: "**Thank you.** 25% of your Crew membership will go to parrot rescue and conservation partners."
  - Plan row: Before "Yearly" / "Monthly"; After "Crew yearly" / "Crew monthly"
- **Where:** Membership and billing, for a Crew member (not in the mockup)
  - Before: "Flock member" and "**Your membership gives back.** 20% goes to parrot rescue and conservation partners."
  - After: "Kya's Crew" and "**Your Crew membership gives back more.** 25% goes to parrot rescue and conservation partners."

### [#560](https://github.com/the-kya-project/perch-perfect-plan/pull/560) · 1.20d Diet conversion rework (Brittany approved the wording, Nov 25, 2026)
English only (Dutch waits for your read of the English). Behind `journeys_enabled()` (off in production) and the Flock gate. Both lines also go in the vet packet.
- **Where:** Diet conversion's setup, above the vet card, for an eclectus, only once the `diet_eclectus_alert` switch is on (it starts off)
  - New (the spec's draft, word for word): "Eclectus have specific food needs. They generally do best on plenty of fresh vegetables and fruit, and many avian vets advise caution with heavily fortified pellets and added vitamins. Please make a plan with your avian vet before changing {{name}}'s food."
- **Where:** Diet conversion's setup, "Safeguards built into this journey" (template text, draft)
  - Before: "Daily weigh-ins are part of every step, and the journey shows the weight trend right on its page."
  - After: "Daily weigh-ins are part of the whole journey, and the journey shows the weight trend right on its page."
- **Where:** the same "Safeguards built into this journey" list (template text, draft). Removed at Brittany's request (Nov 25, 2026).
  - Before: "If weight drops, the journey pauses with a clear message to call your avian vet. For Flock members, this uses the bird's own baseline alerts."
  - After: "If weight drops, the journey pauses with a clear message to call your avian vet."

### [#559](https://github.com/the-kya-project/perch-perfect-plan/pull/559) · 1.20c Member skills
English only (Dutch waits for your read of the English). Behind `journeys_enabled()` (off in production) and the Flock gate, so nobody sees these yet. Keys in `src/locales/en.jsonc`. **Please read the "Member-supplied journey" line especially.**
- **Where:** everywhere another member's own skill appears (journey page, Journeys tab cards, Today's cards, Skills from the Flock, its setup)
  - New: "Member-supplied journey"
  - New: "A member shared this skill. It hasn't been reviewed by The Kya Project."
- **Where:** Your own skill
  - Removed: "Milestones", "3 to 8 small steps, in order.", "Milestone {{n}}", "Remove milestone {{n}}", "Add a milestone"
  - Kept: "What's the goal?", "Bath time, harness, quieter mornings…"
  - New: "What does it look like?", "Optional", "In your own words: what will your bird do when it's learned?", "{{used}} of {{max}}" (the counter, e.g. "28 of 500")
  - New, when the name is one of the 14: "{{skill}} is one of our skills, with its description and safety notes." and "Start {{skill}} instead"
- **Where:** Pick a skill (members only)
  - New button: "Skills from the Flock"
- **Where:** Skills from the Flock
  - New: "Skills from the Flock" (title), "Search skills" (screen readers), "Bath time, harness, ringing a bell…" (search placeholder), "From {{name}} journey" (e.g. "From Sunny's journey · Robin P."), "No shared skills match that yet.", "No member skills shared yet.", "Skills from the Flock come with Flock membership." (a free account opening the link)
- **Where:** a member skill's setup and journey page
  - New: "See {{name}} journey", "Report this skill", "Start this skill", "Started from {{name}} journey", "Skill not available", "This skill isn't shared any more."
- **Where:** the report sheet, review queue and notifications
  - New: "Report this skill" (sheet title), "Report · member skill", "(no description)" (a reported skill with no description), "your skill {{skill}}" (a reviewer's notice)

### [#557](https://github.com/the-kya-project/perch-perfect-plan/pull/557) · 1.11 Buddy pods follow-up (#548): no buddy groups, stage pills · **merged Nov 25, 2026**
Merged with Brittany's go-ahead. English only (pods have no Dutch yet).
- **Where:** setup screen, "Pair me with buddies" box (`flock.pods.optInLine`)
  - Before: "A small group of 3 to 6 members on the same journey, from your chapter when possible. You can leave anytime."
  - After: "A small group of 3 to 6 members on the same skill, from your chapter when possible. You can leave anytime."
- **Where:** setup screen, the line under the box when Just me is picked (`flock.pods.optInJustMe`)
  - Before: "Your buddies see your name and that you're on this journey. Your progress stays private while the journey is Just me."
  - After: "Your buddies see your name and that you're on this skill, but not where you are on it."
- **Where:** Flock settings → Buddy pods, empty list (`flock.pods.listEmpty`)
  - Before: "When you start a journey, tick "Pair me with buddies working on this too" to join a small group on the same journey."
  - After: "When you start a skill, tick "Pair me with buddies working on this too" to join a small group working on the same one."
- **Where:** Flock settings → Privacy, what members see (`flock.privacy.see.pods`)
  - Before: "In a buddy pod you joined: that you're on the journey, and your progress unless the journey is "Just me""
  - After: "In a buddy pod you joined: that you're on the journey, and where you are on it (working on it, learned it, or happy where we are) unless the journey is "Just me""
- **Where:** pod page, the pill on each member row (new: `flock.pods.stageWorking`, `stageLearned`, `stageHappy`, `stagePrivate`)
  - Before: a progress bar, "Finished" after the name, or "Progress kept private"
  - After: "Working on it" / "Learned it" / "Happy where we are", or "Journey kept private" (plain quiet text, no pill)
- **Where:** "Your buddy pod has closed" card on a journey, under "Find new buddies" (new: `flock.pods.readOldPod`)
  - Before: (none)
  - After: "Read the old pod" (links to the closed pod)
- **Where:** `/admin/pods`, member rows
  - Before: "Finished" (`flock.pods.finishedTag`)
  - After: "Learned it" or "Happy where we are" (the stage strings above)
- **Where:** pod page, "You finished!" card: unchanged words ("Stay in the pod to cheer the others on, or leave whenever you like."), now shown for "learned it" and "we're happy where we are" alike.
- **Removed:** "Keep going together?" card (`flock.pods.keepGoingTitle`, `keepGoingLine`, `keepGoingYes` "Yes, keep going", `keepGoingNo` "No, thanks"); "Buddy group" (`flock.pods.groupTitle`); "How did your week go?" (`flock.pods.weeklyGroup`); "Asking to keep going" (`flock.podsAdmin.asking`); "{{name}}'s progress" (`flock.pods.progressAria`); "Progress kept private" (`flock.pods.progressPrivate`); "Finished" (`flock.pods.finishedTag`).

### [#554](https://github.com/the-kya-project/perch-perfect-plan/pull/554) · 1.20b Journeys redesign: screens
English only (Dutch waits for your read of the English, as 1.20 says). Behind `journeys_enabled()` (off in production) and the Flock gate, so nobody sees these yet. Keys in `src/locales/en.jsonc`.
- **Where:** Journeys tab
  - "Start a journey" → "Start something new"
  - New: "Your journeys", "Paused", "From the Flock", "Day {{day}}", "Learned it · {{count}} days", "Learned it" (card pill; was "Finished"), "Happy where we are"
  - Card line. Before: "{{done}} of {{total}} · [owner] · N following". After: "Day 17 · [owner] · N following" (or "Learned it · 31 days")
  - Empty For you. Before: "Journeys are members' stories told one step at a time: a new trick, a calmer bird, a better diet. The first ones will appear here." After: "Journeys are members' stories of teaching their birds: a new trick, a calmer vet visit, a better diet. The first ones will appear here."
  - Empty Following. Before: "Follow a member's journey and each new step they share will show up here." After: "Follow a member's journey and each update they share will show up here."
  - "Post an update for…" rows: the "3/7" ring became a "Day N" badge ("Day")
- **Where:** Pick a skill
  - Title. Before: "Start a journey". After: "Pick a skill"
  - Groups. Before: "The basics · free", "Flock journeys". After: "Handling and health", "Foundations", "Food", "Tricks"
  - Row line. Before: "{{count}} milestones · usually {{length}}". After: the skill's description
  - Before: "{{name}} knows this". After: "{{name}} already knows this"
  - Before: "Write your own journey". After: "Your own skill" (button and the custom screen's title)
  - Removed: "{{name}}, part of the Flock" (the lock's label)
- **Where:** a skill's page and setup
  - Line under the title. Before: "{{name}} new journey". After: "for {{name}}"
  - New: "Safety notes", "How others did it", "Journeys and tips from Flock members", "No one has shared a journey for this skill yet. Yours could be the first.", "Learned it in {{count}} days", "Set it up", "{{skill}} video"
  - Removed: "Where is {{name}} starting?", "Tap anything she/he/they already do(es).", "Already", "Start here", "Leave at least one step to work on, or mark the whole skill as known instead.", "Day-one clip", "Record or add a clip", "Day-one clip added", "Replace", "You'll compare it with later clips. It's worth the 30 seconds.", "This journey is only available to Flock members."
- **Where:** the "Part of the Flock" sheet (free accounts; still no price)
  - Title. Before: "Teach {{bird}} to wave" (and the other six per-skill titles). After: "See how others did it", or "Ask the Flock"
  - Before: "Tricks like this one are only available to Flock members." After: "In the Flock, members share their journeys and what helped them, so you can see how other birds learned {{skill}}." / "In the Flock, you can ask other members about your journey and hear from people who've been there."
  - Before: "The Flock is The Kya Project's community, where you'll find your local chapter, a library of guides and recordings, and every training journey, including tricks, nail trims, and stationing." After: "The Flock is The Kya Project's community, where you'll find your local chapter, a library of guides and recordings, and other members' journeys."
- **Where:** the journey page
  - Removed: "{{done}} of {{total}}", " · next: {{next}}" and the step bar
  - New: "About this skill", "{{name}} learned it!", "{{name}} is on the new diet" (Diet conversion), the confirm sheet's "This finishes the journey and adds {{skill}} to {{name}} skills." / "This finishes the journey. Keep weighing {{name}} as usual." (Diet conversion), "Finish the journey", "Not yet"
  - Clip tag. Before: "Milestone". After: "Big moment" (also the story viewer, where it was "Milestone {{n}} of {{total}}")
  - Delete. Before: "This removes the journey, its milestones and its {{count}} clips for good. It can't be undone." After: "This removes the journey and its {{count}} clips for good. It can't be undone."
  - Day one vs. now. Before: "{{days}} days, {{sessions}} sessions, {{milestones}} milestones." After: "{{days}} days, {{sessions}} sessions, {{count}} big moments." (or without the last part when there are none)
- **Where:** Post an update
  - Removed: "Working on:", "Did {{name}} {{ask}}?", "Did {{name}} get this one? “{{title}}”", "Yes!", "Not yet"
  - New: "This was a big moment", "A first, a breakthrough, or a day worth remembering. Followers see it on Today, and you can make a share card.", "Your question will show to the Flock too, so members can answer.", "Only you can see this journey, so only you will see the question.", "Ask the Flock", "What a moment for {{name}}!"
  - The vet nudge's existing cards now show here too (no new wording).
- **Where:** finished
  - Title. Before: "{{name}} learned {{skill}}". After: "{{name}} learned {{skill}}!" or "{{name}} is on the new diet"
  - Button. Before: "Share and finish" / "Finish". After: "Done"
- **Where:** Today
  - Pill. Before: "Milestone {{n}} of {{total}} · {{name}} {{skill}}". After: "Big moment · {{name}} {{skill}}", or "Learned it · {{name}} {{skill}}" with "{{name}} learned {{skill}}!" / "{{name}} is on the new diet!"
  - Rings: "Day N" or "Learned it" under the name; the label "{{name}}'s {{skill}}, {{done}} of {{total}}" became "{{name}}'s {{skill}}, {{day}}"
- **Where:** share cards
  - Before: "{{skill}} · milestone {{n}}", "[Bird] [done line]!", "Milestone reached!", "Reached {{date}}". After: "{{skill}} · big moment", "A big moment for {{name}}!", "A big moment!", the date
- **Where:** challenges (journey challenges)
  - Before: "{{n}} milestones" in the summary, "{{done}} of {{total}} milestones" on the page. After: no step count; "Learned it" / "In progress" in the progress line; on the page "Finish the journey with “learned it” by the last day to complete the challenge." or "{{name}} learned it. You finished the challenge!"

### [#552](https://github.com/the-kya-project/perch-perfect-plan/pull/552) · 1.20a Journeys redesign: data and migration
Merged Nov 24, 2026. All of it is template text in the database (`journey_templates`), still `review_status = 'draft'`, written by `20261124190000_journeys_skills_data.sql` through `admin_update_journey_template`. Every "After" is the spec's "Skill content" word for word; nothing is shown to anyone but admins (journeys are off for everyone else). No app strings changed, so no Dutch.
- **Where:** each skill's description (`purpose`, shown on the skill page and the journey page from 1.20b)
  - Scale training. Before: "So your bird steps onto the scale calmly and stays still long enough for an accurate daily weight." After: "Your bird steps onto the scale calmly and stays still long enough for an accurate weight, so daily weigh-ins become easy."
  - Target training. Before: "So your bird learns to touch the tip of a stick for a reward, a simple tool that can guide them almost anywhere." After: "Your bird touches the tip of a stick and follows it, which gives you a gentle way to guide your bird almost anywhere."
  - Step up. Before: "So your bird steps onto your hand calmly and by choice, foot first, without biting." After: "Your bird steps onto your hand calmly and by choice, without biting."
  - Recall. Before: "So your bird comes to you when you say their name, which is the most important safety skill if they ever get out." After: "Your bird comes to you when you call its name, whether that means flying across the room or walking along a perch. It's the most important safety skill if your bird ever gets out."
  - Wing touch. Before: "So your bird is comfortable having wings touched and gently extended, for vet exams and health checks. The bird gives consent at every step." After: "Your bird is comfortable having its wings touched and gently opened, the way a vet does during an exam, and it stays relaxed the whole time."
  - Carrier comfort. Before: "So vet trips and travel start calmly, without chasing your bird into a crate." After: "Your bird walks into its carrier on its own and stays relaxed inside, so vet trips and travel start calmly."
  - Diet conversion. Before: "So your bird moves gradually from a seed-heavy diet to pellets, chop, and fresh foods without losing weight." After: "Your bird moves gradually from a seed-heavy diet to pellets, chop, and fresh foods while its weight stays steady."
  - Nail trims. Before: "So nail trims become a calm, two-minute routine instead of a towel wrestle." After: "Your bird stays calm while its nails are trimmed, without being wrapped in a towel."
  - Stationing. Before: "So your bird can stay on a perch while you move around, which matters most for birds that never want to leave your side." After: "Your bird goes to a chosen perch and stays there while you move around the room. It's especially helpful for birds that never want to leave your side."
  - Wave. Before: "So your bird lifts a foot and waves on cue. It builds on step up, since the wave starts as the beginning of a step up." After: "Your bird lifts one foot and waves it on cue."
  - High five. Before: "So your bird touches its raised foot to your palm. Wave is the natural first step." After: "Your bird touches its raised foot to your open palm."
  - Spin. Before: "So your bird turns a full circle on the perch. Pick one direction and stay with it until the spin is solid." After: "Your bird turns a full circle on its perch on cue."
  - Retrieve. Before: "So your bird picks up a small ball and drops it in your hand." After: "Your bird picks up a small ball and drops it into your hand."
  - Hang upside down. Before: "So your bird hangs upside down from your finger or a perch, a natural play behavior put on cue." After: "Your bird hangs upside down from your finger or a perch on cue, which turns a natural play behavior into a trick."
- **Where:** safety notes (`safety_notes`). Every skill keeps "Keep sessions short." / "Stop at the first sign of stress." / "Never withhold food to make a bird hungrier for training." first. Nail trims' ten lines are unchanged.
  - Wing touch. Before: (the three shared lines only). After: adds "Keep touches brief, because long body contact can trigger hormonal behavior." / "Never pull a wing that resists." / "If your bird has an injury, arthritis, or a wing that doesn't open fully, ask your avian vet what's comfortable first."
  - Spin. Before: (shared only). After: adds "Skip this one, or keep it very small, for birds with balance, grip, or leg problems."
  - Retrieve. Before: (shared only). After: adds "Use objects too big to swallow, with no small parts or paint that could chip."
  - Hang upside down. Before: (shared only). After: adds "Skip this one for birds with balance, grip, or leg problems, and practice over a soft surface."
  - Diet conversion. Before: (shared only). After: adds "Watch droppings and appetite as well as weight. If your bird stops eating, put the usual food back and call your vet." / "Some birds refuse new food so firmly that they stop eating. If your bird isn't eating, go back to the usual food today and call your vet." / "Weigh in grams at the same time every day. A few grams matter on a bird." / "Take uneaten fresh food out after a few hours so it doesn't spoil." / "How much to feed varies from bird to bird, even within a species. Your vet can tell you what's right for yours."
- **Where:** Diet conversion's "How to make it work" tips (`tips`, the only template with any)
  - Before: 11 tips (the five above, plus "Offer the new food first thing in the morning, with the usual food alongside.", "Eat it in front of them. …", "Change one thing at a time, …", "Try different forms: …", "Notice how your bird likes food already: …", "If your bird picks out the old food, …")
  - After: none (the five protective lines moved to the safety notes; the other six are gone)

### [#546](https://github.com/the-kya-project/perch-perfect-plan/pull/546) · 1.13a Badges: the Flock set
All new. Nobody but admins sees them while the Flock is closed. The badge names, "New: badges", "Here's what you've already earned", "See all badges", "Not now", "Badge earned", "Flock badges", "x of y earned" and "Trick star: finish any tricks journey." are the mockup's or the spec's words. The rest is agent wording.
- **Where:** `flock.badges.name.*` (everywhere a badge shows)
  - Before: new
  - After: "First steps", "Journey finisher", "Trick star", "Good neighbor", "Voice of the Flock", "Challenge champ"
- **Where:** `flock.badges.oneJourney` / `.journeysN` (Journey finisher's level, under the tile and after its name)
  - Before: new
  - After: "1 journey" / "{{n}} journeys" (shows as "Journey finisher · 3 journeys")
- **Where:** `flock.badges.launchLabel` / `.launchTitle` / `.launchLine` (the one-time celebration on Today)
  - Before: new
  - After: "New: badges" / "Here's what you've already earned" / "You've already done a lot in the Flock. These count." (the mockup's line, "You've been caring for Juno and the flock for a long time. These count.", is about care badges, which come with 1.13b; Brittany approved 1.13b to start, Nov 28, 2026)
- **Where:** `flock.badges.seeAll` / `.notNow` / `.gotIt` (celebration buttons)
  - Before: new
  - After: "See all badges" / "Not now" / "Got it"
- **Where:** `flock.badges.earnedLabel` (the "Badge earned" card on Today)
  - Before: new
  - After: "Badge earned"
- **Where:** `flock.badges.earned.*` (the line on the "Badge earned" card)
  - Before: new
  - After: "You finished your Flock profile and joined your chapter." / "You finished your first journey." / "You've finished {{n}} journeys." / "You finished a tricks journey." / "Something you shared to help other birds was approved." / "You voted in a Do good vote." / "You completed a challenge."
- **Where:** `flock.badges.title` / `.count` / `.flockSet` / `.loading` (Badges screen, and the Badges row in Flock settings)
  - Before: new
  - After: "Badges" / "{{earned}} of {{total}} earned" / "Flock badges" / "Loading your badges"
- **Where:** `flock.badges.how.*` (Badges screen, under the grid, for the badge tapped)
  - Before: new
  - After: "First steps: finish your Flock profile and join your chapter." / "Journey finisher: finish a journey. There are levels at 3 and 10 finished journeys." / "Trick star: finish any tricks journey." / "Good neighbor: have a Do good post approved, or a place you suggested added to your chapter." / "Voice of the Flock: vote in a Do good vote." / "Challenge champ: complete a Flock challenge."
- **Where:** `flock.badges.earnedOn` / `.earnedOnLevel` / `.nextLevel` (Badges screen, for an earned badge)
  - Before: new
  - After: "Earned {{date}}." / "{{level}} reached {{date}}." (shows as "3 journeys reached November 20, 2026.") / "Next level at {{n}} journeys."
- **Where:** `flock.badges.footer` (Badges screen, bottom)
  - Before: new
  - After: "Badges show on your Flock profile. A badge from "Just me" journeys stays here, for you. You can hide your badges on Edit profile."
- **Where:** `flock.badges.toggleLabel` / `.toggleHint` / `.see` / `.toggleError` (Edit profile, the new Badges switch)
  - Before: new
  - After: "Show my badges on my profile." / "Members see the Flock badges you've earned on your profile. You can change this any time." / "See your badges" / "That didn't save. Try again."
- **Where:** `flock.privacy.see.badges` (Privacy, "Members can see")
  - Before: new
  - After: "Your Flock badges, unless you hide them. Badges from "Just me" journeys stay with you."

### [#544](https://github.com/the-kya-project/perch-perfect-plan/pull/544) · 1.7 Instagram share cards for journeys
All new, on the share card screen (`/flock/journeys/<id>/card`) and the buttons that open it. Nobody but admins sees them while the Flock is closed. "Make a share card", "Post", "Story", "Show [bird]'s name", "Add my name", "Share", the web hint and "Kya & Co. · thekyaproject.com" are the mockup's words. The rest is agent wording. The mark is drawn on the card in English, not translated.
- **Where:** `flock.journeys.shareCard.make` (milestone celebration, finished journey page, Day one vs. now)
  - Before: new
  - After: "Make a share card"
- **Where:** `flock.journeys.shareCard.title` (screen title)
  - Before: new
  - After: "Share card"
- **Where:** `flock.journeys.shareCard.post` / `.story` (size chips)
  - Before: new
  - After: "Post" / "Story"
- **Where:** `flock.journeys.shareCard.showBird` / `.addMe` (switches)
  - Before: new
  - After: "Show {{name}} name" (shows as "Show Echo's name") / "Add my name"
- **Where:** `flock.journeys.shareCard.share` / `.webHint`
  - Before: new
  - After: "Share" / "On the web, this downloads the image so you can post it." (shown only where the browser can't share files)
- **Where:** `flock.journeys.shareCard.saved` (after a download)
  - Before: new
  - After: "The card is in your downloads, ready to post."
- **Where:** `flock.journeys.shareCard.failed`
  - Before: new
  - After: "We couldn't make the card. Try again in a moment."
- **Where:** `flock.journeys.shareCard.unavailable` (someone else's journey, a milestone not reached yet)
  - Before: new
  - After: "A share card can be made only for your own birds' journeys."
- **Where:** on the card, a milestone: `.milestoneEyebrow`, the title (the celebration's existing "{{name}} {{done}}!" / "{{name}} did it!"), `.lineNoName`, `.lineCustomNoName`, `.reachedOn`
  - Before: new
  - After: "{{skill}} · milestone {{n}}"; with the bird's name off, "{{done}}!" (e.g. "Stepped on with one foot!") or, for a custom journey, "Milestone reached!"; "Reached {{date}}"
- **Where:** on the card, a finished journey: `.finishedEyebrow`, `.finishedTitle`, `.finishedTitleNoName`, `.finishedOn`
  - Before: new
  - After: "{{skill}} · Finished!"; "{{name}} learned {{skill}}" / "Learned {{skill}}"; "Finished {{date}}"
- **Where:** on the card, day one vs. now: `.compareEyebrowFinished`, `.compareTitle`, `.compareTitleNoName`
  - Before: new
  - After: "{{skill}} · finished" (just the journey name while it's going); "{{name}}, day one and now" / "Day one and now"
- **Where:** on the card, the member's name when added: `.from`
  - Before: new
  - After: "From {{name}}"

### [#533](https://github.com/the-kya-project/perch-perfect-plan/pull/533) · 1.14a Card step and checkout design
Held for Brittany. Nobody sees these while `BILLING_ENABLED` is off.
- **Where:** every billing screen and Stripe's page, Dutch (written Nov 23, 2026 at Brittany's go-ahead; all new except `flock.you.membership`, which had no Dutch before)
  - `flock.billing.accessUntil`: "Toegang tot"
  - `flock.billing.addMyCard`: "Mijn kaart toevoegen · vandaag $0"
  - `flock.billing.allSet`: "Je bent <em>helemaal klaar</em>"
  - `flock.billing.backToFlock`: "Terug naar de Flock"
  - `flock.billing.billedMonthly`: "Maandelijks betaald"
  - `flock.billing.cardEnding`: "Eindigend op {{last4}}"
  - `flock.billing.cardLabel`: "Kaart"
  - `flock.billing.chargeMonthly`: "Je eerste betaling van {{price}}, daarna elke maand. Zeg je voor deze datum op, dan betaal je niets."
  - `flock.billing.chargeYearly`: "Je eerste betaling van {{price}}, daarna eens per jaar. Zeg je voor deze datum op, dan betaal je niets."
  - `flock.billing.checkoutNote`: "Je betaalt niets tot {{date}}. Je kunt tot die tijd altijd opzeggen via Lidmaatschap en betaling."
  - `flock.billing.chooseFounder`: "Je helpt bepalen waar het naartoe gaat, <strong>via de Do good-stemmingen</strong>, ook die alleen voor oprichters."
  - `flock.billing.chooseMember`: "Je helpt bepalen waar het naartoe gaat, <strong>via de Do good-stemmingen</strong> met de rest van de Flock."
  - `flock.billing.confirmingLine`: "Dit kan een minuutje duren. Je kunt hier blijven, we gaan verder zodra het klaar is."
  - `flock.billing.confirmingSlow`: "Dit duurt langer dan normaal. Je kaart is veilig bij Stripe, dus je hoeft hem niet opnieuw toe te voegen. Kijk over een paar minuten bij Lidmaatschap en betaling."
  - `flock.billing.confirmingTitle`: "Je kaart wordt bevestigd"
  - `flock.billing.ends`: "Je lidmaatschap wordt niet verlengd."
  - `flock.billing.error`: "Dat is niet gelukt. Probeer het zo opnieuw."
  - `flock.billing.firstCharge`: "Eerste betaling"
  - `flock.billing.flockMember`: "Lid van de Flock"
  - `flock.billing.founding`: "Oprichtersprijs: {{price}} per maand, vast zolang je lid blijft."
  - `flock.billing.founding50`: "Founding 50"
  - `flock.billing.foundingLabel`: "Oprichtersprijs"
  - `flock.billing.foundingLocked`: "Vast zolang je lid blijft."
  - `flock.billing.foundingOthers`: "Alle anderen betalen {{price}}."
  - `flock.billing.foundingRelease`: "Staat er op {{date}} geen kaart, dan komt je oprichtersplek vrij en kun je die niet opnieuw claimen."
  - `flock.billing.foundingSpot`: "Founding 50 · Plek #{{spot}}"
  - `flock.billing.freeUntil`: "Gratis tot"
  - `flock.billing.givesBack`: "Elk lidmaatschap geeft iets terug"
  - `flock.billing.givesBackLine`: "van wat je betaalt gaat naar partners in papegaaienopvang en natuurbehoud"
  - `flock.billing.givesBackNote`: "<strong>Je lidmaatschap geeft iets terug.</strong> 20% gaat naar partners in papegaaienopvang en natuurbehoud."
  - `flock.billing.heroAfterLine`: "Word lid van de Flock en help papegaaien in de opvang en in het wild."
  - `flock.billing.heroFounder`: "Dankzij jou <em>begon dit</em>. Houd je {{price}}."
  - `flock.billing.heroFounderLine`: "Voeg uiterlijk {{date}} een kaart toe om je oprichtersplek en prijs te houden. Tot die tijd betaal je niets."
  - `flock.billing.heroMember`: "Jouw lidmaatschap <em>doet goed</em> voor papegaaien"
  - `flock.billing.heroSeasonLine`: "Voeg nu een kaart toe om na de gratis periode in de Flock te blijven. Je betaalt niets tot {{date}}."
  - `flock.billing.howItWorks`: "Zo werkt het"
  - `flock.billing.includes`: "Dit zit in je lidmaatschap"
  - `flock.billing.joinFlock`: "Word lid van de Flock"
  - `flock.billing.keepSpot`: "Mijn oprichtersplek houden · vandaag $0"
  - `flock.billing.keeps`: "Dit houd je met je lidmaatschap"
  - `flock.billing.manage`: "Betaling beheren"
  - `flock.billing.manageLine`: "Wijzig je kaart of abonnement, of zeg op wanneer je wilt."
  - `flock.billing.monthlyLabel`: "Maandelijks"
  - `flock.billing.monthsFree_one`: "{{count}} maand gratis"
  - `flock.billing.monthsFree_other`: "{{count}} maanden gratis"
  - `flock.billing.nextCharge`: "Volgende betaling"
  - `flock.billing.notReady`: "Je kunt een kaart toevoegen zodra het einde van de gratis periode vaststaat."
  - `flock.billing.onFile`: "Kaart opgeslagen"
  - `flock.billing.pastDueLine`: "Dat kan gebeuren, vaak door een verlopen kaart. Werk je kaart uiterlijk {{date}} bij om je plek in de Flock te houden."
  - `flock.billing.pastDueNoDate`: "Dat kan gebeuren, vaak door een verlopen kaart. Werk je kaart bij om je plek in de Flock te houden."
  - `flock.billing.pastDueTitle`: "Je laatste betaling is niet gelukt"
  - `flock.billing.perMonth`: "/mnd"
  - `flock.billing.perkBadge`: "Je oprichtersbadge en je plek bij de Founding 50"
  - `flock.billing.perkChapter`: "Je afdeling, met vogeldierenartsen, opvangcentra en winkels die andere leden aanraden"
  - `flock.billing.perkFounderAll`: "Je afdeling, trajecten en de volledige bibliotheek"
  - `flock.billing.perkFounderVote`: "Een stem in Do good, ook bij stemmingen alleen voor oprichters"
  - `flock.billing.perkJourneys`: "Stapsgewijze trajecten voor training en verzorging"
  - `flock.billing.perkLibrary`: "De volledige bibliotheek"
  - `flock.billing.perkVote`: "Een stem in Do good, over waar de donaties van de Flock naartoe gaan"
  - `flock.billing.pickHow`: "Kies hoe je betaalt"
  - `flock.billing.planFounding`: "Oprichtend lid"
  - `flock.billing.planLabel`: "Abonnement"
  - `flock.billing.renews`: "Je lidmaatschap wordt automatisch verlengd."
  - `flock.billing.renewsMonthly`: "Wordt elke maand verlengd. Opzeggen kan altijd via Betaling beheren."
  - `flock.billing.renewsYearly`: "Wordt eens per jaar verlengd. Opzeggen kan altijd via Betaling beheren."
  - `flock.billing.saveCardNoteMonthly`: "De Flock, {{price}} per maand. Je betaalt niets tot {{date}}. Je kunt tot die tijd altijd opzeggen via Lidmaatschap en betaling."
  - `flock.billing.saveCardNoteYearly`: "De Flock, {{price}} per jaar. Je betaalt niets tot {{date}}. Je kunt tot die tijd altijd opzeggen via Lidmaatschap en betaling."
  - `flock.billing.seasonSet`: "Gratis periode · alles staat klaar voor daarna"
  - `flock.billing.secure`: "Veilig betalen met Stripe"
  - `flock.billing.secureCancel`: "Veilig betalen met Stripe · Altijd opzegbaar"
  - `flock.billing.seeMembership`: "Bekijk lidmaatschap en betaling"
  - `flock.billing.spotSafe`: "Je plek is <em>veilig</em>"
  - `flock.billing.staysFree`: "Alles in de Flock blijft gratis, net als nu."
  - `flock.billing.thanks`: "<strong>Dankjewel.</strong> 20% van je lidmaatschap gaat naar partners in papegaaienopvang en natuurbehoud."
  - `flock.billing.today`: "Vandaag"
  - `flock.billing.todayFounder`: "Voeg je kaart toe. Je oprichtersplek is veilig. Vandaag betaal je $0."
  - `flock.billing.todayLine`: "Voeg je kaart toe. Vandaag betaal je $0."
  - `flock.billing.until`: "Tot {{date}}"
  - `flock.billing.updateCard`: "Mijn kaart bijwerken"
  - `flock.billing.welcomeFounderLine`: "Je oprichtersprijs staat vast. Bedankt dat je de Flock mee hebt opgericht."
  - `flock.billing.welcomeLine`: "Je plek in de Flock is bewaard voor na de gratis periode. Tot die tijd verandert er niets."
  - `flock.billing.yearlyLabel`: "Jaarlijks"
  - `flock.billing.yearlyTotal`: "{{price}} eens per jaar"
  - `flock.you.membership`: "Lidmaatschap en betaling"
- **Where:** Checkout, last 49 hours of the free season, `flock.billing.saveCardNoteYearly`
  - Before: new
  - After: "The Flock, {{price}} a year. You won't be charged until {{date}}. Cancel anytime before then from Membership and billing."
- **Where:** Checkout, last 49 hours of the free season, `flock.billing.saveCardNoteMonthly`
  - Before: new
  - After: "The Flock, {{price}} a month. You won't be charged until {{date}}. Cancel anytime before then from Membership and billing."
- **Where:** billing screens, `flock.billing.accessUntil`
  - Before: new
  - After: "Access until"
- **Where:** billing screens, `flock.billing.addMyCard`
  - Before: new
  - After: "Add my card · $0 today"
- **Where:** billing screens, `flock.billing.allSet`
  - Before: new
  - After: "You're <em>all set</em>"
- **Where:** billing screens, `flock.billing.backToFlock`
  - Before: new
  - After: "Back to the Flock"
- **Where:** billing screens, `flock.billing.billedMonthly`
  - Before: new
  - After: "Billed monthly"
- **Where:** billing screens, `flock.billing.cardEnding`
  - Before: new
  - After: "Ending in {{last4}}"
- **Where:** billing screens, `flock.billing.cardLabel`
  - Before: new
  - After: "Card"
- **Where:** billing screens, `flock.billing.chargeMonthly`
  - Before: new
  - After: "Your first charge of {{price}}, then monthly. Cancel before this date and you won't be charged."
- **Where:** billing screens, `flock.billing.chargeYearly`
  - Before: new
  - After: "Your first charge of {{price}}, then once a year. Cancel before this date and you won't be charged."
- **Where:** billing screens, `flock.billing.checkoutNote`
  - Before: new
  - After: "You won't be charged until {{date}}. Cancel anytime before then from Membership and billing."
- **Where:** billing screens, `flock.billing.chooseFounder`
  - Before: new
  - After: "You help choose where it goes, <strong>through Do good votes</strong>, including the founders-only ones."
- **Where:** billing screens, `flock.billing.chooseMember`
  - Before: new
  - After: "You help choose where it goes, <strong>through Do good votes</strong> with the rest of the Flock."
- **Where:** billing screens, `flock.billing.confirmingLine`
  - Before: new
  - After: "This can take a minute. You can stay right here, and we'll move on as soon as it's done."
- **Where:** billing screens, `flock.billing.confirmingSlow`
  - Before: new
  - After: "This is taking longer than usual. Your card is safe with Stripe, so there's no need to add it again. Check Membership and billing in a few minutes."
- **Where:** billing screens, `flock.billing.confirmingTitle`
  - Before: new
  - After: "Confirming your card"
- **Where:** billing screens, `flock.billing.firstCharge`
  - Before: new
  - After: "First charge"
- **Where:** billing screens, `flock.billing.flockMember`
  - Before: new
  - After: "Flock member"
- **Where:** billing screens, `flock.billing.founding50`
  - Before: new
  - After: "Founding 50"
- **Where:** billing screens, `flock.billing.foundingLabel`
  - Before: new
  - After: "Founding price"
- **Where:** billing screens, `flock.billing.foundingLocked`
  - Before: new
  - After: "Locked in for as long as you stay a member."
- **Where:** billing screens, `flock.billing.foundingOthers`
  - Before: new
  - After: "Everyone else pays {{price}}."
- **Where:** billing screens, `flock.billing.foundingRelease`
  - Before: new
  - After: "Without a card on file by {{date}}, your founding spot is released and can't be claimed again."
- **Where:** billing screens, `flock.billing.foundingSpot`
  - Before: new
  - After: "Founding 50 · Spot #{{spot}}"
- **Where:** billing screens, `flock.billing.freeUntil`
  - Before: new
  - After: "Free until"
- **Where:** billing screens, `flock.billing.givesBack`
  - Before: new
  - After: "Every membership gives back"
- **Where:** billing screens, `flock.billing.givesBackLine`
  - Before: new
  - After: "of what you pay goes to parrot rescue and conservation partners"
- **Where:** billing screens, `flock.billing.givesBackNote`
  - Before: new
  - After: "<strong>Your membership gives back.</strong> 20% goes to parrot rescue and conservation partners."
- **Where:** billing screens, `flock.billing.heroAfterLine`
  - Before: new
  - After: "Join the Flock, and help parrots in rescues and in the wild."
- **Where:** billing screens, `flock.billing.heroFounder`
  - Before: new
  - After: "You helped <em>start this</em>. Keep your {{price}}."
- **Where:** billing screens, `flock.billing.heroFounderLine`
  - Before: new
  - After: "Add a card by {{date}} to hold your founding spot and price. You won't pay anything until then."
- **Where:** billing screens, `flock.billing.heroMember`
  - Before: new
  - After: "Your membership <em>does good</em> for parrots"
- **Where:** billing screens, `flock.billing.heroSeasonLine`
  - Before: new
  - After: "Add a card now to stay in the Flock after the free season. You won't pay anything until {{date}}."
- **Where:** billing screens, `flock.billing.howItWorks`
  - Before: new
  - After: "How it works"
- **Where:** billing screens, `flock.billing.includes`
  - Before: new
  - After: "What your membership includes"
- **Where:** billing screens, `flock.billing.joinFlock`
  - Before: new
  - After: "Join the Flock"
- **Where:** billing screens, `flock.billing.keepSpot`
  - Before: new
  - After: "Keep my founding spot · $0 today"
- **Where:** billing screens, `flock.billing.keeps`
  - Before: new
  - After: "What your membership keeps"
- **Where:** billing screens, `flock.billing.manageLine`
  - Before: new
  - After: "Change your card or plan, or cancel, any time."
- **Where:** billing screens, `flock.billing.monthlyLabel`
  - Before: new
  - After: "Monthly"
- **Where:** billing screens, `flock.billing.monthsFree_one`
  - Before: new
  - After: "{{count}} month free"
- **Where:** billing screens, `flock.billing.monthsFree_other`
  - Before: new
  - After: "{{count}} months free"
- **Where:** billing screens, `flock.billing.nextCharge`
  - Before: new
  - After: "Next charge"
- **Where:** billing screens, `flock.billing.pastDueLine`
  - Before: new
  - After: "It happens, often with an expired card. Update your card by {{date}} to keep your place in the Flock."
- **Where:** billing screens, `flock.billing.pastDueNoDate`
  - Before: new
  - After: "It happens, often with an expired card. Update your card to keep your place in the Flock."
- **Where:** billing screens, `flock.billing.pastDueTitle`
  - Before: new
  - After: "Your last payment didn't go through"
- **Where:** billing screens, `flock.billing.perMonth`
  - Before: new
  - After: "/mo"
- **Where:** billing screens, `flock.billing.perkBadge`
  - Before: new
  - After: "Your founder badge and your place among the Founding 50"
- **Where:** billing screens, `flock.billing.perkChapter`
  - Before: new
  - After: "Your chapter, with avian vets, rescues and shops other members recommend"
- **Where:** billing screens, `flock.billing.perkFounderAll`
  - Before: new
  - After: "Your chapter, journeys and the full Library"
- **Where:** billing screens, `flock.billing.perkFounderVote`
  - Before: new
  - After: "A vote in Do good, including founders-only votes"
- **Where:** billing screens, `flock.billing.perkJourneys`
  - Before: new
  - After: "Step-by-step journeys for training and care"
- **Where:** billing screens, `flock.billing.perkLibrary`
  - Before: new
  - After: "The full Library"
- **Where:** billing screens, `flock.billing.perkVote`
  - Before: new
  - After: "A vote in Do good, on where the Flock's giving goes"
- **Where:** billing screens, `flock.billing.pickHow`
  - Before: new
  - After: "Pick how you pay"
- **Where:** billing screens, `flock.billing.planFounding`
  - Before: new
  - After: "Founding member"
- **Where:** billing screens, `flock.billing.planLabel`
  - Before: new
  - After: "Plan"
- **Where:** billing screens, `flock.billing.renewsMonthly`
  - Before: new
  - After: "Renews every month. Cancel anytime in Manage billing."
- **Where:** billing screens, `flock.billing.renewsYearly`
  - Before: new
  - After: "Renews once a year. Cancel anytime in Manage billing."
- **Where:** billing screens, `flock.billing.seasonSet`
  - Before: new
  - After: "Free season · you're all set for after"
- **Where:** billing screens, `flock.billing.secure`
  - Before: new
  - After: "Secure checkout with Stripe"
- **Where:** billing screens, `flock.billing.secureCancel`
  - Before: new
  - After: "Secure checkout with Stripe · Cancel anytime"
- **Where:** billing screens, `flock.billing.seeMembership`
  - Before: new
  - After: "See membership and billing"
- **Where:** billing screens, `flock.billing.spotSafe`
  - Before: new
  - After: "Your spot is <em>safe</em>"
- **Where:** billing screens, `flock.billing.staysFree`
  - Before: new
  - After: "Everything in the Flock stays free, just like now."
- **Where:** billing screens, `flock.billing.thanks`
  - Before: new
  - After: "<strong>Thank you.</strong> 20% of your membership will go to parrot rescue and conservation partners."
- **Where:** billing screens, `flock.billing.today`
  - Before: new
  - After: "Today"
- **Where:** billing screens, `flock.billing.todayFounder`
  - Before: new
  - After: "Add your card. Your founding spot is safe. $0 due today."
- **Where:** billing screens, `flock.billing.todayLine`
  - Before: new
  - After: "Add your card. $0 due today."
- **Where:** billing screens, `flock.billing.until`
  - Before: new
  - After: "Until {{date}}"
- **Where:** billing screens, `flock.billing.updateCard`
  - Before: new
  - After: "Update my card"
- **Where:** billing screens, `flock.billing.welcomeFounderLine`
  - Before: new
  - After: "Your founding price is locked in. Thank you for helping start the Flock."
- **Where:** billing screens, `flock.billing.welcomeLine`
  - Before: new
  - After: "Your place in the Flock is saved for after the free season. Nothing changes until then."
- **Where:** billing screens, `flock.billing.yearlyLabel`
  - Before: new
  - After: "Yearly"
- **Where:** billing screens, `flock.billing.yearlyTotal`
  - Before: new
  - After: "{{price}} once a year"
- **Where:** billing screens, `flock.billing.addCard`
  - Before: "Add a card"
  - After: removed, replaced by the mockup's wording
- **Where:** billing screens, `flock.billing.chargedToday`
  - Before: "You'll be charged today."
  - After: removed, replaced by the mockup's wording
- **Where:** billing screens, `flock.billing.choose`
  - Before: "Choose a plan"
  - After: removed, replaced by the mockup's wording
- **Where:** billing screens, `flock.billing.confirming`
  - Before: "We're confirming your card. This can take a minute."
  - After: removed, replaced by the mockup's wording
- **Where:** billing screens, `flock.billing.firstChargeOn`
  - Before: "First charge on {{date}}."
  - After: removed, replaced by the mockup's wording
- **Where:** billing screens, `flock.billing.monthly`
  - Before: "Monthly: {{price}} a month"
  - After: removed, replaced by the mockup's wording
- **Where:** billing screens, `flock.billing.pastDue`
  - Before: "Your last payment didn't go through. Update your card to keep your membership."
  - After: removed, replaced by the mockup's wording
- **Where:** billing screens, `flock.billing.yearly`
  - Before: "Yearly: {{price}} a year"
  - After: removed, replaced by the mockup's wording
- **Where:** billing screens, `flock.billing.zeroToday`
  - Before: "$0 today. Your first charge is on {{date}}."
  - After: removed, replaced by the mockup's wording
### [#529](https://github.com/the-kya-project/perch-perfect-plan/pull/529) · 1.8 Do good voting (shared donation)
Every voting line as merged, all new to the live app. Nobody but admins sees them while the Flock is closed. The member wording follows Brittany's approved mockups. The founders-only lines and "See your vote" are agent wording the mockups don't cover.
- **Where:** `flock.votes.adminCounts_one`
  - Before: new
  - After: "Counts (admins only) · {{count}} vote"
- **Where:** `flock.votes.adminCounts_other`
  - Before: new
  - After: "Counts (admins only) · {{count}} votes"
- **Where:** `flock.votes.backToGood`
  - Before: new
  - After: "Back to Do good"
- **Where:** `flock.votes.closedError`
  - Before: new
  - After: "This vote has closed, so it can't take new votes."
- **Where:** `flock.votes.closedEyebrow_one`
  - Before: new
  - After: "Do good vote · closed {{day}} · {{count}} vote"
- **Where:** `flock.votes.closedEyebrow_other`
  - Before: new
  - After: "Do good vote · closed {{day}} · {{count}} votes"
- **Where:** `flock.votes.closedTag`
  - Before: new
  - After: "Vote closed"
- **Where:** `flock.votes.draftLine`
  - Before: new
  - After: "Draft · only admins can see it"
- **Where:** `flock.votes.error`
  - Before: new
  - After: "Your vote didn't save. Try again."
- **Where:** `flock.votes.finalNote`
  - Before: new
  - After: "Your vote is final once you tap the button."
- **Where:** `flock.votes.founders`
  - Before: new
  - After: "Founders"
- **Where:** `flock.votes.foundersChose`
  - Before: new
  - After: "Founders chose {{names}}."
- **Where:** `flock.votes.foundersChoseTag`
  - Before: new
  - After: "Founders chose"
- **Where:** `flock.votes.foundersClosedEyebrow_one`
  - Before: new
  - After: "Founders vote · closed {{day}} · {{count}} vote"
- **Where:** `flock.votes.foundersClosedEyebrow_other`
  - Before: new
  - After: "Founders vote · closed {{day}} · {{count}} votes"
- **Where:** `flock.votes.foundersOpenEyebrow`
  - Before: new
  - After: "Founders vote · closes {{day}}"
- **Where:** `flock.votes.howItWorks`
  - Before: new
  - After: "Every partner gets at least 10%. Your vote decides how the rest is shared. You can vote once."
- **Where:** `flock.votes.howItWorksFounders`
  - Before: new
  - After: "You can vote once. Results show when the vote closes."
- **Where:** `flock.votes.manage`
  - Before: new
  - After: "Manage this vote"
- **Where:** `flock.votes.manageAll`
  - Before: new
  - After: "Manage votes"
- **Where:** `flock.votes.missing`
  - Before: new
  - After: "It may have been removed, or it's only for founding members."
- **Where:** `flock.votes.missingTitle`
  - Before: new
  - After: "This vote isn't here"
- **Where:** `flock.votes.noResult`
  - Before: new
  - After: "No votes were cast."
- **Where:** `flock.votes.note`
  - Before: new
  - After: "A note from Brittany"
- **Where:** `flock.votes.noteFrom`
  - Before: new
  - After: "The Kya Project"
- **Where:** `flock.votes.ofVotes`
  - Before: new
  - After: "{{percent}}% of the votes"
- **Where:** `flock.votes.openEyebrow`
  - Before: new
  - After: "Do good vote · closes {{day}}"
- **Where:** `flock.votes.openTag`
  - Before: new
  - After: "Vote open · closes {{day}}"
- **Where:** `flock.votes.partners`
  - Before: new
  - After: "partners"
- **Where:** `flock.votes.pickOne`
  - Before: new
  - After: "Pick one to vote"
- **Where:** `flock.votes.resultsTitle`
  - Before: new
  - After: "How this quarter's donation is <em>handled</em>"
- **Where:** `flock.votes.resultsWhen`
  - Before: new
  - After: "Results show when the vote closes on {{day}}."
- **Where:** `flock.votes.ringLabel`
  - Before: new
  - After: "Donation shares: {{shares}}"
- **Where:** `flock.votes.seeResults`
  - Before: new
  - After: "See the results"
- **Where:** `flock.votes.seeYourVote`
  - Before: new
  - After: "See your vote"
- **Where:** `flock.votes.sharedEvenly`
  - Before: new
  - After: "No votes were cast, so the donation is shared evenly."
- **Where:** `flock.votes.sharedOutcome`
  - Before: new
  - After: "Every partner gets at least 10%. Your votes decided the rest."
- **Where:** `flock.votes.shareSplit`
  - Before: new
  - After: "{{guaranteed}}% guaranteed + {{fromVotes}}% from votes"
- **Where:** `flock.votes.tenPercentLine`
  - Before: new
  - After: "Every partner gets at least 10%, and the votes share out the rest."
- **Where:** `flock.votes.thanks`
  - Before: new
  - After: "Thanks for voting"
- **Where:** `flock.votes.thanksLine`
  - Before: new
  - After: "You've helped decide where this quarter's donation goes."
- **Where:** `flock.votes.thanksLineFounders`
  - Before: new
  - After: "You've helped decide what the Flock does first."
- **Where:** `flock.votes.title`
  - Before: new
  - After: "Vote"
- **Where:** `flock.votes.voted_one`
  - Before: new
  - After: "{{count}} member has voted"
- **Where:** `flock.votes.voted_other`
  - Before: new
  - After: "{{count}} members have voted"
- **Where:** `flock.votes.votedSoFar_one`
  - Before: new
  - After: "{{count}} member has voted so far."
- **Where:** `flock.votes.votedSoFar_other`
  - Before: new
  - After: "{{count}} members have voted so far."
- **Where:** `flock.votes.voteFor`
  - Before: new
  - After: "Vote for {{name}}"
- **Where:** `flock.votes.voteNow`
  - Before: new
  - After: "Vote now"
- **Where:** `flock.votes.yourVote`
  - Before: new
  - After: "Your vote"
- **Where:** `flock.votes.youVoted_one`
  - Before: new
  - After: "You voted · {{count}} member has voted"
- **Where:** `flock.votes.youVoted_other`
  - Before: new
  - After: "You voted · {{count}} members have voted"
- **Where:** `flock.votesAdmin.addChoice`
  - Before: new
  - After: "Add a choice"
- **Where:** `flock.votesAdmin.addLogo`
  - Before: new
  - After: "Add logo or photo"
- **Where:** `flock.votesAdmin.allMembers`
  - Before: new
  - After: "All members"
- **Where:** `flock.votesAdmin.audienceLabel`
  - Before: new
  - After: "Who votes"
- **Where:** `flock.votesAdmin.cantOpen`
  - Before: new
  - After: "Add {{what}} before opening."
- **Where:** `flock.votesAdmin.checkError`
  - Before: new
  - After: "Something in the form isn't allowed. Check the question, the choices and the date, then try again."
- **Where:** `flock.votesAdmin.choiceBlurb`
  - Before: new
  - After: "Choice {{n}} description"
- **Where:** `flock.votesAdmin.choiceBlurbPlaceholder`
  - Before: new
  - After: "A sentence or two"
- **Where:** `flock.votesAdmin.choiceCount_one`
  - Before: new
  - After: "{{count}} choice"
- **Where:** `flock.votesAdmin.choiceCount_other`
  - Before: new
  - After: "{{count}} choices"
- **Where:** `flock.votesAdmin.choiceName`
  - Before: new
  - After: "Choice {{n}} name"
- **Where:** `flock.votesAdmin.choiceNamePlaceholder`
  - Before: new
  - After: "Name"
- **Where:** `flock.votesAdmin.choicesHint`
  - Before: new
  - After: "Two to eight. Each has a name, a sentence or two, and the partner's logo or a photo. Every choice gets at least 10% of the donation, and the votes share out the rest."
- **Where:** `flock.votesAdmin.choicesLabel`
  - Before: new
  - After: "Choices"
- **Where:** `flock.votesAdmin.closeConfirm`
  - Before: new
  - After: "Close this vote now?"
- **Where:** `flock.votesAdmin.closeConfirmLine`
  - Before: new
  - After: "Voting stops now and everyone sees the results. This can't be undone."
- **Where:** `flock.votesAdmin.closed`
  - Before: new
  - After: "Closed"
- **Where:** `flock.votesAdmin.closedLine_one`
  - Before: new
  - After: "Closed {{day}} · {{count}} vote"
- **Where:** `flock.votesAdmin.closedLine_other`
  - Before: new
  - After: "Closed {{day}} · {{count}} votes"
- **Where:** `flock.votesAdmin.closedNow`
  - Before: new
  - After: "Closed. Members now see the results."
- **Where:** `flock.votesAdmin.closedOn`
  - Before: new
  - After: "Closed {{day}}"
- **Where:** `flock.votesAdmin.closeEarly`
  - Before: new
  - After: "Close early"
- **Where:** `flock.votesAdmin.closesHint`
  - Before: new
  - After: "Your local time. You can close it early or extend it once it's open."
- **Where:** `flock.votesAdmin.closesLabel`
  - Before: new
  - After: "Closes"
- **Where:** `flock.votesAdmin.closesOn`
  - Before: new
  - After: "Closes {{day}}"
- **Where:** `flock.votesAdmin.closeYes`
  - Before: new
  - After: "Close now"
- **Where:** `flock.votesAdmin.delete`
  - Before: new
  - After: "Delete draft"
- **Where:** `flock.votesAdmin.deleteConfirm`
  - Before: new
  - After: "Delete this draft?"
- **Where:** `flock.votesAdmin.deleteConfirmLine`
  - Before: new
  - After: "Delete it for good, with its photos? This can't be undone."
- **Where:** `flock.votesAdmin.descriptionLabel`
  - Before: new
  - After: "Short description (optional)"
- **Where:** `flock.votesAdmin.draft`
  - Before: new
  - After: "Draft"
- **Where:** `flock.votesAdmin.draftLine`
  - Before: new
  - After: "A draft. Only admins can see it."
- **Where:** `flock.votesAdmin.edit`
  - Before: new
  - After: "Edit vote"
- **Where:** `flock.votesAdmin.empty`
  - Before: new
  - After: "No votes yet. Tap New vote to write one. It stays a draft, visible only to admins, until you open it."
- **Where:** `flock.votesAdmin.extend`
  - Before: new
  - After: "Extend the vote"
- **Where:** `flock.votesAdmin.extended`
  - Before: new
  - After: "Extended. Members see the new close date."
- **Where:** `flock.votesAdmin.extendError`
  - Before: new
  - After: "Pick a later close date than the current one."
- **Where:** `flock.votesAdmin.extendLabel`
  - Before: new
  - After: "Extend to"
- **Where:** `flock.votesAdmin.foundersOnly`
  - Before: new
  - After: "Founders only"
- **Where:** `flock.votesAdmin.keepOpen`
  - Before: new
  - After: "Keep it open"
- **Where:** `flock.votesAdmin.line`
  - Before: new
  - After: "Admin · drafts stay hidden until you open them"
- **Where:** `flock.votesAdmin.loadError`
  - Before: new
  - After: "We couldn't load the votes. Try again."
- **Where:** `flock.votesAdmin.memberView`
  - Before: new
  - After: "See what members see"
- **Where:** `flock.votesAdmin.missing`
  - Before: new
  - After: "Vote not found"
- **Where:** `flock.votesAdmin.missingLine`
  - Before: new
  - After: "It may have been deleted."
- **Where:** `flock.votesAdmin.moveDown`
  - Before: new
  - After: "Move choice {{n}} down"
- **Where:** `flock.votesAdmin.moveUp`
  - Before: new
  - After: "Move choice {{n}} up"
- **Where:** `flock.votesAdmin.needQuestion`
  - Before: new
  - After: "Add the question first."
- **Where:** `flock.votesAdmin.new`
  - Before: new
  - After: "New vote"
- **Where:** `flock.votesAdmin.noteHint`
  - Before: new
  - After: "Shows with the results as \"A note from Brittany\" once the vote closes."
- **Where:** `flock.votesAdmin.noteLabel`
  - Before: new
  - After: "Announcement"
- **Where:** `flock.votesAdmin.noteSaved`
  - Before: new
  - After: "Announcement saved."
- **Where:** `flock.votesAdmin.open`
  - Before: new
  - After: "Open"
- **Where:** `flock.votesAdmin.openLine_one`
  - Before: new
  - After: "Open · closes {{day}} · {{count}} vote"
- **Where:** `flock.votesAdmin.openLine_other`
  - Before: new
  - After: "Open · closes {{day}} · {{count}} votes"
- **Where:** `flock.votesAdmin.openVote`
  - Before: new
  - After: "Open the vote"
- **Where:** `flock.votesAdmin.questionLabel`
  - Before: new
  - After: "Question"
- **Where:** `flock.votesAdmin.questionPlaceholder`
  - Before: new
  - After: "Where should this quarter's donation go?"
- **Where:** `flock.votesAdmin.removeChoice`
  - Before: new
  - After: "Remove choice {{n}}"
- **Where:** `flock.votesAdmin.removeLogo`
  - Before: new
  - After: "Remove"
- **Where:** `flock.votesAdmin.replaceLogo`
  - Before: new
  - After: "Replace logo"
- **Where:** `flock.votesAdmin.savedDraft`
  - Before: new
  - After: "Draft saved. Only admins can see it."
- **Where:** `flock.votesAdmin.saveNote`
  - Before: new
  - After: "Save announcement"
- **Where:** `flock.votesAdmin.sharesHint`
  - Before: new
  - After: "10% guaranteed to each partner, the rest by votes. Use these shares when you send the donation."
- **Where:** `flock.votesAdmin.sharesTitle`
  - Before: new
  - After: "How the donation is shared"
- **Where:** `flock.votesAdmin.title`
  - Before: new
  - After: "Votes"
- **Where:** `flock.votesAdmin.toOpen`
  - Before: new
  - After: "To open it, add {{what}}."
- **Where:** `flock.votesAdmin.voteCount_one`
  - Before: new
  - After: "{{count}} vote"
- **Where:** `flock.votesAdmin.voteCount_other`
  - Before: new
  - After: "{{count}} votes"

### [#525](https://github.com/the-kya-project/perch-perfect-plan/pull/525) · 1.14 Billing foundation (switched off)
Approved and merged by Brittany (Nov 23, 2026). All 16 lines are new, as merged; nobody sees them while `BILLING_ENABLED` is off. Brittany changed the founding line before merge. `{{price}}` shows the Stripe price ($15).
- **Where:** Membership's card step, `flock.billing.addCard`
  - Before: new
  - After: "Add a card"
- **Where:** Membership's card step, `flock.billing.chargedToday`
  - Before: new
  - After: "You'll be charged today."
- **Where:** Membership's card step, `flock.billing.choose`
  - Before: new
  - After: "Choose a plan"
- **Where:** Membership's card step, `flock.billing.confirming`
  - Before: new
  - After: "We're confirming your card. This can take a minute."
- **Where:** Membership's card step, `flock.billing.ends`
  - Before: new
  - After: "Your membership won't renew."
- **Where:** Membership's card step, `flock.billing.error`
  - Before: new
  - After: "That didn't work. Try again in a moment."
- **Where:** Membership's card step, `flock.billing.firstChargeOn`
  - Before: new
  - After: "First charge on {{date}}."
- **Where:** Membership's card step, `flock.billing.founding`
  - Before: new
  - After: "Founding price: {{price}} a month, locked in for as long as you stay a member."
- **Where:** Membership's card step, `flock.billing.manage`
  - Before: new
  - After: "Manage billing"
- **Where:** Membership's card step, `flock.billing.monthly`
  - Before: new
  - After: "Monthly: {{price}} a month"
- **Where:** Membership's card step, `flock.billing.notReady`
  - Before: new
  - After: "Adding a card opens once the free season's end is set."
- **Where:** Membership's card step, `flock.billing.onFile`
  - Before: new
  - After: "Card on file"
- **Where:** Membership's card step, `flock.billing.pastDue`
  - Before: new
  - After: "Your last payment didn't go through. Update your card to keep your membership."
- **Where:** Membership's card step, `flock.billing.renews`
  - Before: new
  - After: "Your membership renews automatically."
- **Where:** Membership's card step, `flock.billing.yearly`
  - Before: new
  - After: "Yearly: {{price}} a year"
- **Where:** Membership's card step, `flock.billing.zeroToday`
  - Before: new
  - After: "$0 today. Your first charge is on {{date}}."

### [#523](https://github.com/the-kya-project/perch-perfect-plan/pull/523) · D2.1 Seasonal and holiday Today cards on Home

Approved and merged by Brittany (Nov 23, 2026), and on for everyone since that day. English is her approved wording.

**New labels (English / Dutch):** Seasonal tip / Seizoenstip · Holiday helper / Feestdagenhulp · Got it / Begrepen · Through {{date}} / T/m {{date}} · Couldn't hide this card. Try again. / Deze kaart verbergen is niet gelukt. Probeer het opnieuw. (the last one is the error if saving "Got it" fails, added by this change).

- `seasonal.winterDrafts.body`
  - Before: Check the cage isn't near a drafty window, an outside door or a heating vent. A cover at night helps hold in warmth.
  - After: Check the cage isn't near a drafty window, an outside door, or a heating vent. A cover at night helps hold in warmth.
  - Dutch before: Zet de kooi niet bij een tochtig raam, een buitendeur of een verwarmingsrooster. Een kooideken 's nachts houdt de warmte vast.
  - Dutch after: Controleer of de kooi niet bij een tochtig raam, een buitendeur of een verwarmingsrooster staat. Een kooideken 's nachts houdt de warmte vast.
- `seasonal.springCleaning.body`
  - Before: Strong cleaners, sprays and fresh paint give off fumes. Move your bird to another room with fresh air while you clean, and choose bird-safe products.
  - After: Strong cleaners, sprays, and fresh paint give off fumes. Move your bird to another room with fresh air while you clean, and choose bird-safe products.
  - Dutch: unchanged (same meaning; Dutch doesn't use the Oxford comma)
- `seasonal.summerTravel.body`
  - Before: Going away? Share the care plan with your sitter before you leave, and put your avian vet's number where they'll see it.
  - After: Going away? Share the care plan with your pet sitter before you leave, and put your avian vet's number where they'll see it.
  - Dutch: unchanged (same meaning; Dutch doesn't use the Oxford comma)
- `seasonal.thanksgiving.body`
  - Before: Keep your bird well away from the kitchen: overheated non-stick pans and the oven's self-clean setting give off fumes that are dangerous to birds.
  - After: Keep your bird well away from the kitchen. Overheated non-stick pans and the oven's self-clean setting give off fumes that are dangerous to birds.
  - Dutch before: Houd je vogel ver uit de keuken: oververhitte pannen met antiaanbaklaag en de zelfreinigingsstand van de oven geven dampen af die gevaarlijk zijn voor vogels.
  - Dutch after: Houd je vogel ver uit de keuken. Oververhitte pannen met antiaanbaklaag en de zelfreinigingsstand van de oven geven dampen af die gevaarlijk zijn voor vogels.
- `seasonal.sinterklaas.body`
  - Before: Keep chocolate letters, pepernoten and other sweets out of your bird's reach, and pick up wrapping paper and ribbon.
  - After: Keep chocolate letters, pepernoten, and other sweets out of your bird's reach, and pick up wrapping paper and ribbon.
  - Dutch: unchanged (same meaning; Dutch doesn't use the Oxford comma)
- `seasonal.holidayDecorations.body`
  - Before: Tinsel, glass ornaments and string lights are tempting to chew. Keep them out of reach, and stay close whenever your bird is near the tree.
  - After: Tinsel, glass ornaments, and string lights are tempting to chew. Keep them out of reach, and stay close whenever your bird is near the tree.
  - Dutch: unchanged (same meaning; Dutch doesn't use the Oxford comma)
- `seasonal.holidayCandles.body`
  - Before: Keep lit candles, scented sprays and plug-in air fresheners out of the room your bird is in, and never leave a flame unattended.
  - After: Keep lit candles, scented sprays, and plug-in air fresheners out of the room your bird is in, and never leave a flame unattended.
  - Dutch: unchanged (same meaning; Dutch doesn't use the Oxford comma)
- `seasonal.holidayTravel.body`
  - Before: If you're traveling, share the care plan with your sitter before you go. If your bird is coming along, pack familiar food and toys.
  - After: If you're traveling, share the care plan with your pet sitter before you go. If your bird is coming along, pack familiar food and toys.
  - Dutch: unchanged (same meaning; Dutch doesn't use the Oxford comma)
- `seasonal.holidayMeals.body`
  - Before: Keep chocolate, avocado, alcohol and salty or fatty foods away from your bird, and ask guests not to share from their plates.
  - After: Keep chocolate, avocado, alcohol, and salty or fatty foods away from your bird, and ask guests not to share from their plates.
  - Dutch: unchanged (same meaning; Dutch doesn't use the Oxford comma)

### [#528](https://github.com/the-kya-project/perch-perfect-plan/pull/528) · 1.6 Curated chapter collections
All new, behind the Flock gate (admins only today). Where the mockup has wording, it's used as is.
- **Where:** Chapter → Resources (replaces the empty state)
  - Before: "No resources yet" / "Avian vets, rescues, and shops your chapter recommends will be collected here."
  - After: "Places members in your chapter recommend. These are community picks, not endorsements." Group headings "Avian vets", "Rescues", "Shops and services". Card links "Call", "Website". An empty group: "Know a good one nearby? Suggest it, and your chapter lead will add it." The button "Suggest a place". After sending: "Thanks! Your suggestion will show once your chapter lead has looked it over."
- **Where:** Chapter → Resources, for the chapter's lead and admins
  - Before: new
  - After: "{count} suggestions waiting" (one: "1 suggestion waiting"), "Manage listings"
- **Where:** Suggest a place sheet
  - Before: new
  - After: "Suggest a place"; kinds "Avian vet", "Rescue", "Shop or service"; fields "Name", "City or area", "Why do you recommend it?"; "Your chapter lead will look it over before it shows."; "Send suggestion". Errors: "You have a few suggestions waiting already. Try again once they've been looked at." / "We couldn't send that. Try again."
- **Where:** Managing listings (`/flock/places`)
  - Before: new
  - After: title "Resources", line "{chapter} · you lead this chapter" (a lead) or the chapter's name (an admin); "Chapter" (admins' chapter picker); the waiting card "{count} suggestions waiting" / "Review them before they show to members." / "Review"; "Updated {day}"; "None listed yet."; "Edit"; "Add a listing". Not a manager: "For chapter leads" / "Chapter leads and admins look after a chapter's listings. You can suggest a place from your chapter's Resources tab."
- **Where:** Add or edit a listing sheet
  - Before: new
  - After: "Add a listing" / "Edit listing"; fields "Name", "City or area", "Phone (optional)", "Website (optional)", "Why members recommend it"; "Use a web address, like example.com."; "Add listing" / "Save changes"; "Remove listing"; the confirm "Remove this listing?" / "{name} comes off your chapter's Resources for everyone."; error "We couldn't save that. Check the details and try again."
- **Where:** Review queue (`/admin/review`)
  - Before: new
  - After: chip "Places {count}"; item label "Place suggestion · {kind} · {chapter} chapter"; link "See the chapter's listings"
- **Where:** Screen reader labels
  - Before: new
  - After: "Call {name}, {phone}", "{name}'s website", "Kind of place", "Move {name} up", "Move {name} down"

### [#516](https://github.com/the-kya-project/perch-perfect-plan/pull/516) · D3 Seasonal calendar file
Approved and merged by Brittany (Nov 22, 2026). All 22 cards are new, as merged; nobody sees them until D2.1 shows the card on Home (it has, for everyone, since Nov 23, 2026). Source files: `src/locales/seasonal.en.jsonc` and `seasonal.nl.jsonc`.
- **Where:** Home's Today card, `winterDryAir`
  - Before: new
  - After: "Dry winter air" / "Heating dries out the air indoors. A regular shower or misting, and a humidifier in the room, help keep your bird comfortable."
  - Dutch: "Droge winterlucht" / "Door de verwarming wordt de lucht binnen droog. Een vaste douche- of sproeibeurt en een luchtbevochtiger in de kamer helpen je vogel zich prettig te voelen."
- **Where:** Home's Today card, `winterDrafts`
  - Before: new
  - After: "Keep out the cold" / "Check the cage isn't near a drafty window, an outside door or a heating vent. A cover at night helps hold in warmth."
  - Dutch: "Houd de kou buiten" / "Zet de kooi niet bij een tochtig raam, een buitendeur of een verwarmingsrooster. Een kooideken 's nachts houdt de warmte vast."
- **Where:** Home's Today card, `springCleaning`
  - Before: new
  - After: "Bird-safe spring cleaning" / "Strong cleaners, sprays and fresh paint give off fumes. Move your bird to another room with fresh air while you clean, and choose bird-safe products."
  - Dutch: "Vogelveilige voorjaarsschoonmaak" / "Sterke schoonmaakmiddelen, sprays en verse verf geven dampen af. Zet je vogel in een andere kamer met frisse lucht terwijl je schoonmaakt, en kies vogelveilige middelen."
- **Where:** Home's Today card, `springWindows`
  - Before: new
  - After: "Windows and doors" / "Warmer days mean open windows and doors. Put a screen in every open window, and know where your bird is before anyone opens a door."
  - Dutch: "Ramen en deuren" / "Warmere dagen betekenen open ramen en deuren. Zorg voor een hor in elk open raam, en weet waar je vogel is voordat iemand een deur opent."
- **Where:** Home's Today card, `summerHeat`
  - Before: new
  - After: "Summer heat" / "Keep the cage out of direct sun and away from hot windows. Change the water more often, and offer a cool shower on hot days."
  - Dutch: "Zomerhitte" / "Zet de kooi uit de volle zon en weg van warme ramen. Ververs het water vaker, en bied op warme dagen een koele douche aan."
- **Where:** Home's Today card, `autumnRoutine`
  - Before: new
  - After: "Shorter days" / "As the evenings draw in, keep bedtime and wake-up at the same time each day so your bird gets a steady night's sleep."
  - Dutch: "Kortere dagen" / "Nu het eerder donker wordt: houd bedtijd en opstaan elke dag op hetzelfde tijdstip, zodat je vogel een vaste nachtrust krijgt."
- **Where:** Home's Today card, `autumnHeating`
  - Before: new
  - After: "Heating season" / "The first run of the heating can give off dust and smells. Air the room before your bird is in it, and keep space heaters well away from the cage."
  - Dutch: "Het stookseizoen" / "Als de verwarming voor het eerst weer aangaat, kunnen er stof en geurtjes vrijkomen. Lucht de kamer voordat je vogel er is, en houd elektrische kacheltjes ver van de kooi."
- **Where:** Home's Today card, `valentines`
  - Before: new
  - After: "Flowers and chocolates" / "Keep bouquets and chocolates out of your bird's reach. Many cut flowers, and all chocolate, aren't safe for birds."
  - Dutch: "Bloemen en chocolade" / "Houd boeketten en chocolade buiten bereik van je vogel. Veel snijbloemen, en alle chocolade, zijn niet veilig voor vogels."
- **Where:** Home's Today card, `clocksForward`
  - Before: new
  - After: "The clocks go forward this weekend" / "Shift mealtimes and bedtime by a few minutes a day, so your bird's routine moves gently with the clocks."
  - Dutch: "De klok gaat dit weekend een uur vooruit" / "Verschuif eet- en bedtijd elke dag een paar minuten, zodat de routine van je vogel rustig meeschuift met de klok."
- **Where:** Home's Today card, `easter`
  - Before: new
  - After: "Easter treats" / "Keep chocolate eggs out of reach, and pick up foil wrappers and plastic basket grass, which birds love to chew."
  - Dutch: "Paaslekkers" / "Houd chocolade-eitjes buiten bereik, en ruim zilverpapiertjes en plastic paasgras op: daar kauwen vogels graag op."
- **Where:** Home's Today card, `kingsDay`
  - Before: new
  - After: "King's Day" / "Street parties and music can go on all day. Keep the windows near your bird closed, and give your bird a quiet spot to retreat to."
  - Dutch: "Koningsdag" / "Straatfeesten en muziek kunnen de hele dag doorgaan. Houd de ramen bij je vogel dicht, en geef je vogel een rustig plekje om zich terug te trekken."
- **Where:** Home's Today card, `summerTravel`
  - Before: new
  - After: "Summer trips" / "Going away? Share the care plan with your sitter before you leave, and put your avian vet's number where they'll see it."
  - Dutch: "Zomervakantie" / "Ga je weg? Deel het verzorgingsplan met je oppas voordat je vertrekt, en leg het nummer van je vogeldierenarts op een plek waar de oppas het ziet."
- **Where:** Home's Today card, `julyFourth`
  - Before: new
  - After: "Fourth of July fireworks" / "Fireworks can go on for days around the Fourth. Close the curtains, keep the windows shut, and leave some music on to soften the bangs."
  - Dutch: "Vuurwerk op 4 juli" / "Rond 4 juli kan er dagenlang vuurwerk zijn. Doe de gordijnen dicht, houd de ramen gesloten, en laat wat muziek aan om de knallen te dempen."
- **Where:** Home's Today card, `clocksBack`
  - Before: new
  - After: "The clocks go back this weekend" / "Shift mealtimes and bedtime by a few minutes a day, so your bird's routine moves gently with the clocks."
  - Dutch: "De klok gaat dit weekend een uur terug" / "Verschuif eet- en bedtijd elke dag een paar minuten, zodat de routine van je vogel rustig meeschuift met de klok."
- **Where:** Home's Today card, `halloween`
  - Before: new
  - After: "Halloween" / "With the doorbell ringing, keep your bird away from the front door. Use battery lights in pumpkins instead of candles."
  - Dutch: "Halloween" / "Gaat de deurbel steeds? Houd je vogel dan uit de buurt van de voordeur. Gebruik batterijlichtjes in pompoenen in plaats van kaarsjes."
- **Where:** Home's Today card, `thanksgiving`
  - Before: new
  - After: "Cooking for a crowd" / "Keep your bird well away from the kitchen: overheated non-stick pans and the oven's self-clean setting give off fumes that are dangerous to birds."
  - Dutch: "Koken voor veel gasten" / "Houd je vogel ver uit de keuken: oververhitte pannen met antiaanbaklaag en de zelfreinigingsstand van de oven geven dampen af die gevaarlijk zijn voor vogels."
- **Where:** Home's Today card, `sinterklaas`
  - Before: new
  - After: "Sinterklaas treats" / "Keep chocolate letters, pepernoten and other sweets out of your bird's reach, and pick up wrapping paper and ribbon."
  - Dutch: "Sinterklaaslekkers" / "Houd chocoladeletters, pepernoten en ander snoepgoed buiten bereik van je vogel, en ruim cadeaupapier en lint op."
- **Where:** Home's Today card, `holidayDecorations`
  - Before: new
  - After: "Decorating safely" / "Tinsel, glass ornaments and string lights are tempting to chew. Keep them out of reach, and stay close whenever your bird is near the tree."
  - Dutch: "Veilig versieren" / "Engelenhaar, glazen kerstballen en lichtsnoeren zijn verleidelijk om op te kauwen. Hang ze buiten bereik, en blijf erbij als je vogel bij de boom is."
- **Where:** Home's Today card, `holidayCandles`
  - Before: new
  - After: "Candles and scents" / "Keep lit candles, scented sprays and plug-in air fresheners out of the room your bird is in, and never leave a flame unattended."
  - Dutch: "Kaarsen en geurtjes" / "Houd brandende kaarsen, geursprays en geurstekkers uit de kamer waar je vogel is, en laat een vlam nooit onbeheerd."
- **Where:** Home's Today card, `holidayTravel`
  - Before: new
  - After: "Holiday travel" / "If you're traveling, share the care plan with your sitter before you go. If your bird is coming along, pack familiar food and toys."
  - Dutch: "Op reis tijdens de feestdagen" / "Ga je op reis? Deel het verzorgingsplan met je oppas voordat je vertrekt. Gaat je vogel mee, neem dan het vertrouwde voer en speelgoed mee."
- **Where:** Home's Today card, `holidayMeals`
  - Before: new
  - After: "Holiday meals" / "Keep chocolate, avocado, alcohol and salty or fatty foods away from your bird, and ask guests not to share from their plates."
  - Dutch: "Feestmaaltijden" / "Houd chocolade, avocado, alcohol en zout of vet eten weg van je vogel, en vraag gasten niets van hun bord te delen."
- **Where:** Home's Today card, `newYearFireworks`
  - Before: new
  - After: "New Year's fireworks" / "Fireworks can startle birds. Close the curtains, leave a soft light and some music on, and keep your bird in the quietest room."
  - Dutch: "Vuurwerk rond oud en nieuw" / "Vuurwerk kan vogels laten schrikken. Doe de gordijnen dicht, laat een zacht lampje en wat muziek aan, en zet je vogel in de rustigste kamer."

### [#508](https://github.com/the-kya-project/perch-perfect-plan/pull/508) · 0.5 Admin review for pending posts
No new strings: every line reuses existing wording, in new places (admins only).
- **Where:** Flock settings (You), a new row for reviewers
  - Before: new
  - After: "Review queue" / "Admin · {count} waiting"
- **Where:** Review queue, an item's label
  - Before: "Report · comment"
  - After: "Report · comment · Learn together" (the post's space, "{name} chapter", or "Journeys"; events add their chapter)
- **Where:** Review queue, a report's detail line
  - Before: "Reported by 2 members"
  - After: "Reported by 2 members · 1h"

---

## Decisions agents made

### [#652](https://github.com/the-kya-project/perch-perfect-plan/pull/652) · 2.12 Sign in with Apple handles two requests at once · **held**
- **Decision:** each request is keyed by its own Apple sheet (controller), and the controller is held in the same entry, which replaces the patch's separate "keep the controller alive" property. A reply for a sheet the provider no longer tracks is ignored rather than sent to some other sign-in.
- **Decision:** the second sign-in isn't refused up front. iOS decides what happens to two sheets (usually it cancels one), and each attempt now gets its own outcome; the app's button already ignores a second tap while one runs (`inFlight` in `src/lib/nativeOAuth.ts`).
- **Decision:** the fix is a second, numbered patch (`+002+apple-one-handler-per-request.patch`) after the existing one, renamed `+001+apple-provider-hang.patch` with its content unchanged, rather than a rewrite of the single patch. Rewriting it made the Vercel preview fail twice within a minute; CI's fresh install and a local build both passed. patch-package's own code explains it: Vercel's build cache keeps `node_modules` with the old patch already applied, and a rewritten patch can be neither applied nor recognised on top of it. With a sequence, 001 is recognised as applied and 002 is added; on a fresh install both apply in order (both cases checked here to give the identical file). The same would have broken the production deploy on merge. I couldn't read Vercel's logs to confirm, so the next preview build is the proof. CLAUDE.md now says: never edit a patch in place at the same plugin version, add the next number.
- **Decision:** the "unit test" reads the patched Swift source and checks its structure, because Swift can't run in the Linux checks. It's added to the existing `test:native-oauth-flow` script rather than a new one, since that already runs in CI and the hourly runs can't change workflow files.

### [#648](https://github.com/the-kya-project/perch-perfect-plan/pull/648) · CD9 The "Get the app" card on desktop · **merged Dec 7, 2026, on Brittany's "merge on e2e" without screenshots**
- **Decision:** the card shows on the whole Feed and on a space's page, wherever the Feed's layout is: in the right-hand column at 1280px and wider (which spaces have too), and at the very bottom of the Feed, after the posts and "Load more", from 1024 to 1279px.
- **Decision:** the QR code is also a link to the same address, opening in a new tab so the Feed stays put. Its name for screen readers is the card's title, so no new wording was needed. The address is the current site's (`app.thekyaproject.com` in production, the preview's own in a preview), as `/get-app`'s own QR does.
- **Decision:** colors from the app's tokens, not the mockup's hex values: the body line is the app's pale green (#d6e8dc, the mockup has #c7d8cf); the card, the white QR square and the lime "Not now" match the mockup. The compact card (1024–1279px) is the same card with a 64px code instead of 76px and less padding.
- **Decision:** "Not now" is remembered per device in local storage (`kya_get_app_card`: how many times, and when). Anything unreadable there counts as never dismissed; a store that refuses to save hides the card for that visit only.
- **Decision:** the Dutch title says "Download de Kya & Co.-app voor de dagelijkse zorg", following Account's existing "Download de Kya & Co.-app".

### [#645](https://github.com/the-kya-project/perch-perfect-plan/pull/645) · CD8 The widened frame for every other Community screen · **merged Dec 6, 2026, on Brittany's "merge on e2e" without screenshots (no new wording)**
- **How wide:** 672px, the Feed column's width with its padding (CD4's 640px column), for every inner screen, at 1024 and at 1440. Not the Feed's 1064px at 1280px+: these are single-column screens (forms, a post, settings), and a wider line would be hard to read. The screens built on the shared header (`FlockHeader`: Chapter, Events) were already 672px on desktop and weren't changed.
- **A post with its comments, a comment thread and who reacted** were full screens with no navigation; in a desktop window they now keep the column or sidebar beside them, since the item asks for "the sidebar or column" on post detail and comments. Writing or editing a post, Post an update and starting a journey stay as they are here; CD5 (#642) makes them dialogs.
- **Screens with no navigation on purpose keep none:** the join step, the rescue code form, the guidelines walk-through, welcome, setup, "learned it!", the story viewer and the share card. The forms and the walk-through get the 672px column (the walk-through's forest header and white sheet still run edge to edge, with their content in the middle); welcome and the share card were already narrow; the story viewer is a full-screen player.
- **Hover:** one light tint (`brightness(0.96)`) on every link and button inside the Community's screens in a desktop window, rather than a design per card; CD4, CD6 and CD7's tiles keep their own shadows on top. Focus ring: forest (`#2d6a4f`, the setup screens' color) on the mist and white, lime (`#cdeab0`, the sidebar's) on the forest headers.
- **Merge with `main` (Dec 6, your session):** kept both sides of `FlockShell.tsx` and `FlockSubPage.tsx` as this PR said (dialog or reading paths keep the column; `dialog ? "desk:max-w-none" : FLOCK_DESK_PAGE`). CD8's desktop test said writing a post drops the column; since CD5 it's a dialog with the column behind, so that one assertion now checks the dialog and the column. The full Community suite passes.
- **No new wording.**

### [#644](https://github.com/the-kya-project/perch-perfect-plan/pull/644) · CD7 The Library filter panel and grid on desktop · **merged Dec 6, 2026, on Brittany's "merge on e2e" without screenshots (no new wording)**
- **Decision:** built CD7 while CD4 (#641), CD5 (#642) and CD6 (#643) wait for screenshots, one item per PR as the CD5 and CD6 runs did. CD7 depends only on CD3, which is merged.
- **Decision:** the Library needs the same taller band as CD4 and CD6, so this PR carries #643's `FlockShell.tsx` (CD4's `FlockHeader wide` plus CD6's `FlockWideBody`) byte for byte, and changes nothing else in it. Trial merges with #641, #642 and #643 are clean.
- **Decision:** the header search is passed as the band's `line` and pulled up level with the title, the way CD6 placed "Start a journey", so `FlockHeader` needed no new prop.
- **Decision:** the panel applies each tick at once (no "Show N resources" button), since the results sit right beside it. The phone's sheet still applies only on Show.
- **Decision:** two across at 1024–1279px and three at 1280px and wider, as CD6 did: below 1280px the content is 640px wide, and with the 220px panel three cards would be about 125px each.
- **Decision:** no new wording. The panel reuses the sheet's lines: "Filters", "Clear all" (the mockup says "Clear"), "Type", "Subject", "Sort" (the mockup says "Sort by") and the sort names "Newest first" / "Oldest first" / "A to Z"; the header search keeps "Search the library" (the mockup's placeholder is "Search guides, recordings, and episodes"). The mockup's "Showing" before the tags is left out; the tags keep their "Filters on" label for screen readers. On desktop the tag row drops its own "Clear all", since the panel has one.
- **Decision:** "Manage library" (admins) sits at the right of the tag row, above the grid.
- **Decision (Dec 6, your session):** after `main` (with CD5) was merged in, the desktop 1024px Community test failed about one run in three: it opened Pick a skill straight after Cancel, before the Library was back, and Escape then went back past it. The test now waits for the Library's filter panel first (30 of 30 runs and the full Community suite pass). The app was unchanged.
- **Left out:** the mockup's white type badge on the cover and its read-time or length line. The tile already says "Guide · Foraging" above the title, and there's no read-time or length data.

### [#643](https://github.com/the-kya-project/perch-perfect-plan/pull/643) · CD6 The Journeys grid page on desktop
- **Decision:** built CD6 while CD4 (#641) and CD5 (#642) wait for screenshots, reading "in order, one at a time" as one item per PR, as the CD5 run did. CD6 depends only on CD3, which is merged.
- **Decision:** CD6 needs the same taller band as the Feed, which CD4 adds (`FlockHeader wide`). Rather than a second version of it, this PR carries CD4's change to `FlockShell.tsx` and `JourneyParts.tsx` byte for byte, so #641 and #643 merge cleanly in either order (checked with a trial merge both ways, and with #642). The Journeys body is a new `FlockWideBody` placed away from the lines CD4 and CD5 touch. For the same reason CLAUDE.md's "Community shell" paragraph doesn't mention CD6 yet: #641 rewrites that one long line, so any edit here would conflict. The next run after #641 merges (or your session) can add a sentence.
- **Decision:** widths follow the Feed's frame: 1000px of content at 1280px and wider (the mockup's), 640px from 1024 to 1279px, where the grid is two across instead of three.
- **Decision:** "Start a journey" sits at the right of the band level with the description, as in the mockup. The description shows only when the community's journeys do (it describes them); the button always shows.
- **Decision:** Your journeys lists all of yours (yours and your household's, the phone's order), not just two, so finished journeys stay reachable on desktop; there's no "See all yours" link because there's no page for it. Only active journeys (on a living bird) get "Post an update"; paused and finished ones show their line. Finished ones are titled "[Bird] · [skill]", since "is learning" would be wrong.
- **Decision:** the switch: Everyone is `journey_feed('for_you')` (every community journey), Following is `journey_feed('following')`, the same reads and `?filter=` as the phone's chips. Everyone is lit by default (the mockup's Following is a sample state). A phone link with `?filter=tricks` or `basics` still narrows the grid, with neither lit.
- **Decision:** species is left out of the cards: `journey_feed` doesn't return it, and CD items add no backend. Cards show the member and where the journey stands ("Alex R. · Day 17"); the phone's follower count is left off, as in the mockup.
- **Decision:** the cover is the bird's round photo (or initial) on the phone card's forest gradient, as on the phone, rather than a full-bleed photo: there's no journey cover image, and other members' bird photos have no framing for a crop. A finished journey keeps the phone's "Learned it" pill, at the top right so it doesn't cover the skill tag.
- **Decision:** the section keeps the phone's heading, "From the Flock", not the mockup's "From the community", so the two sizes say the same thing and no new wording is needed. The member label stays "Member-supplied journey" (CLAUDE.md's wording), not the mockup's "Member journey".

### [#642](https://github.com/the-kya-project/perch-perfect-plan/pull/642) · CD5 Tasks and sheets as centered dialogs on desktop
- **Decision:** built CD5 while CD4 (#641) waits for screenshots. CD5 depends only on CD3, which is merged, and I read "in order, one at a time" as one item per PR. The two touch different screens.
- **Decision:** each task is still its own page. So a dialog dims the column or sidebar with the Community's mist background behind it. The page that opened it isn't shown behind it, as it is in the mockup. Showing it would mean keeping two screens on at once, which is a bigger router change than this item. Closing goes back to that page, and focus returns to what opened it.
- **Decision:** focus goes back to the link or button that opened the task. When it was opened from Add something, focus goes back to the Add button, because the sheet's row is gone by then. After posting, focus goes wherever the post landed, as on a phone.
- **Decision:** clicking the dimmed page doesn't close a task dialog, so nothing half-written is lost. Escape and Cancel (or Back or Close) do. The bottom sheets still close on an outside click, as today.
- **Decision:** what counts as a task: New post, Edit post, a pod check-in, a challenge entry, both steps of Post an update (camera and post) and starting a journey (Pick a skill, what the bird already knows, setup). Reading screens (a post with comments, who reacted, the story viewer, share cards) are left to CD8's widened frame.
- **Decision:** sheets keep their phone width (448px) as centered dialogs, with all four corners rounded and no drag handle. Only task screens are 600px wide. This covers every sheet inside the Community: Add something, Flag, Block, attach a bird, and the rest. The care app's sheets are unchanged. The Spaces sheet got the same treatment, but nothing opens it today.
- **Decision:** the dimmed backdrop uses the mockup's forest tint (rgba(14,32,24,0.55)) on desktop. Phones keep today's black at 50%.

### [#641](https://github.com/the-kya-project/perch-perfect-plan/pull/641) · CD4 The Feed's desktop layout and right-hand column
- **Decision:** header search is left out, as the backlog says: there's no post search yet. The band keeps only the title (and a space's "Feed ×" chip).
- **Decision:** the "Ask a question…" prompt is on the whole Feed only, under the story circles where the mockup puts it, not on a space's page (the spaces have no story circles). It opens New post with no space chosen.
- **Decision:** at 1280px and wider, the Feed's amber Try today card moves into the right-hand column as "Today's idea" (the mockup has it there, not in the feed), so it isn't shown twice. From 1024 to 1279px, where there's no right-hand column, Try today stays in the feed as on the phone.
- **Decision:** the chapter card shows the chapter's next **live** event only; a suggestion still waiting for review (yours) isn't "the next event". With no chapter or no upcoming live event, the card is left out. The event's title opens the event; "See the chapter" opens the chapter's first tab.
- **Decision:** "Your journeys" lists up to three of your open journeys (yours and your household's, newest-active order as everywhere else), each with its own "Post an update", since one link can't say which journey. "Last update [date]" in the mockup uses the existing "Last posted 2 days ago" lines. With no open journey, the card is left out.
- **Decision:** small visual differences from the mockup, from building with the app's own parts: bird pictures are the app's round bird avatar (the mockup has rounded squares); card labels use the app's moss green (the mockup's #5a8c7a isn't a token); the Journeys row's white card keeps its "+" badge's mist border.
- **Decision:** the desktop parts (prompt and right-hand column) are drawn only after the page knows it's a desktop window (`useDesktopLayout()`), so nothing new loads on phones, the Duo, iPads or the apps; the right-hand column appears just after the page first draws.

### [#624](https://github.com/the-kya-project/perch-perfect-plan/pull/624) · 2.8 iPad landscape polish
- **Where it starts:** 1024px and wider with the side column, as the 2.8 run suggested. It includes the test suite's 1100px "wider landscape" size, which isn't a real device; the Duo (951px) is below it.
- **Text:** body sizes up 10% and headings up 6%, by listing each fixed pixel class (`text-[15px]` → 16.5px and so on) inside the iPad block. Sizes set inline in `style` (65 places, mostly big serif headings) and the column's own labels keep theirs.
- **Weight page:** the log card stops at 460px, so the chart and history take the rest. On an iPad there's no fold, so the gap no longer sits on the middle of the screen; the test now checks the card's width there instead.
- **Column:** tabs sit 28px under Back (or at the top on Home) instead of at the bottom, so the tall iPad column has no empty middle. Top-aligned like iPad sidebars, rather than centered.

### [#639](https://github.com/the-kya-project/perch-perfect-plan/pull/639) · CD3 The permanent sidebar at 1280px and wider
- **Decision:** the sidebar needs the same claim as the CD2 column (`html.duo-wide` with `data-duo-rail="left"`), so it shows exactly where the left column would, and the full-screen tasks (writing a post, comments) keep their own screen with no sidebar until CD5. Narrowing the window under 1280px brings the column back at once (CSS only).
- **Decision:** the header's top row (menu tile, wordmark, bell) is hidden next to the sidebar, which holds the wordmark and the bell; the header keeps its title, as in the mockups for Feed and Journeys. Its new desktop layout (title size, band) is CD4.
- **Decision:** "Add" opens today's Add something sheet (the item allows "a popover or dialog"); CD5 turns that sheet into a centered dialog on desktop.
- **Decision:** the bell shows the unread count like the mockup (a lime pill, "9+" past nine, hidden at zero), where the header bell shows a dot.
- **Decision:** the account row goes to Flock settings (`/flock/you`), which holds profile, membership and settings, matching its line and the mockup's gear icon. The drawer's separate "Your profile and posts", Notifications and Settings rows aren't in the sidebar (the mockup has none; the bell covers Notifications).
- **Decision:** a lit space uses the same lime-light fill as the other items (the mockup shows no lit space). Events lights on `/flock/events` and your chapter's Events tab; your chapter lights on its other tabs; the account row on `/flock/you` (not Notifications, which the bell lights); Home and Sits never (they leave the Community).
- **Decision:** the lit fill is the spec's `#d6ebc4` written as a value (no `K` token has it; `K.limeLight` is `#e0eed1`). Hover is the drawer's 10% white rather than the mockup's `#2f5545` (nearly the same on forest), and focus rings are a 2px lime outline.
- **Decision:** the e2e check's 1440×900 test now covers the sidebar instead of the column; the column test runs at 1024×768 only.


### [#638](https://github.com/the-kya-project/perch-perfect-plan/pull/638) · 1.22 Membership in the apps
- **Your direction (Dec 1, 2026), which replaces earlier decisions:**
  - **No web-checkout links in the apps**, US included. This replaces 1.22a's US link-out to Safari.
  - **Google Play billing on Android.** This replaces 1.22c's recommendation of no payment in the Android app; Play takes 15% on subscriptions.
- **Price points.**
  - **Google** takes exact prices: $300.00, $30.00, $444.00 and $45.00 all match.
  - **Apple** only offers its own price points. Apple's documentation doesn't list the US points between $200 and $1,000, so I couldn't confirm them. Your checklist (B4) says to pick the exact price if App Store Connect lists it, otherwise the nearest .99 below (the payments plan's rule): $300.00 or $299.99, $30.00 or $29.99, $45.00 or $44.99, and for Crew yearly $444.00, else $443.99, else the nearest price below. **$444 is the one most likely not to exist**, so tell me what you pick.
  - The app always shows the store's own price text, so the screens are right whatever you choose.
- **Decision:** trials are the stores' introductory offers, so their length is set in App Store Connect and Play Console, not in `billing_trial_settings`.
  - **Apple** can schedule them: a 6-month free offer from opening day to the season's end, then a 2-week one after it.
  - **Google** can't schedule them: you deactivate the 6-month `season` offer on the day the season ends.
  - App members always get a **rolling** trial, from the day they buy. The stores have no fixed end date, and each Apple ID or Google account gets one introductory offer per group.
- **Decision:** one membership per person.
  - **In the app:** a web (Stripe) member sees "You pay for your membership on the Kya & Co. website…" (the approved line, plain text, no link) and can't buy. A store member sees "Manage in Settings" or "Manage in Google Play".
  - **On the web:** a store member sees where to manage it in their phone's settings, and the Stripe trial, card and checkout functions refuse them (`store_member`).
  - **Not covered:** someone who buys in the app first and on the web the same minute could still end up with two. Each path checks the other's records, but there's no lock across them. Very unlikely while the Flock is small; worth knowing.
- **Decision:** store members can't reach the no-card "paused" state, because the store always holds their payment method.
  - Their rows have `has_payment_method = true`.
  - The trial reminders read Stripe rows only, and the "Add a card" screens don't show for them.
  - Their states come from the store: billing retry (past due, with access through Apple's or Google's grace period), refund (access ends then), expiration, and Google's member pause (no access until it resumes).
- **Decision:** store billing is **sandbox only in code** (`STORE_SANDBOX_ONLY`): real store purchases and production-environment webhook events are refused. Going live is a code change you approve, like Stripe's test-mode lock.
- **Decision:** a separate **RevenueCat sandbox project**, with its keys in Vercel's **Preview** scope only. Sandbox testing on a phone then uses a test build pointed at a preview (`KYA_CAP_SERVER_URL`, never archived), so production's settings and secrets aren't touched. The production RevenueCat project and keys come with going live.
- **Decision:** the RevenueCat app user id is the Supabase user id, set only after sign-in. An existing member signs in on the app and gets access whichever way they paid; "Restore purchases" re-links a store purchase to the signed-in account.
- **Not built yet, needed before App Store submission:** Apple's 5.1.1(v) line on account deletion for store subscribers. The approved copy is section 9: "Deleting your account doesn't cancel your Apple subscription…". It belongs on the shared Settings → Delete account screen, which current users see, so I left it for its own small change rather than touch a care-app screen here.
- **Recommendation: Apple offer codes and Google Play promo codes. Not now; add them for the first campaign that needs app buyers.**
  - **How they'd work:** both stores support custom codes (for example BLACKFRIDAY) for free or discounted periods on new subscriptions. Apple's are redeemed in the App Store or through RevenueCat's redemption sheet; Google's through the Play Store's redeem screen.
  - **Why wait:** each Stripe promo would have to be recreated by hand in both stores. Apple codes come in fixed lengths and are limited per quarter. Codes are separate from introductory trials (Apple decides who can combine them). And the build would only be a small "Redeem a code" button, cheap to add when it's needed.
  - **For now:** web promotions keep working, and app members can join on the web with a code if they prefer.

### [#637](https://github.com/the-kya-project/perch-perfect-plan/pull/637) · CD2 The 1024–1279px left tab column
- **Decision:** until CD3 builds the sidebar, the left column also shows at 1280px and wider (the item names 1024–1279px). Removing the old right-hand column without it would have left those windows with no navigation at all; CD3 swaps it for the sidebar there.
- **Decision:** an iPad held upright at 1024px or wider (and a touch tablet in a browser) keeps the right-hand column it had, drawn by the same component now. Only a desktop window (the CD1 rule) gets the left column, so "iPads look exactly as today" holds there too.
- **Decision:** in a desktop window the header's menu tile is hidden, since the column's menu button opens the same drawer (the mockup's header has none). The column's button has its own test id (`flock-column-menu-button`) and isn't in the page under 1024px.
- **Decision:** the column's spacing and tab sizes come from the Duo column's existing tab classes (13px labels, 8px gaps), not the mockup's 12.5px and 10px, so both columns stay one look. Hover is the mockup's `#eef4ea`; the focus ring is a 2px `#2d6a4f` outline.
- **Decision:** the wide column rides on its own context (`WideRailSlots`), not the Duo one, so screens that send Back or Close into the Duo column (`RailBack`, `RailClose`) never send them into a column that's hidden on phones.
- **No new copy.** The column reuses "Community" (its label), "Menu" / "Menu, new activity" and the tab names.

### [#633](https://github.com/the-kya-project/perch-perfect-plan/pull/633) · CD1 Groundwork for the Community on desktop
- **Brittany, Nov 30, 2026 (on #633): touch-screen laptops get the desktop design** ("Give desktop design"). A desktop window is now `(min-width: 1024px) and (hover: hover) and (pointer: fine)` (1280px for the sidebar), with no touch check. iPads (with or without a trackpad) stay out because the rule also needs `-webkit-touch-callout` to be unsupported, which only iOS and iPadOS WebKit support (every iPad browser; not desktop Safari on a Mac): `@supports not (-webkit-touch-callout: none)` in CSS, `CSS.supports` in `useDesktopLayout()`. The native apps stay out too (`html.native-app` in CSS, `isNativeApp()` in code), so an Android tablet app with a trackpad keeps today's layout. **Known gap, accepted by Brittany:** an Android tablet in a *browser*, with a trackpad, gets the desktop layout.
- **Decision:** I couldn't check desktop Safari on a Mac directly (the job's sandbox can't start browsers). `-webkit-touch-callout` is documented as iOS-only and is the usual way to target iOS in CSS; the e2e Community check asserts the desktop rule matches at 1440 and 1024 in its WebKit and Chromium runs, which would catch an engine that supports it on desktop.
- **Decision:** the rule is the same media query, `@supports` test and native-shell exclusion in CSS (`desk:` and `desk-wide:` in `src/styles.css`) and in `useDesktopLayout()`, character for character (a unit test checks).
- **Decision:** `useAppSurface` gained `phoneWeb` ("a phone or tablet browser, installed or not"), which is exactly what `mobile-web` meant before. The two callers that checked `mobile-web` (the Home checklist's reminders step, Account's "Get the app") now check `phoneWeb`, so someone who added the web app to their iPhone's home screen still sees the store link, and an installed desktop web app still gets the desktop row.
- **Decision:** the new test script isn't in the iPhone hydration workflow (runs can't push workflow changes); `scripts/duo.test.ts`, which the workflow already runs, runs it at the end. Add `npm run test:desktop-layout` to `.github/workflows/hydration.yml` if you'd rather it had its own line.

### [#622](https://github.com/the-kya-project/perch-perfect-plan/pull/622) · 2.6 A dead session on an open screen goes to sign-in
- **Decision:** a session only counts as dead when there's nothing live and no login saved on the device. A saved login that couldn't refresh (offline, a slow network) is left alone, as the route guard already does, so a bad connection never sends anyone to sign-in.
- **Decision:** the session is checked when the auth client reports a sign-out and each time the screen comes back to the foreground. Nothing new runs on a timer.
- **Decision:** sign-outs the person asked for (Settings → Sign out, Delete account, and the existing "this account no longer exists" sign-out) mark themselves first, so they still go where they did before (the home page, or sign-in with no return path).
- **Decision:** the test kills the login the way an idle phone does: an expired token, the screen coming back to the foreground, and the server turning the refresh down. The mock Supabase now answers a refresh with `refresh_token_not_found` (it answered `flow_state_not_found` before, which also ends a login) and accepts a password sign-in for a seeded account.

### [#624](https://github.com/the-kya-project/perch-perfect-plan/pull/624) · 2.8 iPad landscape polish
- **Decision:** held 2.8 before changing any code instead of building it blind. Its done means asks for before and after screenshots at both iPad sizes, and the layout calls (how wide the weight card gets, what fills the space beside the Home list, how big the text gets) need someone to see the result. Holding the PR open keeps later runs from picking 2.8 again and hitting the same wall; they go on to 2.9.

### [#628](https://github.com/the-kya-project/perch-perfect-plan/pull/628) · Trial-first billing
- **Brittany, Nov 30, 2026:** Kya's Crew switch stays **on**; she makes the final call at opening. Stripe's built-in 7-day trial email stays **off**; the app's own 7-day reminder replaces it. Founders whose trial ends with no card keep the $15 price while paused and lose it only if they cancel (as built). The reminder email copy stays open in "Copy that merged" for her separate review.
- **Resolved (Brittany, Nov 30): on, final call at opening.** Kya's Crew in the opening free season. Built as a switch, on by default (`billing_trial_settings.crew_in_season`). Off, Crew joiners get the standard trial (14 days) instead. This replaces the earlier rule that Crew gets no trial. `select public.admin_set_billing_trials('{"crew_in_season": false}');`
- **Decision for you: the app now sends email.** You asked for the 30- and 7-day reminders to go through the app's email setup, so the daily hook sends them through Brevo. This is the first Flock email the app sends itself (until now the payments plan said you'd send every member email from Brevo). They only go out while `BILLING_ENABLED` is on, and never from a preview.
- **Resolved (Brittany, Nov 30): keep it off.** Stripe's own trial reminder email. Stripe can't switch it on through its API. The setting: Stripe Dashboard (test mode) → Settings → Billing → Subscriptions and emails → "Manage free trial messaging" → "Send a reminder email 7 days before a free trial ends", plus "Link to a Stripe-hosted page" for the add-a-card link. The payments plan had Stripe's customer emails switched off; turning this one on means members get two emails 7 days out (ours and Stripe's). My recommendation is to leave Stripe's off and rely on ours, but it's your call.
- **Resolved (Brittany, Nov 30): keep as built.** A paused founding membership keeps the $15 price; only a canceled one forfeits it (the old 7-day grace and release job for founders no longer apply). Change this if you want founders released when their trial ends without a card.
- **Decision:** one trial per account. Someone who has had a Flock subscription before (canceled, or paused and then canceled) starts a paid one with a card, charged today. A paused one simply adds a card.
- **Decision:** a trial is never shorter than what the member is already owed: a rescue code's months, or a gift or comp still running, wins if it's longer than the season or standard trial. A rescue code during the opening season gives whichever is longer.
- **Decision:** in fixed mode, someone joining less than the standard trial before the fixed end gets the standard trial, not a few days or hours.
- **Decision:** the 30-day and 7-day reminders go only to members with no card on file (the link is to add a card). A 7-day reminder still goes when the 30-day one was skipped.
- **Decision:** gifts, comps and chapter leads aren't billing and keep granting access as before. A gift holder who joins gets a Stripe trial at least as long as the gift.
- **Decision:** the join step starts the trial on Flock monthly (founders: founding) unless the link says `?plan=annual`, `crew_monthly` or `crew_annual`. A promotion code can come in the link (`?promo=CODE`) or be typed on Membership during the trial. A code that doesn't work at signup starts the trial without it.
- **Decision:** reminder emails come from the regular sender; the founding payment alert comes from "Kya & Co. Alerts" to brittany@thekyaproject.com (`FOUNDING_ALERT_TO` overrides).
- **Apple and iOS signups (for 1.22; nothing in the App Store or RevenueCat flow changed here):**
  - How it fits: an iPhone member who joins inside the app would start the same no-card trial (a Stripe subscription on our side, so Apple sells nothing during it). When the trial nears its end, the app's "Add a card" can't open Stripe outside the US storefront, so the iPhone needs an Apple in-app purchase there (RevenueCat, `source = 'apple'`), started on the day the trial ends, and the Stripe trial subscription is then canceled so the member isn't billed twice. In the US storefront the button can link to our web checkout.
  - What to check: whether the US storefront still allows linking out to web purchase (the Epic v. Apple order and the Ninth Circuit's December 2025 decision; Apple asked the trial court for a commission on link-out sales in August 2026), whether a commission now applies to linked-out web sales, whether a free trial run entirely on our side (no Apple purchase) is fine under 3.1.1 and 3.1.3(b) when the paid continuation is also offered through Apple, and whether "Add a card" emails linking to the web are still allowed (3.1.3 lets you contact customers outside the app).

### [#621](https://github.com/the-kya-project/perch-perfect-plan/pull/621) · CR14 Dutch for the redesign
- **Brittany, Nov 30, 2026:** approved the Dutch, and "Flock talk" stays in English in Dutch, like "Do good". Merged on her word.
- **Decision:** "Flock talk" stays in English in Dutch, like "Flock" and "Do good" already do. It replaces "Samen leren", so Dutch members now see "Flock talk" where they saw "Samen leren".
- **Decision:** "Weigh & check your flock" is "Je vogels wegen en checken", following the glossary ("flock" → "je vogels").
- **Decision:** "Feed" is the tab and title in Dutch too, and lowercase "feed" inside a sentence ("Toon de hele feed", "in de feed van de community"), as in the flag sheets' "Terug naar de feed".
- **Decision:** journey circles read "{{skill}} van {{name}}", the order the old journey rings used in Dutch.
- **Decision:** scope is only the lines CR1–CR10 added or changed. 139 other lines still have no Dutch (most from the library videos and series, journeys and share cards). They aren't part of CR14 and show in English for now.
- **Decision:** I removed the 11 Dutch lines whose English CR1–CR5 deleted (the old "Today", "Chapter", "Spaces", "You" and the old idea and ring labels), as the translate script would. `flock.libraryAdmin.problemUrl` also has no English any more but didn't come from the redesign, so I left it.
- **How:** the hourly job can't run `npm run i18n:translate`, so I wrote the Dutch and its `.i18n-meta.json` stamps by hand, in the script's format. Each stamp is the script's hash of the current English, and I checked the method against existing stamps. The next translate run treats these lines as up to date and won't machine-translate over them.

### Backlog: four "Later" items moved to "Ready to build" (Nov 30, 2026)
- **Decision:** numbered them 2.6 to 2.9, after 2.5, because they're app and housekeeping work like 2.1 to 2.5.
- **Decision:** 2.9 can't delete `_to_delete/` itself: the folder is untracked, so it exists only in the main folder on the Mac, which runs never change. The item has the run check the folder (read-only) and hand Brittany the one-line delete command in "Held for Brittany". If she wants a run to delete it, the item needs her say-so as an exception to that rule.
- **Decision:** 2.7 fetches commit `43fd077` by its branch's last commit (`git fetch origin 638ac05…`, which works today) instead of pushing the deleted `today-wip-backup` branch back to GitHub.

### [#619](https://github.com/the-kya-project/perch-perfect-plan/pull/619) · Share card: edit the card's words
- **Decision:** one "Card title" field under the name switches, filled with the card's own title, so editing starts from the words already there. Nothing is saved; leaving the screen goes back to the card's own words.
- **Decision:** an empty field puts the card's own title back on the card (no blank cards); Reset appears only once the field has been changed.
- **Decision:** the "Show [bird]'s name" switch changes only the card's own title; a member's own title stays as they wrote it.
- **Decision:** 60 characters, counting an emoji as one; line breaks become spaces.
- **Decision:** every card now allows three title lines (Day one vs. now allowed two). A title that still doesn't fit ends in "…", and one very long word is broken across lines, instead of words silently going missing.
- **Decision:** the date sits a little lower under the title (24 px instead of 6 at full size), because a three-line title's last line touched the date. This shows on every card with a date, admins only.
- **Decision:** the card redraws 300 ms after typing pauses, not on every key.

### [#618](https://github.com/the-kya-project/perch-perfect-plan/pull/618) · Share card video
- **Decision:** Video is on by default when the card uses a clip; Picture is one tap away.
- **Decision:** after a long export, Safari may refuse the share sheet without a fresh tap, so the finished video is kept for exactly the current settings and "Your video is ready." asks for one more tap (new copy, flagged).
- **Decision:** record clips are read from Cloudflare's MP4 download, asked for on first use and polled every 3 s for up to 3 minutes ("Getting the clip ready…", existing copy), instead of from HLS.
- **Decision:** Baseline H.264 is tried before Main and High (WebKit stalled on High; Baseline plays everywhere).
- **Decision:** the clip-preview badge shows "▶ 0:12" with no "sound on" text, to avoid new copy.

### [#615](https://github.com/the-kya-project/perch-perfect-plan/pull/615) · 1.21 and 1.22 Copy approved (Nov 29)
- **Recorded:** Brittany approved round 2 of the billing copy, including the four word choices as written: "free time", "Pick a plan", "Paused" and "Continue with Apple". The copy deck is marked approved.
- **Recorded:** Brittany said the card-free 14-day trial "structure works". 6f in the payments plan and the App Store setup in 1.22 now say: no Stripe or Apple trial; 14 days of access on our side with no card, then the reminder, grace week and pause.
- **Dutch drafted:** it's at the end of `docs/flock/specs/app-billing-copy.md` and follows the app's existing Dutch. It needs a native speaker's read, and three wording questions are listed there.
- **Recorded:** Brittany approved the mockups and asked for the PR to be merged (Nov 29).
- **Still open:** the Dutch read; the four #613 lines not covered by round 2 (the card step line after the free months, the founder grace banner, the email, the phone line); in the US, when "Pay with Apple" appears; Apple's grace length for failed renewals; Android (1.22c); and Apple's EU web link later. Founders getting the grace week and the Feed reminder card were already decided in #613.

### [#615](https://github.com/the-kya-project/perch-perfect-plan/pull/615) · 1.21 and 1.22 Billing in the apps (update Nov 29)
- **Decision:** every changed screen is a copy of its approved original with only the wording or the pay button swapped. A script in the PR builds them, so nothing else in the design moved. The originals are untouched; the drafts are in `docs/flock/mockups/billing/v2/`.
- **Decision:** on Apple screens the yearly tile shows "€299.99/yr" first and "About €25 a month" second, because Apple wants the amount billed to be the biggest price. Euro amounts are samples; the app reads Apple's local prices. Crew's "Save $96" becomes "Save €90" there.
- **Decision:** since Apple can't charge on a chosen date, outside the US the Apple button opens on the day free time ends (greyed out before), and the reminder says so. That keeps "nobody pays before their free time is up" true for everyone.
- **Decision:** in the US, before free time ends, only the Safari button shows, with a line saying Apple is available from the end date. From that day both buttons show at the same size, since Apple may object to a link that's bigger than its own button.
- **Decision:** Android everywhere gets the approved screens ending in a "Finish on the website" note with the address as plain text, not a link or button. Google's Payments policy FAQ allows this for an app that sells nothing itself.
- **Decision:** the three new screens follow the approved past-due screen's layout, and appear in Membership and billing (and as a Feed banner, if you want it). The paused screen notes that the care app stays free and is never paused.
- **Decision:** numbering follows #613, which landed first. Gift and rescue billing, the reminder, grace and pause are all in 1.21 (my mockups and approved copy replace #613's draft reminder, grace and paused wording there). Billing in the apps is 1.22, with my plan in 1.22a–c. The "Membership and billing" screen also showed the season date, so it changes too, though it wasn't on your list.
- **Decision:** the US web link is a per-storefront setting from the start, so if Apple wins its appeal, the fallback (Apple's sheet only in the US) is a setting change, not a rebuild.

### [#617](https://github.com/the-kya-project/perch-perfect-plan/pull/617) · Share card framing
- **Decision:** framing isn't saved anywhere. It lasts while the card screen is open, like the picture choice, so there's no database change.
- **Decision:** zoom runs from 1× (the picture just covers the frame, as before) to 4×. The default framing reproduces the old crop exactly (centred, 35% down a tall picture's overflow).
- **Decision:** the framing screen leaves out the mockup's darkened card around the frame. It shows only the photo frame, at the card's real shape for that size, so dragging stays simple on a phone.
- **Decision:** clips aren't tested on Vercel previews: Brittany tests Community features in production, and the "Clip playback" workflow checks real clips (Nov 29).

### [#616](https://github.com/the-kya-project/perch-perfect-plan/pull/616) · Share card picker
- **Decision:** no database change. The planned read function wasn't needed: the server reads the lists as the caller (row-level security decides) and signs only files in the bird's or owner's folder, and clips bound in `clip_assets`.
- **Decision:** vet and meds journal entries, and their attachments, stay off share cards, alongside health check and droppings photos (health records).
- **Decision:** old care plan clips stored in Supabase Storage (from before Cloudflare) aren't offered; only Cloudflare clips are.
- **Decision:** the profile photo counts as "added" when the bird was created, so it's only the starting picture when nothing newer exists.
- **Decision:** a camera-roll video gives a still from about one second in; the file never leaves the phone (the video export in PR 3 will use the same file).

### [#608](https://github.com/the-kya-project/perch-perfect-plan/pull/608) · CR10 Share a moment with the community (care side)
- **Decision:** The switch sits at the end of the sheet's fields, under the photo, so it's right above Save (the sheet's footer), as Final-09 places it. Its box uses `K.mist` with the `--sage-100` border, the closest tokens to the mockup's `#f4f8f1` / `#dfe9d6`; the switch is forest with a lime knob when on and light gray with a white knob when off (the mockup draws only "on").
- **Decision:** The line under it says "with [bird]'s photo" only when the moment has a photo; without one it reads "Posts to the community Feed", since the mockup's line would otherwise promise a photo that isn't there.
- **Decision:** The vet nudge runs before anything saves, on the moment's title and the post's text, with the same phrases and tiers as every post. If they match, the vet card appears under the switch and nothing is saved yet; "Post anyway, after I've called" saves the moment and posts it with `vet_nudged`. Turning the switch off clears the card, and Save then saves the moment alone.
- **Decision:** "Who can use the Flock" is `flock_my_access()`: an admin, or a member whose membership has started. Agreeing to the guidelines isn't checked before showing the switch; if posting is refused for any reason (guidelines, no Community profile, hourly limit), the moment stays saved, the "couldn't share" message shows and a `save_errors` row is recorded (target `flock_moment_share`).
- **Decision:** The photo is copied on the server from the bird's moment folder into the owner's own `flock-posts` folder with its metadata segments (EXIF, GPS, XMP, comments) taken out rather than redrawn, because the server has no image library; the moment photo was already redrawn by the browser when it was added. Its width and height are stored with it as post photos are.
- **Decision:** No new analytics event: the post records the usual `flock_post_created` (space `learn`, `has_bird` true).

### [#610](https://github.com/the-kya-project/perch-perfect-plan/pull/610) · Share only in today's iOS app
- **Decision:** "today's iOS app" means the native iOS app without the media plugin (`saveUnavailableHere()`); every build from 1.3.0 has it, so they get Save to Photos back with no web change. In Share-only mode, Share becomes the full-width dark green button.

### [#606](https://github.com/the-kya-project/perch-perfect-plan/pull/606) / [#609](https://github.com/the-kya-project/perch-perfect-plan/pull/609) · Correction: why Save Image is missing in the app
- **Decision:** the diagnosis behind #606 was wrong. Save Image is missing in the app because the app has no `NSPhotoLibraryAddUsageDescription`, not because of the title (tested in the iOS Simulator; table in `docs/share-card-save-to-photos.md`). #606's change stays (harmless), and the fix is the 1.3.0 build in #609.

### [#609](https://github.com/the-kya-project/perch-perfect-plan/pull/609) · Native Save to Photos
- **Decision:** `READ_EXTERNAL_STORAGE` is removed from the Android build too (`tools:node="remove"`). Android's manifest merger added it by itself because file-sharer asks for WRITE on Android 9 and below. Nothing in the app reads storage.
- **Decision:** on Android, an unreadable Android version counts as old (the share menu, not a save), so nobody can hit the storage path by accident.
- **Decision:** a native save that fails for any reason but a "no" falls back: Android tries its share menu, then today's route; iOS falls back to the share sheet. A failed Android share falls back to today's route.
- **Decision:** the Moments page's share stays on the web route in every app version. Moving it onto the native routes would be a separate change.
- **Decision:** the PR is based on #606's branch so its diff shows only the native work. It needs moving onto `main` after #606 merges.
### [#612](https://github.com/the-kya-project/perch-perfect-plan/pull/612) · Video spike
- **Decision:** drop the `MediaRecorder` fallback: it hung in Safari and makes WebM on Android. WebCodecs is the only path; with no H.264 encoder, the card saves as a picture.
- **Decision:** a size ladder (1080 → 720 → 540 wide), picked by what the phone's encoder accepts, because the Android emulator's encoder stops at 720×1280.
- **Decision:** for the spike, a throwaway emulator was made rather than unlocking `kya_pixel`, which has a screen lock PIN.

### [#606](https://github.com/the-kya-project/perch-perfect-plan/pull/606) · Share cards: Android save plugin
- **Decision:** the plan recommends `@capgo/capacitor-file-sharer` for Android (MediaStore into `Pictures/Kya & Co.` and `Movies/Kya & Co.`, kept after uninstall, no permission on Android 10+, plus the share menu) over `@capacitor-community/media`, whose Android saves are deleted on uninstall, and over writing our own code. Others ruled out: `@capgo/capacitor-photo-library` (asks to read photos), `@odion-cloud/capacitor-mediastore` (Capacitor 6 only, no Swift package), and the agorapulse and cotecna MediaStore plugins (not updated since 2023 and 2024).
- **Decision:** on Android 9 and below, Save to Photos opens the share menu instead of asking for the storage permission (Android's prompt can't be reworded and sounds broader than what we do), and the plugin's `WRITE_EXTERNAL_STORAGE` line is removed from the app. Nobody used the app on those versions in the last 90 days.
- **Decision:** plugin versions are pinned exactly, and a guard test reads the installed file-sharer code, so an update can't quietly change where cards go.

### [#606](https://github.com/the-kya-project/perch-perfect-plan/pull/606) · Share cards: native Save to Photos plan
- **Decision:** the plan recommends `@capacitor-community/media` for saving on both platforms over writing our own native code, because there's no engineer to maintain custom code. The Android trade-off is listed for Brittany to decide.
- **Decision:** on iOS, Share stays the web share sheet (already fixed, works on old builds and for video). Only Android gets native sharing, through `@capacitor/share`.
- **Decision:** cards go to the native side as a file written in chunks to the cache folder, not as one data URL, so long videos don't crash older Android phones.
- **Decision:** proposed versions are iOS 1.3.0 (build 14) and Android versionCode 5 / versionName 1.3.0, so both apps show the same version.

### [#606](https://github.com/the-kya-project/perch-perfect-plan/pull/606) · Share cards: Save to Photos
- **Decision:** on a computer or Android browser the main button reads "Save image", not "Save to Photos", because it downloads the picture and there's no Photos app to save to.
- **Decision:** after the iPhone share sheet closes, the app shows no "Saved" message: it can't tell whether Save Image or another option was picked. A line under the buttons says to tap Save Image instead. "Saved to your Photos." shows only when the app saved it itself (a native build, later) or for a download.
- **Decision:** the confirmation messages are toasts now; the old line under the button ("The card is in your downloads, ready to post.") is the same words in a toast.
- **Decision:** no native plugin was added (Brittany asked to be told first). The web code has an off seam (`nativePhotoSaveAvailable`) for it.

### [#603](https://github.com/the-kya-project/perch-perfect-plan/pull/603) · CR9 Library search and filters
- **Decision:** "Show N resources" is forest with white text, as Final-07 draws it; the spec's §7 says gold. The spec says the mockup wins on looks, and gold isn't in the spec's own list of gold buttons.
- **Decision:** Within Type, a resource matches any type picked; within Subject, any subject picked; with both, it has to match both (Guides + Videos with Diet = guides or videos about diet).
- **Decision:** The count on the Filters button is the number of types and subjects picked. Sort isn't counted (it has its own line under the search) and has no chip.
- **Decision:** The page's Clear all (next to the chips) clears types and subjects and keeps the sort and the search words; the sheet's Clear all also puts the sort back to Newest. Closing the sheet any way but "Show N resources" leaves the Library as it was.
- **Decision:** "Show N resources" counts resources, not tiles: a three-episode series is one tile but counts as three.
- **Decision:** A tile with no cover takes a pale color by type, from existing tokens (guide `K.limeLight`, checklist `K.paleGreen`, video `K.amberBg`, link `--sage-100`); the mockup's colors are samples. Series tiles read "SERIES" and the episode count under the name. The vet badge sits on the cover's top left as a small lime "Vet reviewed" pill.
- **Decision:** The filters on are lime-light chips with a forest border and ×; the mockup doesn't draw them. Newest isn't written into the URL (it's the default), so `?sort=` appears only for Oldest or A to Z.
- **Decision:** The search box's placeholder stays "Search guides, recordings, and episodes" (its current wording); the mockup's "Search the library" is the field's label for screen readers, as before.

### [#602](https://github.com/the-kya-project/perch-perfect-plan/pull/602) · CR8 Save a post to the bird's moments
- **Decision:** With no title, the moment's title is the body's first 60 characters on one line (line breaks become spaces), and a word cut in the middle is dropped back to the last space, so "…by himself this morning." becomes "…by himself", not "…by himself t". No "…" is added.
- **Decision:** `flock_post_id` is a plain column, not a foreign key to `flock_posts`, so deleting the post (or the 180-day purge) leaves the owner's moment exactly as it is. The spec asks for "a plain column", and a keepsake shouldn't vanish with a post.
- **Decision:** The server function inserts the moment as the signed-in person, not with the service role, so the care app's own owner-only "moments insert" policy is what refuses anyone else. The service role only reads the post (checking you wrote it) and copies the photo into the bird's `journal-photos` folder, where moment photos already live (so account deletion and the orphan check already cover it).
- **Decision:** A Do good post waiting for review is still saved to moments when you post it: the moment is your own keepsake and shows nowhere in the Flock.
- **Decision:** The failure message is a toast (the app's usual error pop-up), because the composer closes and returns to the Feed the moment the post is up. The checkbox goes back to checked each time you pick a bird.
- **Decision:** In this composer every bird you can attach is one you own (Attach a bird lists only your own shown birds), so the co-carer case in the spec ("the box shows without it") can't come up today; the check is there anyway (`offersSaveToMoments`), and the server refuses a bird you don't own.

### [#601](https://github.com/the-kya-project/perch-perfect-plan/pull/601) · CR7 New post screen
- **Decision:** The "Save to [bird]'s moments too" checkbox in Final-05 isn't built here: it's CR8 (the backlog's CR7 line says "everything but saving to moments"). The attached-bird box is built without it.
- **Decision:** The attached bird's box keeps the small line "name and photo only" under the bird's name (it was there before; the mockup shows only the name). It's a privacy reassurance I didn't want to drop quietly. Easy to remove if you'd rather match the mockup exactly.
- **Decision:** The box has only Remove, as in the mockup (the old box had Change). To switch birds, tap "Attach a bird" again; the picker now marks the attached bird.
- **Decision:** With no bird shown in the Flock, "Attach a bird" stays hidden as before (it can't do anything), and Add photos fills the row alone.
- **Decision:** The page behind the card is mist (`K.mist`), as in the mockup; it was white. Editing, pod check-ins and challenge entries use the same header and writing card; editing still has no photos, bird, buttons or location note (it never did), and challenge entries still have no title or Post to tiles.
- **Decision:** The chapter tile's dot is a new token, `K.chapterDot` (`#7fa36a`), as the spec suggests for the first item that needs it. The mockup's paler border for unselected tiles (`#dfe6dd`) uses `--sage-100`, and its muted text (`#5b6b61`) uses `K.quiet`. Placeholder greys for the title and body are the mockup's own (`#9aa69e`, `#8a958d`), set only on those two fields.
- **Decision:** The vet nudge card now appears inside the writing card, above the photo buttons, so it sits next to the words it's about.

### [#600](https://github.com/the-kya-project/perch-perfect-plan/pull/600) · CR6 Add something sheet
- **Decision:** "Your open journeys" are the same ones "Your journey" on the Feed offers: active journeys on any bird you can reach (yours and your household's), never paused or finished ones, and never a bird that has passed. Newest first, as there.
- **Decision:** With no open journey, the row reads "Start a journey" with no second line (the spec gives none, and I didn't want to invent one). With several, tapping the row opens the choices inside the same card, each a white row "[Bird] · [skill]" with an arrow; tapping it again folds them away.
- **Decision:** Post to the community brings the space along only when the Feed itself has one chosen (Start here, Flock talk or Do good), as the spec says. From a chapter page it opens New post with nothing preselected (Flock talk), as before.
- **Decision:** The sheet now closes with a swipe down too (spec §5), and Tab moves through its rows and wraps, like the side menu. While your journeys are still loading the third row shows "Post a journey update", greyed for a moment.
- **Decision:** Icons are the closest in the app's icon set to the mockup's: a scale, a speech bubble, and the Journeys tab's route icon.

### [#599](https://github.com/the-kya-project/perch-perfect-plan/pull/599) · CR5 Feed: From the spaces
- **Decision:** Journey moment cards (big moments and "learned it" finishes) used to be mixed into the posts by time. Spec §4 puts them between Try today and "From the spaces", so they're now a block above the heading, after the weigh reminder. `journey_moment_cards` returns up to 20, so a busy Feed could push the posts well down; if that happens, a smaller limit for the Feed is a one-line change.
- **Decision:** With a space chosen, the Feed hides everything but that space's posts, as §4.3 says: badges and the diet weigh reminder no longer show there (they stay on the whole Feed and the journey page). Do good keeps its votes and recent results and "Manage votes" at the top, since CLAUDE.md puts them on Do good; I read them as part of that space, not one of "the other cards".
- **Decision:** "From the spaces" shows only on the whole Feed, and only when there are posts. A chosen space has its name as the title, so the heading would repeat it. The back control is a translucent "Feed ×" chip under the title (spec: "Feed ×", or a back link).
- **Decision:** Compact cards keep the reaction summary (icons and "N reactions", opening Who reacted) and "N comments" on the right of the Great job / Comment row, shown only above zero. The mockup's samples have no counts, but without them the Feed would show no sign of activity.
- **Decision:** Compact cards also keep what the full card has beyond the mockup: the "Waiting for review" pill and the review note on your own pending posts, "edited" in the meta line, and the attached bird as a small pill under the text. Posts that aren't live show no Great job or Comment, as before.
- **Decision:** The title in a compact card is the bold sans (15px) the mockup draws, not the serif the full card uses. The "+N" counts the photos after the first. Tapping the thumbnail opens the post (where the full-screen viewer is), like the rest of the card.
- **Decision:** "a ··· button that opens today's menu until the flag sheet exists": the flag sheet exists (CR13, #591), so ··· opens that options sheet (Flag / Block, or Edit / Delete on your own), the same as before.

### [#598](https://github.com/the-kya-project/perch-perfect-plan/pull/598) · CR4 Feed: Journeys row and Try today
- **Decision:** "A clip you haven't seen" is tracked per journey in a new table, `journey_story_seen` (when you last opened that journey's stories, set by the story viewer). The ring shows while the journey's newest clip is newer than that, so it's the same on every device. Nothing tracked this before.
- **Decision:** The row holds up to 12 circles after "Your journey": every journey you follow first (newest activity first, with or without a clip, as the old rings did), then community journeys. Community ones must have at least one clip, so the story viewer has something to play, and never come from a bird you can reach (those are "Your journey"). "Skills you're working on" = the skills of your open journeys.
- **Decision:** The circles show the bird's photo (or its initial), not the latest clip's still: that's what the mockup draws, and it saves signing a clip for every circle. The old rings' "Day N" / "Learned it" line is gone, since the mockup has only the name.
- **Decision:** The ring is moss (`K.moss`, #2d6a4f), the color the mockup draws, though the spec says "forest". The plain ring is the mockup's #d6ddd4. "Your journey" always has the moss ring and the gold plus.
- **Decision:** "Your journey" with one or more open journeys opens the existing "Post an update for…" sheet, which ends with "Or start a new journey" (spec: "Start a new journey"); I reused the sheet and its wording. Its photo is the bird of your newest open journey, else your first bird, else a pale circle.
- **Decision:** Try today shows the idea's title (bold, up to 3 lines), not its longer text, which is on the idea page. The tile on the left is the mockup's pale cream (#fff6dc; the spec says "white") with the idea's photo, or an icon for its category: a puzzle piece (enrichment), light bulb (did you know), hammer (project), target (training), leaf (conservation).
- **Decision:** With a space chosen, the Journeys row and Try today are hidden (spec §4.3). Before, today's idea showed on every space. The other cards stay where they were until CR5.

### [#597](https://github.com/the-kya-project/perch-perfect-plan/pull/597) · CR3 Menu badges and the header dot
- **Decision:** An area you've never opened counts the last 7 days, rather than everything ever posted (which would show "9+" on every row for a new member) or nothing (which would hide real activity until the first visit). The spec doesn't say.
- **Decision:** "Anything new in your chapter" = others' live posts in your chapter plus its events that went live since you last looked and haven't started yet (an event counts from when it was approved, or created if a lead made it directly). Comments, RSVPs and listings don't count.
- **Decision:** Journeys' count is every new update (clip or not) on journeys you follow, from anyone but you, only while the journey is visible to you, with the same hidden-content and block filters as the journey page. Opening Journeys or any story clears it, as the spec says; opening a single journey's page doesn't.
- **Decision:** The Feed with no space chosen clears nothing; only choosing a space clears that space (spec: "set when you open that space").
- **Decision:** Counts stop at 10 in the database, since the badge never shows more than "9+"; this keeps the query cheap.
- **Decision:** Badge style is the mockup's (lime pill, forest number, 12px bold) on the right of each row and tile. The menu tile's dot matches the Updates bell's (same size and place, as the mockup draws them). The pill's number is hidden from screen readers in favor of "N new".

### [#594](https://github.com/the-kya-project/perch-perfect-plan/pull/594) · CR2 Side menu
- **Decision:** The Events page's line under "Events are coming soon" is mine (the spec gives only the title): "Meetups and online get-togethers happen in chapters. Once you choose your region, your chapter's events will be listed here." It has no button; choosing a region is on the Chapter screen. A member who has a chapter and opens `/flock/events` by URL goes to their chapter's Events tab.
- **Decision:** Profile posts are a "Posts" heading (yours: "Your posts") under "Their birds", using the Feed's existing post cards with their ··· menus and "Show more" paging; the spec doesn't draw this screen. Your own include posts waiting for review (the Feed shows those to you too). Empty: "No posts yet" / yours "You haven't posted yet."
- **Decision:** `flock_member_posts` takes a page size too (`p_limit`, default 20, at most 50), like `flock_feed`, and returns exactly the Feed's fields, so both read the same way. Pod and challenge posts show on a profile only to people who could already see them (pod members, the challenge's audience), since it uses the same visibility function.
- **Decision:** Colors: the mockup's pale text on forest (`#bcd2c6`, `#dbe8e0`) maps to `K.paleGreen`, and the outlined guidelines row's border to `K.teal`; no new tokens. Icons: lucide `ShieldCheck` (guidelines), `Rows2` (Feed), `Route` (Journeys, as on the bar), `MapPin` (chapter), `CalendarDays` (Events), `Home` and `Calendar` (Home and Sits, as on the care tab bar), `Bell`, `Settings`.
- **Decision:** The selected space's row is lit with a lighter forest fill and bold name (the mockup draws the Flock talk row bold); Feed is lime only when no space is chosen. Tapping any link closes the menu, including Feed when the Feed is already showing.
- **Decision:** The "SPACES" and "MY BIRDS" eyebrows are the strings "Spaces" and the existing "My birds", drawn in capitals by CSS, so Dutch can translate them normally.
- **Decision:** The Spaces sheet's code stays (it holds `spaceLabel`); still nothing opens it. It can be removed with CR5, when the Feed's chips go.
- **Decision (a small CR1 fix):** on the new `/flock/events` page the bar's Feed tab showed as the current page, because the router marks any link whose path is a prefix of the page's as current, and every Community path starts with `/flock`. The Feed tab now counts as current to the router only on `/flock` itself (any space); everywhere else the shell's own rule (`destForPath`) decides, as it already did. Spec §1: event pages light no tab.

### [#589](https://github.com/the-kya-project/perch-perfect-plan/pull/589) · CR1 Community bottom bar and header
- **Decision:** The Feed's space chips stay until CR5. Spec §2 lists them with what the header loses, but CR1's "done means" doesn't, and CR5 removes them; keeping them means a space can still be picked while the menu opens nothing (CR2).
- **Decision:** Until CR2's menu lands, Flock settings (`/flock/you`) has no button in the header, since the avatar is gone and the menu tile opens nothing, as the item says. It's still reached by URL, and the Notifications screen's back link goes there when there's no page to go back to. Admins only.
- **Decision:** The Spaces sheet's code stays (it holds `spaceLabel`, which every screen that names a space reads), but nothing opens it. CR2's side menu replaces it.
- **Decision:** The menu tile has no lime dot yet. The dot shows new menu activity, and the counts behind it come in CR3. The bell's dot is in now: it reads the existing `flock_notifications_unread()`, refreshed every minute, and clears when the Notifications screen marks everything read.
- **Decision:** The bell's screen-reader name is "Updates, new activity" when the dot shows, matching the menu's "Menu, new activity" in spec §2.
- **Decision:** The wordmark is the text "Kya & Co." in the serif, as the mockup draws it (no image). Icons: lucide `Rows2` for Feed (the mockup's two stacked boxes), `Menu`, `Bell`, `Plus`; Journeys, Library and My birds keep theirs.
- **Decision:** In the Duo and wide-window column, the center item is a 52px gold circle inside a tab-sized slot with no label, so the column's fit rules (`useTabFit`, now counting five items) work unchanged.
- **Decision:** #584 merged while this run was working, so the branch took in `main` and the guidelines line now says "Flock talk", as #584's own code comment expected. The guidelines version (`current_guidelines_version()` = 1) wasn't bumped: only the space's name changed, the Flock isn't open, and bumping needs a migration that would ask everyone to agree again. **Brittany, say if you'd rather bump it.**
- **Decision:** #584 put the guidelines link at the top of the Spaces sheet "until CR2's drawer". CR1 removes the Spaces button, so until CR2 lands the guidelines page has no link from the Feed's header. It still opens from the walk-through ("Read the full guidelines"), the join step ("Read the community guidelines") and by URL, and only admins can reach the Flock today. CR2 is next in the build order and puts the row at the top of the menu. The e2e test that opened the guidelines from the Spaces sheet now opens the page directly.

### [#587](https://github.com/the-kya-project/perch-perfect-plan/pull/587) · Load each language only when it's needed
- **Decision:** English stays in the main bundle; Dutch is fetched the first time it's needed (`loadLocale` in `src/lib/i18n`). The main file drops from 2.24 MB to 1.66 MB for everyone.
- **Decision:** A Dutch sitter sees the usual loading skeleton until the Dutch file arrives (a moment on first open; the service worker caches it after), never English first. If the fetch fails, the sitter page carries on in English rather than staying blank. The owner app shows English until the file arrives, then switches, as it already did after its first paint.
- **Decision:** The 3 MiB precache limit from #582 goes back to Workbox's 2 MiB default, so a growing bundle shows up as a build failure again.
- **Why:** the server only ever renders English, so nothing here can cause a hydration mismatch; the only new thing is a short wait before Dutch appears.

### [#586](https://github.com/the-kya-project/perch-perfect-plan/pull/586) · Dutch wording gaps from #582
- **Decision:** No change for `dashboard.yourBirds` / `dashboard.yourFlock` (both "Je vogels vandaag" in Dutch). They're alternatives for the same title on Home (with or without a household), never shown together, so reading the same is fine.
- **Decision:** The Dutch possessive rule lives in `possessive(name, lang)` in `src/lib/journeys.ts`, with tests in `npm run test:flock-shell`.

### [#581](https://github.com/the-kya-project/perch-perfect-plan/pull/581) · D2.2 Weather cards
- **Decision:** The ZIP lives in its own table, `home_postcodes` (one row per account, own row only), not as columns on `profiles`, so no existing policy that lets others read a profile can ever reach it. The weather card's "Got it" is a column on that row (`weather_dismissed_on`), not the seasonal card's `today_card_dismissals` row, which holds one card per account: sharing it would have brought back a seasonal card you'd already hidden.
- **Decision:** After "Got it" on the weather card, the seasonal card shows again that day if you haven't hidden it. The spec says the weather card takes the seasonal card's spot; it doesn't say the spot stays empty once you've hidden the weather card.
- **Decision:** On a day that's both hot and cold, the heat card shows. Thresholds compare the rounded number the card shows, so a 89.6°F high shows "Hot day ahead: 90°F".
- **Decision:** "Tonight's low" is WeatherKit's overnight low (7 PM to 7 AM) when it sends one, otherwise the next day's low.
- **Decision:** "At most once a day" means once per area per UTC day. A failed WeatherKit call counts as that day's call, so a failing service isn't asked again on every Home visit. A US area's days follow the time zone of the first account that asks that day (its saved time zone, else the phone's, else Eastern). A Dutch area always uses Amsterdam time.
- **Decision:** Input: "12345-6789" is saved as 12345, and "1234 AB" as 1234. Anything else gets the error line. Account shows the saved code in the row ("Not set yet" when there isn't one), and the sheet has "Save changes" and a red "Remove".
- **Decision:** The no-ZIP prompt is a small tappable line in the Today card's spot that opens Account. It shows under the seasonal card when there is one. It can't be dismissed, since the spec doesn't mention that. **Brittany, please say if it should go away after a while or get its own "Got it".**
  - **Answered (Brittany, Nov 28, 2026):** it should be dismissible. The prompt now has its own "Got it" (the existing string, no new copy), stored in `public.weather_prompt_dismissals` so it stays hidden on every device. Adding a ZIP in Account still works.
- **Decision:** The weather card has no picture band and no label pill: a sun or snowflake icon, then the title, body and footer, in warm or cool colours. There's no mockup, and a label would have been copy the spec didn't give.
- **Decision:** One bird → "Keep Kiwi's cage…", and two or more → "Keep your birds' cages…". An account with no birds of its own (a co-carer only) also gets the "your birds'" line. The birds counted are the owner's own on Home (fosters included).
- **Decision:** The ZIP files can't be downloaded inside the hourly job's sandbox, so they ship empty and `npm run weather:postcodes` builds them. US comes from the Census ZCTA Gazetteer. For the Netherlands, any CSV with a 4-digit postcode and the middle's lat/lon works; the run didn't pick a Dutch source.

### [#582](https://github.com/the-kya-project/perch-perfect-plan/pull/582) · Dutch for everything still in English
- **Decision:** The 1,535 lines are listed in their own file (`docs/translations/nl-2026-11-28.md`) rather than in "Copy that merged", with a short summary there.
- **Why:** the list is longer than the rest of this file.
- **Decision:** Raised the service worker's precache limit from 2 MiB to 3 MiB (`maximumFileSizeToCacheInBytes` in `vite.config.ts`). The main bundle carries every language's catalog and passed 2 MiB with the Dutch complete, which fails the build. Nothing else about caching changes.
- **Worth doing next:** load each language's catalog only when it's needed, which shrinks the bundle for everyone. It changes how pages first load (hydration), so it's its own PR.
- **Decision:** Reactions ("Great job", "Been there"…) are "aanmoedigingen", since "reactie" already means a comment.
- **Known gaps, not fixed here (code changes):** journey lines get the bird's name from `possessive()` in English form ("Kiwi's"), right in Dutch for most names but not all ("Max's" should be "Max'"); the library admin builds part of one error from English phrases in code (the `PROBLEM` map in `admin.library.$resourceId.tsx`); "{count} people cheered" uses a singular Dutch verb after the count (needs its own plural key); `dashboard.yourBirds` and `dashboard.yourFlock` both read "Je vogels vandaag" because "flock" is locked to "je vogels".

### [#579](https://github.com/the-kya-project/perch-perfect-plan/pull/579) · Chapter names in Dutch
- **Decision:** The names are translated in the app, not the database: `chapterName(t, name)` in `src/lib/flockNav.ts` looks up the English name the regions table stores. A renamed or new region shows as stored until a line is added there; `npm run test:flock-shell` fails if the regions seeded in the database and that list drift apart.
- **Why:** the database name is also what emails, exports and `/admin/founding` read; a table of names per language would be a migration for ten words.

### [#572](https://github.com/the-kya-project/perch-perfect-plan/pull/572) · 1.13b Care badges
- **Decision:** Care badges belong to a bird: each bird has its own four, on its own page and its own Badges screen (`/birds/<bird>/badges`). Each person with access to the bird (owner or co-carer) gets their own celebration and their own "seen".
- **Why:** the spec's rules are per bird ("weighing a bird", "a bird's full care plan") and the mockup's card says "You've weighed Juno 12 weeks in a row".
- **Decision:** It counts everyone's care for the bird: weigh-ins and checks logged by a co-carer or a sitter during a sit count toward the streak. **Brittany, Nov 28: yes, everyone's counts.**
- **Decision:** A "week" is Monday to Sunday in the bird owner's time zone (UTC if none is saved). The streak is the longest run ever, so a badge stays earned once earned. Daily check-in counts the daily check and the full health check alike.
- **Decision:** Sitter ready = any pet sit with a sitter link that includes the bird (a household member covering a sit isn't a sitter link). Plan ready = the bird page's "Ready" tag (every care-plan section done, walkthrough finished); the app works that out and tells the database, so the rule isn't written twice. **Brittany, Nov 28: a co-carer earning Plan ready when the plan shows Ready for them is fine.**
- **Decision:** Past activity: everything earned in the first 10 minutes after someone's badges for a bird are first worked out joins one "Here's what you've already earned" (two or more badges; one alone gets a "Badge earned" card). The window lets Plan ready, which the app reports once the plan has loaded, join the same celebration.
- **Decision:** Where things show: the launch celebration is a pop-up over the bird page (the mockup's frame 1 is the Flock's Today, which free users don't have); a new badge is the mockup's gold-bordered card at the top of the bird page; the badge itself is a "Badges · 3 of 4 earned" row with the earned art, at the end of the bird's record list. No celebrations on a bird marked as passed (the row stays). **Brittany, Nov 28: the pop-up is fine.**
- **Decision:** The switch is a care-app switch (`care_features.care_badges`, like the Today card), not a health switch: badges don't tell anyone anything about the bird's health.
- **Decision:** The Flock's Badges screen still shows only the Flock set. The mockup's frame 2 shows care badges above the Flock ones; since care badges are per bird, I left that for you (asked in the PR). **Brittany, Nov 28: keep the Flock badges separate.**

### 1.20f follow-up · Clip viewer comment link for co-carers (moved from #567, which was closed as superseded by #569)
- **Decision:** On a journey's clip viewer, someone in the bird's household who isn't a Flock member sees the "N comments" link only when that clip has comments. It opens the read-only thread from #569. There's no "Add a comment" link, Go button or report flag for them.
- **Why:** this was the one screen change in #567 that #569 didn't have. Without it, the clip viewer gives a co-carer no way to reach the comments #569 lets them read. #567's other differences weren't carried over: its wider household rule (no `journey_viewable` check) and its `canReport` prop on `CommentThread`.

### [#565](https://github.com/the-kya-project/perch-perfect-plan/pull/565) · 1.16 Rescue partner codes
- **Decision:** One redemption per account counts waiting and approved ones. A declined one doesn't use it up: the adopter sees why and can try again (say, after a typo in the bird's name).
- **Why:** the spec says "one redemption per adopter account"; a decline gives nothing, so it shouldn't lock someone out. Easy to make stricter: drop `'declined'`-is-free in `rescue_redemptions_one_per_account` and `rescue_find_code`.
- **Decision:** "Can't be combined with a founding spot" is enforced from the rescue side only: someone holding a founding spot (not forfeited) can't use a code, and an approval is refused if they've claimed a spot while waiting. The founding claim itself wasn't changed, so an adopter who's already approved could still claim a founding spot. Asked in the PR.
- **Why:** changing `claim_founding_spot()` would change a live, public flow; that's yours to decide.
- **Brittany's decision (Nov 26, 2026):** leave it. Claiming a founding spot stays open to someone already approved for a rescue code; `claim_founding_spot()` isn't changed.
- **Decision:** The six months queue behind a gift that has already started, and gifts that haven't started queue behind the six months (gift rows already treat every non-gift grant as first). A rescue membership is plan `comp`, source `rescue`, never a trial and never billed (`entitlements_rescue_shape`).
- **Why:** "overlaps never take time away", as for gifts. `private.place_grant` wasn't touched; rescue rows have their own `private.place_rescue_grant`, called first by `reschedule_pending_grants`.
- **Decision:** The use limit counts adoptions waiting and approved. Wrong, paused and full codes all get the same message. Ten wrong codes an hour per account, then a pause, like gift codes.
- **Decision:** The admin card adds a line the mockup doesn't have: "From {name}" (the adopter's name on their care account), so you can check the adoption with the rescue. No email address is shown.
- **Decision:** The "welcome message" is in the app: the code screen and the Join screen's card switch to the welcome once you approve. No email or push.
- **Why:** no automatic emails, and pushes are only for things that need action.
- **Decision:** Approvals happen on both `/admin/rescues` (as in the mockup) and `/admin/review` → Rescues (as in the spec). Chapter leads who can review don't see Rescues; it's admins only. `/admin/rescues` is reached from Flock settings, under "Review queue".
- **Decision:** No delete for a partner: pause it instead (adoptions point at it).

### [#569](https://github.com/the-kya-project/perch-perfect-plan/pull/569) · 1.20f Co-carers read comments on their bird's journeys
- **Decision:** "Household" means anyone with access to the bird (owner or co-carer), on journeys they may already view (`journey_viewable`, so only while journeys are on for them). A free account with no access to the bird gains nothing, and neither does a co-carer on someone else's bird.
- **Decision:** They read comment photos too (the comment's own photo is part of the comment). Commenters' profile photos stay Flock-only, as the `flock-avatars` bucket rules are, so a free co-carer sees each commenter's initials instead. Changing that would mean changing the bucket's read policy, which I left alone.
- **Decision:** Read-only on screen means no comment box, no reaction button, no Reply and no ··· menu or press-and-hold menu (so no Report or Block either). Reaction counts still show as plain text, as they already did for anyone who can't react.
- **Noticed, not changed:** today a free account can't reach any journey screen in the app (every journey page is under `/flock`, which is admins only while the Flock is closed, and sends non-members to the join step once it opens). So this is ready for when free journeys get their own way in; until then only the database and the test cover it.

### [#566](https://github.com/the-kya-project/perch-perfect-plan/pull/566) · Badge art (final art for 1.13a, stored for 1.13b)
- **Decision:** Your art replaces the whole round tile, not just the icon inside it. The lime circle and forest ring were dropped, since each design has its own frame. Earned badges show your color file; unearned ones show your gray file. Nothing is cropped, recolored or redrawn.
- **Decision:** Journey finisher shows the design for the level reached (1, 3 or 10). An unearned Journey finisher shows the gray level-1 design. Your gray versions of levels 3 and 10 (and of Steady scale 12/52 and Daily check-in 30) are stored but nothing shows them yet.
- **Decision:** Two sizes, resized from your 512px files: 192px for the circles (sharp at 3x on a phone) and 64px for the pills. Stored in `public/badges/<flock|care>/<earned|unearned>/`. They aren't added to the app's offline download, so free users' installs don't grow.
- **Decision:** The pill icon grew from 14px to 20px so the art can be read; the pill's height stays about the same (its top and bottom padding shrank by a pixel). The "Badge earned" card keeps its 52px badge.
- **Decision:** Each image's screen-reader text is the badge's name ("Journey finisher"), as you asked. On the Badges screen and in the celebrations the name is also written under the art, so a screen reader says it twice there.
- **Decision:** Your README suggests 72px on a collection screen. The Badges screen stays at 64px, as you asked in the prompt.
- **To change it:** file names and levels are `src/lib/badgeArt.ts`; how the art is drawn is `BadgeCircle` in `src/components/flock/BadgeParts.tsx`.
- **Brittany (Nov 28, 2026):** 1.13b is approved to start and is in "Ready to build" (overnight alone: yes, held for her). Its PR needs her approval, with before-and-after screenshots of what free users see.

### [#563](https://github.com/the-kya-project/perch-perfect-plan/pull/563) · 1.15a Kya's Crew on the payment screen
- **Brittany's decision (Nov 26, 2026):** the screens and wording are approved as written in "Copy that merged", including the lines marked "not in the mockup".
- **Brittany's decision (Nov 26, 2026):** founders whose founding price is still open keep their current screen, with no Crew option, for now.
- **Decision:** Crew shows only when both Crew prices (`STRIPE_PRICE_CREW_MONTHLY` and `_YEARLY`) are set in the deployment. Without them the card step is exactly what it was, including "Pick how you pay".
- **Decision:** Yearly (the Flock's) stays picked by default, as in the mockup's default.
- **Decision:** "Save $96" is worked out from the Stripe prices (twelve Crew months minus Crew yearly) and is left off if Crew yearly saves nothing. Crew yearly's big number is $444 ÷ 12, rounded to $37, as in the mockup.
- **Decision:** The card step after the free season gets the same Crew box (it uses the same tiles), with "Join Kya's Crew" on the button. No mockup shows that screen with Crew.
- **Decision:** Founders whose founding price is still open see their founding screen unchanged, with no Crew option, because no mockup shows Crew there. Checkout already gives a founder who picks Crew the Crew plan and leaves their claim alone. (Brittany confirmed this on Nov 26, 2026, above.)
- **Decision:** With Crew picked, the "How it works" charge line uses the existing app sentence ("…then monthly." / "…then once a year."), not the mockup's "then every month", so Flock and Crew read the same.
- **Decision:** Membership, "You're all set" and the plan row name the Crew plan ("Kya's Crew", "Crew yearly", "Crew monthly") and say 25%. Before this, a Crew member would have seen "Flock member", "Monthly" and "20%". These screens have no Crew mockup.

### [#562](https://github.com/the-kya-project/perch-perfect-plan/pull/562) · 1.20e Journeys redesign: tests and docs
- **Analytics events for the new design.** The spec says "update the Flock analytics events" without naming them. Chosen: `flock_journey_started` drops `milestone_count` and `already_count` and adds `from_member_skill` ("Start this skill"); a new `flock_journey_update_posted` with `big_moment` and `is_question`; `flock_journey_finished` now fires on both endings with `how` (`learned` or `happy_where_we_are`; it used to fire only when the last milestone finished a journey); `flock_journey_milestone_reached` is retired. No content is sent. Only admins send Flock events today. If the PostHog "Flock stickiness" dashboard uses the milestone event, that tile will go quiet.
- **One new check file** (`journeys_redesign_checks.sql`) for the three promises in the spec, instead of spreading them across the five existing files, so the guarantees read in one place. The five named files were already updated part by part (1.20a–d); this PR only refreshes their out-of-date comments.
- **The e2e skill fixture** keeps each skill's old milestones under `history_milestones` (only journeys started before the redesign use them, like the 2 in production), and a unit test fails if the fixture's text drifts from the 1.20a migration.
- **Noticed, not changed:** a free household member on someone's bird sees and posts on that bird's journeys but can't read the comments on them ("flock members only"), because comments are a Flock feature. That matches the rules as written. Say if co-carers should read them.
- **Brittany's decision (Nov 26, 2026):** free household co-carers should be able to read, but not write, comments on their own bird's journeys. Added to `docs/BACKLOG.md` as 1.20f.

### [#560](https://github.com/the-kya-project/perch-perfect-plan/pull/560) · 1.20d Diet conversion rework
- **Brittany's decision (Nov 25, 2026):** if a member logs no weigh-ins in the first week, the starting week stays unset, as it does today. No change.
- **Brittany's decision (Nov 25, 2026):** remove "For Flock members, this uses the bird's own baseline alerts." from the weight safeguard (done in the PR's migration, the e2e fixture and `journeys_flock_wording_checks.sql`). Keep "The template suggests a vet check before starting, especially for older birds or birds on an all-seed diet." as is.
- **Brittany's decision (Nov 25, 2026):** merge once every required check passes. The eclectus alert stays off (`diet_eclectus_alert`) until an avian vet approves it.
- **Decision:** The starting week is always the 7 days after the journey starts. The old "already" answer on milestone 1 (the week *before* the start) and reaching milestone 1 early no longer move it. Production has no Diet conversion journey (checked read-only), so no real journey changes. The 7 days is in `DIET_STARTING_WEEK_DAYS` (draft) rather than a new `journey_settings` column, because the item said to leave every setting unchanged.
- **Decision:** "Set" means the week is over and had at least one weigh-in at the bird's usual time, or a vet-confirmed resume re-based it. A week with no weigh-ins leaves the starting weight unset, exactly as before: no weight rules apply, the card keeps saying "Weigh [Bird] every day this first week…", and "Weigh [Bird] today" keeps showing. It doesn't start a fresh week. (Brittany answered on Nov 25, 2026, above: no change.)
- **Decision:** The vet reminder card shows once the starting weight is set. Before this, new journeys had no milestones, so the reminder ("from milestone 2") could never show at all.
- **Decision:** The eclectus alert is on the vet card's screen, directly above the card, not on a screen of its own. That way it needs no new "Continue" button or copy. It shows for any species name containing "eclectus" (`ECLECTUS_PATTERN`, draft). It sits behind a new health switch, `diet_eclectus_alert`, which starts off. The app asks for that switch only on Diet conversion for an eclectus.
- **Decision:** Two other safeguard lines are still out of date, and I left them alone for your call (Brittany answered on Nov 25, 2026, above: remove the first, keep the second): "For Flock members, this uses the bird's own baseline alerts." (the weight safeguard is the same for everyone, and doesn't use the weight baseline), and "The template suggests a vet check before starting…" (that's the vet card now).
- **Decision:** CLAUDE.md's diet lines were brought in step (starting week, reminder, eclectus switch, the finish). The full Journeys rewrite is still 1.20e's.

### [#559](https://github.com/the-kya-project/perch-perfect-plan/pull/559) · 1.20c Member skills
- **Decision:** A member skill is a custom journey shared with the community that has at least one update the reviewers haven't hidden (`private.journey_is_member_skill`). It's findable through `journey_viewable`, so blocks, a lapsed membership and "Just me" leave it out, and your own bird's journeys never show in your own search.
- **Decision:** "Member-supplied journey" shows on every custom journey seen from outside its bird's household: the journey page (with the line, at the top), Journeys tab cards, Today's big-moment and "learned it" cards, the "Skills from the Flock" list and the member skill's setup. Today's followed rings are too small for it and don't have it. Your own copy of someone's skill isn't labeled for you.
- **Decision:** The line reads "A member shared this skill. It hasn't been reviewed by The Kya Project." It's on the journey page, at the top of "Skills from the Flock" and on the member skill's setup. Cards carry only the label.
- **Decision:** "Skills from the Flock" is a button under "Your own skill" on Pick a skill (members only). It opens a list with a search box, newest activity first, up to 30. Tapping one opens the setup screen (`?from=<journey>`): the note, the skill's description and the three safety lines every skill shares, "See [bird]'s journey", "Report this skill", then how often and who sees it, and "Start this skill". It asks which bird only when the member has more than one and came from the journey page.
- **Decision:** "Start this skill" copies the name and description into a new journey of your own (through `journey_start`, so the usual rules apply) and records where it came from. Starting it again for the same bird, while the first copy is going, opens that copy. The copy keeps its own text when the source changes, disappears or is blocked; "Started from [bird]'s journey" shows only while you can still see the source.
- **Decision:** Reports on a member skill use subject type `journey` (the skill's name and description) in `flock_reports`, `flock_moderation` and `flock_notifications`. `flock_report`, `flock_resolve_report`, `flock_subject_visible`, `flock_subject_owner`, the review queue ("Report · member skill") and the notifications list were patched from their live definitions to know it. Only custom community journeys can be reported this way; template journeys can't. At the report threshold, or once removed, the whole journey leaves the community (`journey_viewable`) and stays for its household, the same rule reported posts follow. Removed member skills are kept, not purged after 180 days, the same as removed journey updates.
- **Decision:** "Your own skill": a name (60) and an optional description (500, with a counter), no steps. When the name matches one of the 14 (ignoring case, spaces and punctuation, or the slug, e.g. "step-up"), it suggests "Start [skill] instead", which opens that skill's setup. It doesn't block starting your own.
- **Decision:** Starting a member skill is counted as `flock_journey_started` with `template: "custom"`, like any custom journey. No new analytics keys; 1.20e updates the events.
- **Decision:** The CLAUDE.md Journeys section isn't rewritten here; 1.20e does it with the rest of the docs.

### [#554](https://github.com/the-kya-project/perch-perfect-plan/pull/554) · 1.20b Journeys redesign: screens
- **Decision:** "[Bird] learned it!" asks once before finishing (a small sheet: "Finish the journey" / "Not yet"), because finishing can't be undone from the app. "We're happy where we are" stays in the journey's menu, now through `journey_finish`.
- **Decision:** Today's "learned it" cards have no reactions or comments: a finish has no update to hang them on. They open the journey. Big-moment cards react and comment on the update itself (`journey_update`), like the story viewer.
- **Decision:** Today's journey cards and rings still come only from journeys you follow, as the milestone cards did.
- **Decision:** "Ask the Flock" shows only when the caption has a "?" (that's what makes it a question). On a private journey a member's "Ask the Flock" opens the existing "Who sees it?" sheet to share the journey; it doesn't share on its own.
- **Decision:** The "This was a big moment" switch sits under the caption; after a big moment the post sheet offers "Make a share card" (the 1.7 card, now made from that update: `?kind=moment&u=`).
- **Decision:** Setup no longer asks for a day-one clip (the spec: setup asks only which bird, how often and who sees it). Day one vs. now compares the first clip posted with the latest, as it already did when there was no day-one clip.
- **Decision:** The bird is picked before the skill (as before), so setup shows "for [Bird]" instead of asking again.
- **Decision:** The Journeys tab keeps its four chips (For you, Following, Tricks, Basics) inside "From the Flock". "Basics" still means the seven skills stored as free; worth renaming or dropping in 1.20e.
- **Decision:** Free accounts never call the community reads on a skill page (no tips, no other journeys): "How others did it" is one row that opens the sheet.
- **Decision:** "Your own skill" keeps today's name-and-steps screen for now (the database ignores the steps since 1.20a). 1.20c replaces it with a name and description. "Skills from the Flock" and member skills in "From the Flock" are 1.20c too.
- **Decision:** Diet conversion's screens are left as they are for 1.20d, apart from what every journey lost: the "How to make it work" list (its tips are empty since 1.20a) and the step bar. Its weight card, vet card and reminder, weigh-in reminder, pause banner and disclaimer are unchanged; the vet reminder still reads milestone 2 until 1.20d. A weight pause hides "is on the new diet".
- **Decision:** A bird that has passed: its journeys open read-only (no posting, no finishing, no menu).
- **Decision:** The milestone celebration screen (`/flock/journeys/<id>/milestone/<n>`) is gone. Old milestone comment links still open (`/flock/comments/journey_milestone/…`).
- **Decision:** A skill's video plays through a new server function (`getSkillVideo`) that reads the template as the member and signs the Cloudflare clip for an hour; there are no videos yet, so nothing shows.
- **Decision:** The vet nudge's phrases reach free accounts through a new `journey_vet_sign_tiers()` (journeys only); `flock_vet_sign_tiers()` stays Flock-only. Journey updates have no "vet nudged" column, so posting anyway isn't recorded.
- **Decision:** Journey challenges: finishing already meant "the journey ended as learned it by the end day" (`flock_challenge_done`), so only the progress counts changed (`flock_challenge_rows` returns 0 milestones for a journey challenge, patched from its live definition).
- **Decision:** Buddy pods (#548, merged during this run) still count milestones for a pod member's progress ("N of M") and as one way to count someone active. Their "Pair me with buddies" box stays on the new setup screen as it was, and the pod card stays at the top of the journey page. New journeys have no milestones, so pods would show no step progress; that isn't changed here (for 1.20e, or a pods follow-up).

### 1.15a Kya's Crew option on the payment screen · Brittany's decision, Nov 25, 2026
- **Decided:** with the mockup approved, 1.15a moves from "Needs Brittany before work starts" to "Ready to build" (after 1.20 in the list). It's still built to a held PR for her, because it's payments.

### 1.15a Kya's Crew option on the payment screen · Brittany's decisions, Nov 24, 2026
- **Approved:** the "Kya's Crew payment option" mockup from Nov 23, 2026: the card step with Kya's Crew and its benefits next to Monthly and Yearly, and the Crew yearly selected state. Saved as `docs/flock/mockups/billing/CrewCardStep.dc.html` and `CrewCardStepYearlySelected.dc.html`. 1.15a is now "Overnight alone: yes (built to a held PR)".
- **Decided (Brittany, Nov 24, 2026):** the mockup's two rescue-adopter lines ("You sponsor six free months in the Flock for a family who just adopted a rescue parrot" and "Six free months in the Flock for a new rescue adopter, from you") both become "Crew memberships help support free Flock access for rescue adopters", matching #551's legal draft. The saved mockup already shows it.

### [#548](https://github.com/the-kya-project/perch-perfect-plan/pull/548) · 1.11 Buddy pods
- **Decision:** A pod's posts are Flock posts in a new `pod` space (`flock_posts.pod_id`), so reactions, comments, replies, reports, review, blocks, photos, deletion and the 180-day hold all work as they do for posts. They show only in the pod, never on Today. This needs small changes to two existing Flock functions (post visibility and Today's feed) and the posts table's space check.
- **Decision:** Placement: a new waiter first joins an open pod on the same journey with room (under 6), their own chapter's pod first. Otherwise a new pod forms as soon as 3 compatible people are waiting: from the member's chapter when 3 there are waiting, else from everyone waiting (chapter first, then oldest). So pods start at 3 and fill toward 6. The spec doesn't say whether latecomers join an existing pod or wait for a new one.
- **Decision:** "Same journey" means the same journey template. Custom journeys ("Write your own") don't offer buddies.
- **Decision:** The 2-pod limit counts open pods and waitlist places. At the limit, the setup screen's box is grayed out with "You're in two buddy pods already, the most at once."
- **Decision:** A "Just me" journey can still join a pod. Buddies see the member's name and photo, and that they're on the journey, but no progress ("Progress kept private"). When Just me is picked with the box ticked, the setup screen says so. A bird's name shows only when the bird is shown in the Community (or to its household).
- **Decision:** Blocked members are left out of a pod's member list and count for each other, and blocks stop both automatic placement and an admin's Move.
- **Decision:** The 3-week rule: "active" means still in the pod and, in the last 21 days, joined, posted or commented in the pod, or (journey pods) posted a journey update or reached a milestone. A pod at least 3 weeks old with fewer than 2 active members is dissolved by the hourly job. Unfinished members of a journey pod see "Your buddy pod has closed" with "Find new buddies" on their journey page.
- **Decision:** "Finished" means the journey's status is Finished. "Happy where we are" counts as still on the journey, so it doesn't close the pod on its own; the 3-week rule covers a pod that goes quiet.
- **Decision:** The weekly card shows on the pod page until you post in the pod that week (Monday to Sunday, Eastern time). There's no Today card or notification for it.
- **Decision:** Ended pods (closed or dissolved) stay readable to the members who were in them but take no new posts.
- **Decision:** Admins move a member only to another open pod on the same journey, with room. Dissolving asks first. Admins don't read pod posts from the admin screen; reports reach the review queue as usual.
- **Decision:** Where pods are reached: a card at the top of your own journey (waiting, "Your buddy pod", or the new-pod offer), and a "Buddy pods" row in Flock settings listing your pods and waits. Admins get "Manage pods" on that list. The Privacy screen gains a line for pods.
- **Decision:** No analytics events for pods; the spec doesn't ask for any.
- **Brittany (Nov 24, 2026):** readings approved, except 'happy where we are' now counts as finished; no 'Keep going together?' or buddy groups, a pod just closes when everyone has finished or left; progress bar dropped for a status label; activity counts finishing instead of a milestone. Built in [#557](https://github.com/the-kya-project/perch-perfect-plan/pull/557).
- **Decision (#557):** `flock_pods.kind` stays as a column that only takes `journey`, rather than being dropped, so `flock_my_pods` and `admin_pods` keep their shape. A pod that was asking or running as a group when the migration runs is closed (a former group becomes an ended journey pod its members can still read).
- **Decision (#557):** "Working on it" pill uses the app's pale green (`K.paleGreen`); "Happy where we are" uses the pale amber (`K.amberBg`), the closest pale sunflower in the palette, both with forest text.
- **To change it:** the rules are in `20261124235900_flock_pods_no_groups.sql` (replacing those in `20261124070000_flock_buddy_pods.sql`) (placement `private.flock_pod_place`, the job `private.flock_pods_tick`); the words are in `src/components/flock/PodParts.tsx`.

### [#552](https://github.com/the-kya-project/perch-perfect-plan/pull/552) · 1.20a Journeys redesign: data and migration
- **Approved (Brittany, Nov 24, 2026):** she asked for #552 to be brought up to date and merged, which approves the migration. The template text's copy read stays open under "Copy that merged".
- **Decision:** "All 14 startable by everyone" is done in `journey_start` (it no longer checks the stored tier), not by changing any row. `journey_templates.tier` keeps its seven 'premium' values and `journey_limits` is unchanged, so `journey_my_access` still says `can_use_premium` is false for free accounts until 1.20b removes the locks from the screens.
- **Decision:** `journey_start` and `journey_post_update` keep their old arguments so today's screens keep working until 1.20b: `p_custom_milestones` and `p_already` are accepted and ignored, and the new `p_custom_description` (journey_start) and `p_big_moment` (post update) come last with defaults. The old signatures were dropped and recreated with the new argument, so there's one of each.
- **Decision:** `journey_reach_milestone` is kept but never finishes a journey any more ("replace … the milestone-based finish"). It only marks a milestone on journeys that still have milestone rows (the two production journeys). Dropping it is left for 1.20b/1.20e, once no screen calls it.
- **Decision:** `journey_finish(journey, 'learned' | 'happy_where_we_are')`: "learned" works from active or a pause the member chose; a weight pause refuses it ("confirm you've called your avian vet first", as resuming does). "We're happy where we are" works from active or any pause, as `journey_set_status` already allowed, and clears the pause. Both refuse a finished journey and a bird that has passed. Diet conversion's "learned" adds no known skill (spec "Screens" 6).
- **Decision:** The source journey column only takes a custom journey (a check), and clears when the source is deleted. Nothing fills it yet: "Start this skill" is 1.20c, so `journey_start` doesn't take a source in this part. A description is only for your own skill (refused on a template journey), up to 500 characters.
- **Decision:** Template text is rewritten only on templates still marked draft, so anything you've approved since is left as it is. Wing touch's safety paragraph is split into three lines, one per sentence, like nail trims'. `safeguards` (diet conversion's "Safeguards built into this journey"), `done_when`, `suggested_first` and `typical_length` are left in place, unused; diet conversion's safeguards still mention "every step", for 1.20d to settle.
- **Decision:** Diet conversion's second safety line uses the spec's words ("Some birds refuse new food so firmly…"); the stored tip said "Some birds will refuse…".
- **Decision:** The skill video is `journey_templates.video_ref`, a "cfstream:<uid>" reference like journey clips, set with `admin_update_journey_template('recall', '{"video_ref": "cfstream:…"}')`. Signing it for viewers comes with the skill page in 1.20b.
- **Decision:** CLAUDE.md's Journeys section isn't rewritten here; 1.20e does that when the build lands.
- **Decision:** Challenges (#547, merged during this run) count a journey challenge's progress from milestone rows. This PR doesn't change that, so a journey started after it merges shows no milestone progress in a challenge until 1.20b follows your note (finished = the journey ends with "learned it" before the end date). `journey_finish(…, 'learned')` sets status `finished`, which is what that rule reads.

### [#543](https://github.com/the-kya-project/perch-perfect-plan/pull/543) · 1.17 Promo codes · Brittany's decisions, Nov 24, 2026
- **Approved:** the worked examples match what she meant, and the webhook may remove discounts from founding memberships. Merged switched off once every required check passed.
- **Before billing opens:** two test checkouts during a test free season (one "20% off for 3 months" code, one "once" code) to see whether Stripe counts the months from the card being added or from the first charge. In the "Before billing opens" checklist in `docs/BACKLOG.md`.
- **Decision (merging `main`):** the code field stays on the subscription Checkout only. The save-the-card Checkout from #533 (the free season's last 49 hours) can't take a code, because Stripe allows none in setup mode, and the subscription the webhook starts from it has no discount. Crew plans get the field and the founding price doesn't; `npm run test:billing` pins both.

### [#533](https://github.com/the-kya-project/perch-perfect-plan/pull/533) · 1.14a Card step and checkout design · Brittany's decisions, Nov 24, 2026
- **Approved:** the screens and the Dutch. Merged switched off (`BILLING_ENABLED` off), the same way #525 did, once every required check passed.
- **Before billing opens:** the founder release job, the test-mode Customer Portal setup, two test checkouts (one normal, one in the free season's last 49 hours) and a native speaker's read of the Dutch are a checklist in `docs/BACKLOG.md` ("Before billing opens").
- **Decision (merging `main`):** the checkout now accepts #535's Crew choices (`CHECKOUT_CHOICES`) along with the locale, and keeps #533's branded Checkout and notes. The card step still offers only the Flock plans (Crew on it is 1.15a).
- **Decision:** the save-the-card note now says "a year" for `crew_annual` as well as `annual`. Before, a yearly Crew plan would have read "a month". No wording changed.

### [#547](https://github.com/the-kya-project/perch-perfect-plan/pull/547) · 1.10 Challenges · Brittany's decisions, Nov 24, 2026
- **Screens and copy:** the screens the mockup didn't show (joining, "You finished!", a closed challenge with its wrap-up, the admin list and the admin screen for a started challenge) are approved as built, and the copy is approved as written.
- **Clips:** no short clips for now. Entries stay a few sentences plus up to four photos. Clip entries later are backlog item 1.10a (under "Later").
- **Text required:** an entry still needs a few words even when it has a photo.
- **Journey challenges:** they stay. When the journeys redesign (1.20b) lands, they move to the new design with no milestone progress, and a journey challenge counts as finished when its journey ends with "learned it" before the end date. Noted in `docs/BACKLOG.md` under 1.20b.
- **Migration and merge:** migration approved; merged once every required check passed on the latest commit.

### [#547](https://github.com/the-kya-project/perch-perfect-plan/pull/547) · 1.10 Challenges
- **Decision:** Entries are Flock posts in a new `challenge` space, tied to their challenge. That way reactions, comments, reports, review, blocks, photos, deletion and the 180-day hold all work exactly as they do for posts. Entries show only in their challenge's feed, never in Today's.
- **Decision:** Start and end are days in Eastern time (the Flock's day, like Today's idea), and both days count. A challenge opens at the start of its first day and closes after its last. Members don't see a scheduled challenge until it starts, and "Move back to draft" works only before then.
- **Decision:** "One active challenge at a time Flock-wide, plus at most one per chapter": scheduling refuses a challenge whose days overlap another scheduled one for the same group. A Flock-wide and a chapter challenge can overlap. Once a challenge has started, it can't be edited, unscheduled or deleted, so members' progress never changes under them.
- **Decision:** Diet conversion, and every template in the food category, can't be a challenge's journey. The admin form doesn't list them, and the database refuses them.
- **Decision:** A journey challenge doesn't start the journey by itself. Joining picks the bird; if that bird has no journey on the template yet, the member goes to the usual journey setup (clip, rhythm, who sees it). Progress is that journey's milestones. It counts as finished when that journey finishes between joining and the end day. A journey that's already underway counts.
- **Decision:** Standalone progress is one entry per prompt, in any order. "Post today's entry" always offers the first prompt not done yet, matching the mockup's checklist. Deleting an entry un-ticks its prompt, but a Challenge champ badge already earned stays.
- **Decision:** Permission to feature is a switch, off by default, asked when joining and changeable later on the challenge page. Turning it off takes the member's entries out of the pin and the wrap-up at once. A pinned entry also needs that permission, since pinning features it.
- **Decision:** On a profile, Challenge champ shows only when it was earned in a way others may see. A journey challenge counts there only if its journey is shared with the community, as with Journey finisher and Trick star. Without that cap, a challenge badge earned only through a "Just me" journey would show on the profile.
- **Decision:** Joined members show as up to four faces (name and photo only, blocked people left out) plus a count, as in the mockup. Nobody is ranked or listed by progress.
- **Decision:** The admin list is linked from "Manage challenges" on the Journeys tab (admins only), and from "Manage this challenge" on a challenge page. Votes use the same pattern on Do good.
- **Decision:** No analytics events for challenges. The spec doesn't ask for any, and adding them means changing the shared event list.
- **To change it:** the rules are in `20261124033000_flock_challenges.sql` (`private.flock_challenge_*`); the words are in `src/components/flock/ChallengeParts.tsx` and the two `flock.challenges.$challengeId` routes; the admin form is `src/routes/_authenticated/admin.challenges.$challengeId.tsx`.

### [#549](https://github.com/the-kya-project/perch-perfect-plan/pull/549) · D1.2 Weight baseline on the weight page, in shadow mode
- **Decision:** The top tier is now called `shifted` everywhere in code, the shadow log and the replay report (it was `call_vet_today`), so "Call your vet today" isn't used as a label anywhere, as you decided. The replay report's line now reads "Weight has shifted (top level)".
- **Decision:** While a bird is still learning, only the hard alert (the fixed 10%, against the month before) and the sudden drop can fire. That's how I read "while a bird is still learning, the fixed draft values apply". The fixed 2.5% / 5% / 10% stay in the rules file for that reading. Once learned, the hard alert uses the same personal level as the top tier.
- **Decision:** Each level is worked out from the wobble rounded to two decimals (e.g. 1.48% → 2.96%), so every shadow-log row's levels follow exactly from its own `wobble_pct`.
- **Decision:** "A re-weigh counts within 10 days" also moves the hard alert's comparison window while still learning. It now uses the weigh-ins from 30 to 10 days before, where it was 30 to 3. A bird with under 10 days of history gets no hard alert yet, but the sudden drop still covers it.
- **Decision:** The sudden drop is confirmed when the weigh-in before was low against its own comparison (the median of up to 3 earlier ones from the 7 days before it), it was within 3 days, and the new one is low against that same comparison. So the comparison is always from before the drop started. It's reported "about X% lighter than a few days ago" against that comparison.
- **Decision:** The shadow log runs hourly (`weight-baseline-shadow-hourly`, at :47, production only, like the other hooks). It reads saved weigh-ins rather than hooking into each save, so it covers every way a weight is logged (the weight page, the daily check, a sitter's check, the care plan) and can't slow down or block one. It picks up weigh-ins logged in the last 14 days that it hasn't logged yet. Each row is what the baseline said as of that weigh-in's own time. An edited weigh-in keeps its first row. A deleted weigh-in's row stays. Deleting the bird removes them all. `rules_version` is a fingerprint of the rule values, so rows from before and after a change can be told apart.
- **Decision:** The ideal weight range is its own table (`bird_ideal_weights`), not new columns on `birds`, so the care plan and the sitter page never load it. The owner reads and writes it, and the household can read it (their weight page applies the same quieting). Its field sits on the weight page, owner only, behind the same switch, as "Ideal weight range (optional)" with a From / To pair. It's not in the care plan's Health step, so it can't be mistaken for the "Healthy range" sitters see. There's no mockup for it.
- **Decision:** The weight page shows at most one alert card, most serious first: a confirmed sudden drop, weight has shifted, the hard alert, a sudden drop's "weigh again", a tier's "weigh again", keep an eye on this, then worth watching. The card sits above the chart, with the usual range below it. The celebration shows once per bird per device (remembered in the browser).
- **Decision:** No Dutch for the new lines yet. Dutch readers see the English. Health wording waits for the vet review anyway.
- **Draft wording (all new, draft, pending vet review; your three lines are used word for word):**
  - "Weight dropped quickly" / "A second weigh-in shows the same change: [Bird] is about [X]% lighter than a few days ago. This is a big change in a short time. Remember, birds are excellent at hiding illness. Take note of how [Bird] is eating and acting today." (yours)
  - "Weight has shifted" / "We've noticed [Bird]'s weight has shifted. [Bird] is about [X]% below usual. Have you noticed any changes in eating or energy? It can help to notice whether [Bird] is eating less, quieter than usual, or fluffed up." (yours)
  - Hard alert while still learning, same title: "We've noticed [Bird]'s weight has shifted. [Bird] is about [X]% below the last few weeks. Have you noticed …" (yours, with "below the last few weeks", since there's no "usual" yet)
  - "Weigh again" / "[Bird]'s weight is about [X]% lower than the last few days. Weigh [Bird] again to check the reading." (yours)
  - "Weigh again" / "This weigh-in is lower than usual for [Bird]. Weigh [Bird] again to check the reading."
  - "Keep an eye on this" / "[Bird] has been about [X]% below usual for a while. Take note of how [Bird] is eating and acting over the next few days."
  - "Worth watching" / "[Bird] is about [X]% below usual. Keep weighing as you normally do."
  - "We've learned [Bird]'s usual weight" / "Thanks for weighing [Bird] so regularly. From now on, each weigh-in is compared with what's usual for [Bird]." / "Got it"
  - "Usual weight" / "[Bird] usually weighs [low]–[high] g." (also "Before a meal, …" and "After a meal, …")
  - "Still learning" / "We're still learning [Bird]'s usual weight: [n] of 7 weigh-ins so far, over at least 14 days." (also before / after a meal)
  - "Ideal weight range (optional)" / "Private to you. It isn't shown to sitters or anywhere else." / "From (g)" / "To (g)" / "Save" / "Remove" / "Cancel" / "Add" / "Saved." / "Removed." / "Couldn't save the range." / "Enter two weights between 1 and 5000 grams, the lower one first."
- **To change it:** values in `WEIGHT_BASELINE_RULES` (`src/lib/healthRules.ts`); wording under `weightBaseline.` in `src/locales/en.jsonc`; the card order in `baselineCard` (`src/lib/weightBaseline.ts`).

### D1.2 Weight baseline shadow mode · Brittany's decisions after the replay, Nov 23, 2026
- **Decision (Brittany's):** She read the D1.1 replay. The shadow log covers every bird, the typed normal weight never replaces the learned one, and alerts use each bird's own range with limits. A separate sudden-drop alert (10%, or 7% under 100 g) always applies. Owners can enter an optional ideal weight range, which quietly decides whether the two lower alerts show and is never presented as a goal. Weight alerts stay observational and never tell an owner to go to or call the vet. The full rules and draft lines are under D1.2 in `docs/BACKLOG.md`.
- **Why:** a fixed percent treats birds with very different natural swings alike, the draft timing missed sustained drops in owners who weigh every few days, a learned "usual" can be heavier than a bird's healthiest weight, and a big overnight loss from a high weight wouldn't have alerted at all. Kya & Co. is a health app, so the ideal weight informs alerts without turning into a weight-loss or weight-gain goal.
- **For the vet review:** the personal-range multiples and limits, the 3.5% "Worth watching" ceiling, the sudden-drop levels with the 100 g cutoff and 7-day comparison, which alerts the ideal range may quiet, and whether observational wording is enough for a confirmed sudden loss.
- **To change it:** the D1.2 entry in `docs/BACKLOG.md` before it's built, then `WEIGHT_BASELINE_RULES` in `src/lib/healthRules.ts`.

### [#546](https://github.com/the-kya-project/perch-perfect-plan/pull/546) · 1.13a Badges: the Flock set
- **Decision:** Badges are worked out when a member opens Today, Flock settings or the Badges screen (`flock_my_badges`), not by triggers on every table. So "the moment it's earned" means the next time they open the Flock, usually seconds later. It keeps the badge rules in one function and leaves the posts, journeys, votes and places code untouched.
- **Decision:** "Past activity counts": the first time a member's badges are worked out, everything their history earned is recorded together, and Today shows one "Here's what you've already earned" when that's two or more. With just one (a newcomer who's just finished their profile), it's the small "Badge earned" card instead, since "already earned" would read oddly.
- **Decision:** The launch celebration is a centered card over Today (a dialog), as the mockup shows it filling the screen. Each later badge is its own "Badge earned" card at the top of Today, styled like the mockup's care-app card (screen 3), with "See all badges" and "Got it". Opening the Badges screen counts as seeing them all.
- **Decision:** The Badges screen shows only the Flock set for now ("x of 6 earned"); the mockup's "Care badges" section arrives with 1.13b (approved to start, Brittany, Nov 28, 2026). Founder and Chapter lead stay as they were and aren't counted in the six. The how-to-earn line shows for the badge tapped; it starts on the first one not earned yet, as the mockup shows Trick star.
- **Decision:** On a profile, badges are small lime pills with the icon and name (and Journey finisher's level), next to the existing Founder and Chapter lead pills. The mockup doesn't show a profile.
- **Decision:** "Members can hide badges from their Flock profile in settings": a "Show my badges on my profile." switch on Edit profile, on by default, below the founding members switch and built the same way. Hidden means hidden from everyone, your own profile view included; your Badges screen always shows them.
- **Decision:** "A badge earned only through 'Just me' journeys ... never to anyone outside their household": a profile counts only community journeys for Journey finisher and Trick star, worked out fresh each time, so the level shown can be lower than your own (3 finished, 1 shared: "1 journey"). It's stricter than the spec, which would let the bird's co-carers see it: a profile shows the same thing to everyone.
- **Decision:** Journey finisher counts journeys the member started (`created_by`) and finished, templates and custom ones alike. A co-carer's finished journey on a shared bird counts for whoever started it.
- **Decision:** Good neighbor counts a Do good post that's live after review, or a place the member suggested that someone else approved. A chapter lead adding a listing directly doesn't count.
- **Decision:** Voice of the Flock counts a ballot in any vote, founders-only ones included, since they're on Do good too.
- **Decision:** Challenge champ shows in gray with "complete a Flock challenge" and nothing awards it; 1.10 adds the rule to `private.flock_badge_levels`.
- **Decision:** Once earned, a badge stays earned, even if the post is later removed or the vote deleted. A higher Journey finisher level replaces the lower one and is celebrated again.
- **Decision:** No analytics event for badges; the spec doesn't ask for one.
- **To change it:** the rules are `private.flock_badge_levels` (`20261124013000_flock_badges.sql`); the words and which celebration shows are `src/lib/flockBadges.ts`; the screens are `src/components/flock/BadgeParts.tsx` and `src/routes/_authenticated/flock.you.badges.tsx`.

### [#544](https://github.com/the-kya-project/perch-perfect-plan/pull/544) · 1.7 Instagram share cards for journeys
- **Decision:** Only the bird's household can make a card, for any journey, community ones included. The spec only rules out other people's "Just me" journeys, but a card of someone else's bird posted to Instagram felt like it needed the owner's say. The server checks this too for day one vs. now.
- **Decision:** A finished journey's "Make a share card" sits on the journey page once it's finished, not on the "Journey complete" screen. Leaving that screen would lose a half-written tip for the next person, and "Finish" lands on the journey page anyway. The mockup has no finished screen.
- **Decision:** On the milestone celebration, "Make a share card" is the sunflower button and "Share with the community" became the white one under it, as in the mockup. Its wording stays "Share with the community" rather than the mockup's "Post to the Flock", since this item doesn't cover that button.
- **Decision:** The card adds the date reached ("Reached Nov 22", "Finished Nov 22") under the title, which the spec asks for and the mockup's sample card leaves out. The member's name, when added, is "From [name]" above the Kya & Co. mark. Day one vs. now shows the date under each photo, as in the mockup.
- **Decision:** Day one vs. now uses a still from each clip (Cloudflare's thumbnail, fetched on the server), since its "photos" are clips. It opens in story size, as in the mockup; the others open as a post.
- **Decision:** The card's text is drawn in DM Sans and Newsreader, the app's fonts, rather than the Moments card's system font, to match the mockup. It's the Moments card's approach (a canvas PNG, the same share-or-download code) in the Flock's forest and lime.
- **To change it:** `src/lib/journeyCard.ts` (layout, who may make one) and `src/routes/_authenticated/flock.journeys.$journeyId.card.tsx` (wording).

### [#529](https://github.com/the-kya-project/perch-perfect-plan/pull/529) · 1.8 Do good voting: approved mockups
- **Decision (Brittany's):** Founders-only votes keep plain results: each choice's percentage and the top choice, with no donation or 10% wording. All-member votes share the donation. This replaces the earlier #529 notes below about a winner, changing a vote and the 10-vote minimum.
- **Decision:** Rounding uses largest remainder, so shares always total exactly 100%. Leftover points go to the largest remainder, then more votes, then the earlier choice. With no votes and three choices, that's 34 / 33 / 33.
- **Decision:** A member who has voted sees "See your vote" on the open card, which opens the thank-you screen. The mockups don't show this card state.
- **Decision:** Logos show whole on a white tile and are never cropped. A transparent logo is flattened onto white, because JPEG would turn it black.
- **Worth knowing:** With results showing at any size, a very small vote can reveal how someone voted. If two people vote and the result is 100% / 0%, each can work out the other's choice. Ballots themselves stay private.
- **To change it:** `private.flock_vote_guaranteed_pct()`, `private.flock_vote_shares()` and `isDonationVote` in `src/lib/flockVotes.ts`.
Judgment calls a run made on its own, even small ones: a name, an order, a default, how an unclear spec was read.

Format:

```
### <PR link> · <item ID> <item title>
- **Decision:** <what was decided>
- **Why:** <the reason, in plain language>
- **To change it:** <what would need to change>
```

### [#591](https://github.com/the-kya-project/perch-perfect-plan/pull/591) · Flagging
- **No "Reply" in the options sheet,** matching mockup 04. Comments keep their inline Reply link; posts have their Comment button.
- **No combined "Block and report".** The mockup has Flag and Block as separate rows; flagging and blocking are each one tap from the sheet.
- **"Back to the Feed" only on the feed.** Mockup 06 shows it from the feed; on a post page, a comment, a journey update or a member skill the thank-you's button says "Done", since there's no feed to go back to.
- **Reason values:** `harmful` and `care_standards` are new; "Spam or selling" and "Something else" reuse `spam` and `other`. The old `unkind` and `unsafe` stay valid for existing flags (no row changed) and keep their names in the review queue.
- **"Something else" doesn't require a note,** since the mockup calls the note optional; its line asks for one.
- **Harmful flags aren't reviewed any differently by the system.** The "within 24 hours" line describes the Kya team's promise in the guidelines; the queue and the hiding threshold are unchanged.

### [#584](https://github.com/the-kya-project/perch-perfect-plan/pull/584) · Community guidelines walk-through
- **One agreement (your call, Nov 28):** the join step's "I agree to the community guidelines" checkbox is retired. The walk-through's record is the only guidelines agreement and `current_guidelines_version()` the only version to bump. The join step keeps its chapter and "I'm 18 or older" (still `flock_agree()`, whose version "2026-12" is now frozen), and `flock_join()` needs both that record and the walk-through agreement (`20261128210000_flock_join_uses_walkthrough.sql`).
- **Posting is blocked by a trigger, not an INSERT policy.** App users have no write grant on posts, comments or journey updates; they write through SECURITY DEFINER functions that RLS never sees, so an INSERT policy would block nothing. A BEFORE INSERT trigger on `flock_posts` (every space, pod posts and challenge entries), `flock_comments` and `journey_updates` blocks every path instead. Sharing a journey with the Flock (`journeys.visibility` → community) needs it too, or updates posted while it was "Just me" would reach the Flock unagreed.
- **"Just me" journeys and free co-carers are never checked,** so the care app's journeys work exactly as before for anyone outside the Flock. A household co-carer who isn't a Flock member can still post to a journey its owner shared (they can't agree: the Flock is closed to them).
- **Admins see the walk-through too** (once, at version 1), since they're members. The server, SQL editor, seeds and scheduled jobs aren't blocked.
- **Events are named `flock_walkthrough_viewed` (`step`) and `flock_guidelines_agreed` (`version`),** with the `flock_` prefix every Flock event has, so the "Flock stickiness" dashboard and its `internal` filter pick them up. Like every Flock event, they send only for members, admins and people whose membership starts on opening day; someone with no membership at all sends nothing.
- **Screen 1 has a close button** (your call, Nov 28): an × where screens 2 and 3 have Back; closing, the system Back and Escape all return to Home.
- **Mockup vs. prompt:** section headings on screen 1 follow the mockup (no full stop: "Bridging research and life with birds", "What we advocate for", "Most importantly, we're building a bigger table"); the prompt wrote them with one.
- **Before the migration reaches a database** (a preview on staging before merge), the app finds no agreement function and lets people through as before, rather than showing a button that can't save. The database then has no rule to enforce either; production gets both within a minute of merging.
- **"Learn together" in "How the Flock works"** stays as written for now; backlog CR1 renames the space "Flock talk" and updates that line (`flock.rules.works.spaces` in `content.ts`) when it lands.
- **Dutch:** the walk-through and the new guidelines are in the English catalog like every other string, so the next Dutch pass picks them up. Until then Dutch readers see these screens, and the join step's guidelines box (which #582 had translated), in English. The old six guidelines' Dutch lines are no longer used.
- **The guidelines link sits at the top of the Spaces sheet for now.** The side-menu drawer from the new navigation isn't built yet; the link moves to the top of the drawer, above Feed, when it is.

### [#543](https://github.com/the-kya-project/perch-perfect-plan/pull/543) · 1.17 Promo codes for memberships
- **Decision:** Codes are entered in Stripe Checkout's own "Add promotion code" field. No code box was added to the card step, and nothing in the app creates or lists codes; they're made in the Stripe Dashboard.
- **Why:** gift Checkout already works this way, and an app field would need a new design.
- **To change it:** `allow_promotion_codes` in `startBillingCheckout` (`src/lib/billing.functions.ts`).

### [#543](https://github.com/the-kya-project/perch-perfect-plan/pull/543) · 1.17 Promo codes for memberships
- **Decision:** The rule is "every plan but founding" (`promotionCodesAllowed`), so Kya's Crew plans get codes as soon as #535 adds them, with no change here. The billing webhook also takes off any discount found on a founding subscription (from the Customer Portal or the Dashboard) and notes "discount removed" on the event. Discounts on a Stripe customer aren't checked.
- **Why:** founding and regular share one Stripe product, so Stripe can't limit a coupon to the regular prices. Hiding the field covers Checkout only.
- **To change it:** `promotionCodesAllowed` and `discountsToRemove` in `src/lib/billing.ts`.

### [#543](https://github.com/the-kya-project/perch-perfect-plan/pull/543) · 1.17 Promo codes for memberships
- **Decision:** Which codes are used isn't recorded in the app. `/admin/gifts` totals by code, but nothing like that exists for memberships yet.
- **Why:** the item asks only for codes to work on the card step.
- **Worth knowing:** #533 saves only the card (no subscription yet) in the free season's last 49 hours. Stripe's save-card Checkout has no code field, so a code can't be used in that window. Whichever of #533 and #543 merges second should keep `allow_promotion_codes` on the subscription Checkout.

### [#535](https://github.com/the-kya-project/perch-perfect-plan/pull/535) · 1.15 Kya's Crew (switched off)
- **Decision:** "No trial" means Crew never gets the 14-day trial planned for after the free season (6f, not built). During the free season a Crew card goes on at $0 until the season's end, like every membership; after it, Crew is charged the day the card goes on.
- **Why:** the Flock is "free for everyone" until the season's end, and Crew "includes everything in a Flock membership". The $0 period is the free season, not a trial. Asked in the PR in case you meant Crew to be charged at once.
- **Brittany's answer (Nov 23, 2026):** confirmed. Crew members pay nothing until the free season ends, the same as every other member.
- **To change it:** in `startBillingCheckout` (`src/lib/billing.functions.ts`), drop `trial_end` for `isCrewPlan(plan)`; `planGetsTrial` in `src/lib/billing.ts` is where 6f's trial must skip Crew.

### [#535](https://github.com/the-kya-project/perch-perfect-plan/pull/535) · 1.15 Kya's Crew (switched off)
- **Decision:** One six-month seat per Crew subscription, added the first time it's recorded as active (its first payment went through), never a second for the same subscription. Renewals add none. A seat stays when the membership ends or the account is deleted. A regular member who switches the same subscription to Crew sponsors a seat at that point.
- **Why:** the spec says "each Crew member sponsors six months"; once per membership is the narrowest reading, and a seat is only counted once it's paid for. Asked in the PR whether a yearly renewal should add another.
- **Brittany's answer (Nov 23, 2026):** a renewal does not sponsor another seat. The one-seat-per-new-Crew-member count is a number for marketing only. Rescue adopters always get in free, and the count never blocks one.
- **Brittany's decision (Nov 23, 2026):** seats aren't tracked at all. The sponsorship tables were removed from this PR before it merged.

### [#535](https://github.com/the-kya-project/perch-perfect-plan/pull/535) · 1.15 Kya's Crew (switched off)
- **Decision:** A founder who picks Crew gets Crew, not the founding price, and their founding claim is left as it is (not released or forfeited).
- **Why:** Crew is its own plan above the Flock's price. Forfeiting a founding spot is only for a founding membership that ends.
- **To change it:** `checkoutPlan` in `src/lib/billing.ts`.

### [#535](https://github.com/the-kya-project/perch-perfect-plan/pull/535) · 1.15 Kya's Crew (switched off)
- **Decision:** Giving is recorded as a rate on each Stripe row (`entitlements.giving_rate`, 0.25 for Crew and 0.20 for the other plans, like `gift_purchases.giving_rate`), not as amounts. Rows billing doesn't write keep it empty.
- **Why:** nothing records what members pay yet. The rate is what the spec asks to record, and amounts can be added when invoices are stored.
- **To change it:** `private.membership_giving_rate` (a new migration) and `givingRate` in `src/lib/billing.ts` together.

### [#535](https://github.com/the-kya-project/perch-perfect-plan/pull/535) · 1.15 Kya's Crew (switched off)
- **Decision:** The admin view is a new page, `/admin/crew` (admins only, English, like `/admin/gifts`): seats sponsored, used and available, Crew members now, a red line when more seats are used than sponsored, and each seat's date, Crew plan and whether the sponsor is still in the Crew. No names or emails. Nothing links to it yet. Seats given are a separate table, `crew_seat_uses`, which only 1.16 will write.
- **Why:** the item asks for "an admin view of seats sponsored and used" and 1.16 for a warning below zero. There's no mockup, so it follows the existing admin list pages.
- **Brittany's decision (Nov 23, 2026):** not needed. `/admin/crew` was removed from this PR before it merged.

### [#535](https://github.com/the-kya-project/perch-perfect-plan/pull/535) · 1.15 Kya's Crew (switched off)
- **Decision:** No Crew products for the App Store yet, and no Crew tile on the card step. Checkout accepts `crew_monthly` and `crew_annual`; nothing in the app sends them.
- **Why:** iPhone purchases come with the launch build (RevenueCat), and the card step has no Crew design. #533 is redesigning that screen.
- **Brittany's answer (Nov 23, 2026):** members choose Crew on the payment screen (the card step from 1.14a, #533), with its benefits listed. That waits on her approved mockup: backlog 1.15a.
- **To change it:** add Crew to the card step once there's a design (`CHECKOUT_CHOICES` is ready).
### [#533](https://github.com/the-kya-project/perch-perfect-plan/pull/533) · 1.14a Dutch
- Kept as names, in English: "the Flock", "Do good" and "Founding 50". "Free season" is "gratis periode" and "chapter" is "afdeling", as on the Dutch gift pages.
- Dates, Stripe's Checkout and the Customer Portal follow the language the member is using. Prices stay in US dollars, because that's what Stripe charges.
- The rest of the Flock has no Dutch yet, so a Dutch member sees Dutch billing screens inside a mostly English Flock.

### [#533](https://github.com/the-kya-project/perch-perfect-plan/pull/533) · 1.14a Card step and checkout design
- **Decision (Brittany, Nov 23, 2026):** A card added in the free season's last 49 hours is no longer charged right away. Checkout saves the card, and the webhook starts the subscription with its first charge at the season's end, the same as everyone else.
- **Why:** Stripe Checkout can't start a trial under 48 hours long. Saving the card first avoids that limit. Stripe shows no plan or price on a save-the-card page, so its sentence names the price. Opening a new checkout closes the member's older open one, and the webhook refuses a second membership.
- **To change it:** `firstCharge` in `src/lib/billing.ts`, `startSavedCardSubscription` in `src/lib/billingWebhook.ts`.

### [#533](https://github.com/the-kya-project/perch-perfect-plan/pull/533) · 1.14a Card step and checkout design
- **Decision:** Differences from the approved mockups:
  - **Tab bar:** the Flock's tab bar (phones) and side column (desktop) stay on these screens. The mockups don't show them.
  - **Desktop:** the content is capped at 560 px and centered on the forest background. The mockups are phone-only.
  - **Founding line:** the visible card uses the mockup's "Locked in for as long as you stay a member." Your `flock.billing.founding` sentence is what screen readers hear on that card.
  - **Founder after the free season:** no mockup. A founder whose price is still open sees the founding price card, not plan tiles, because Checkout will charge the founding price.
  - **Membership states the mockup doesn't show:** a paid member sees "Next charge"; a cancelled one sees "Your membership won't renew." and "Access until". The all-set screen shows only during the free season.
  - **Slow confirmation:** after two minutes the confirming screen says it's taking longer than usual, not to add the card again, and offers Back to the Flock.
  - **Missing values:** no Card row if Stripe can't return the digits, no tile for a price that isn't set, and the "2 months free" badge only while the two prices really work out to it.
  - **Checkout:** Stripe draws the page, so its layout differs from `BillingCheckout`. See "What Stripe won't let us change" in the PR.
- **Why:** the backlog's mockup rule asks for every difference to be listed.
- **To change it:** `src/components/flock/BillingScreens.tsx`.

### [#533](https://github.com/the-kya-project/perch-perfect-plan/pull/533) · 1.14a Card step and checkout design
- **Decision:** Billing dates use Eastern time everywhere, Checkout's sentence included. Checkout is set to English, and uses Inter because Stripe doesn't offer DM Sans.
- **Why:** one day on every screen, and the custom sentence has no Dutch yet.
- **To change it:** `billingDay` and `checkoutDesign` in `src/lib/billing.ts`.

### [#534](https://github.com/the-kya-project/perch-perfect-plan/pull/534) · 1.4 Removed content and closed reports are deleted after 180 days
- **Decision:** What counts: posts and comments a reviewer removed ("Remove it" in the review queue), timed from the removal (`flock_moderation.updated_at`), and reports closed as kept or removed, timed from `resolved_at`. Removed content goes through 1.3's hold, already due, so the same daily run deletes its photos with 1.3's rules (a photo still used elsewhere is kept, and a failed delete waits a day). The comments under a removed post, and the replies under a removed comment, go with it. Left out: removed journey updates (Brittany, Nov 23, 2026: they stay as they are and are not deleted after 180 days), Do good posts a reviewer declined (a review result, not a removal; they stay visible to their author only), content still waiting for review, and open reports.
- **Why:** D9 says "content removed by reviewers, and reports, are kept for 180 days, then deleted"; the item says "closed reports" and "180 days after they were resolved". Reusing 1.3's hold means a single path deletes Flock photos.
- **To change it:** `private.flock_moderation_purge` in `20261123193000_flock_removed_purge.sql` (a new migration); the hold is `private.flock_removed_hold()`.

### [#521](https://github.com/the-kya-project/perch-perfect-plan/pull/521) · D1.1 Weight baseline rules
- **Decision:** How the normal is worked out. It's the median (not the average) of the bird's weigh-ins of the same kind (before a meal, after a meal, not labeled) from the last 90 days, **leaving out the last 7 days**, and the range is the 10th to 90th percentile of those. "Still learning" counts only those weigh-ins, so a bird that's weighed regularly gets its normal about three weeks after its first weigh-in, not two.
- **Why:** the median ignores one odd reading (a dish left on the scale); leaving out the last week keeps a drop that's happening now from pulling the normal down with it, which would hide a slow decline.
- **To change it:** `baselineWindowDays`, `baselineSkipDays`, `rangeLowPercentile`, `rangeHighPercentile` in `WEIGHT_BASELINE_RULES` (`src/lib/healthRules.ts`).

### [#521](https://github.com/the-kya-project/perch-perfect-plan/pull/521) · D1.1 Weight baseline rules
- **Decision:** No tier fires on one weigh-in. A tier counts only when the last **two** weigh-ins of the same kind, within 3 days, are both that far below, and at least 2 g below. "Keep an eye on this" also needs the last 7 days' average 5% below. Until a re-weigh agrees, the function answers "weigh again" (`reweigh`) instead of an alert. Readings of another kind never confirm or compare: an after-meal weigh-in is never judged against the before-meal normal.
- **Why:** opening-scope B4's main risk is a false "call your vet today" from an after-meal reading, a dish on the scale or a new scale; it says to compare like with like, use the 2 g floor and ask for a re-weigh before any alert. An earlier version averaged the last 3 weigh-ins (the Diet conversion's way), but a real drop confirmed by a re-weigh was then diluted by the reading before it, so it switched to "two in a row".
- **To change it:** `confirmMinReadings`, `confirmDays`, `minDropGrams`, `keepAnEyeDays` in `WEIGHT_BASELINE_RULES`.

### [#521](https://github.com/the-kya-project/perch-perfect-plan/pull/521) · D1.1 Weight baseline rules
- **Decision:** What "the free hard weight-loss safety alert" is, since no spec defines it: a weigh-in **10% or more below** (the same rule-of-thumb value as "call your vet today"), confirmed by a re-weigh, at least 2 g. Once the normal is learned it's the same as "call your vet today". While still learning it compares with the median of the same kind's weigh-ins from the 30 days before (the last 3 days left out), so a new bird is covered from its second weigh-in and "still learning" never reads as "all fine".
- **Why:** opening-scope says the care app has no hard weight-loss alert today and that this one uses the most conservative research values; 10% is the value B4 cites with sources. The stricter "about 2% in one weighing" isn't used, because one weighing at 2% is within ordinary day-to-day and meal-time swing and would fire constantly.
- **To change it:** `hardLossPct`, `hardLossReferenceDays` in `WEIGHT_BASELINE_RULES`.

### [#521](https://github.com/the-kya-project/perch-perfect-plan/pull/521) · D1.1 Weight baseline rules
- **Decision:** Left out for now: the owner's typed normal weight (`birds.normal_weight` / min / max) doesn't override the learned one, and gains above the range get no note. The replay counts a tier as "fired" when a weigh-in reaches it and the one before didn't (reaching "call your vet today" from nothing counts once for each of the three tiers), and labels birds "Bird 1", "Bird 2"… by number of weigh-ins.
- **Why:** both were in the old weight-range spec but not in D1.1's "done means"; a typed value can be years old (a bird that has grown), so it's a decision for Brittany. "One alert per crossing" is the old spec's rule for sending alerts.
- **To change it:** say so on #521 or in D1.2; `computeWeightBaseline` would take the typed range as an extra input.

### [#531](https://github.com/the-kya-project/perch-perfect-plan/pull/531) · 2.4 Open pages fetch the new build's files after a release
- **Decision:** The pin is dropped before **every** update reload: the version check's (cache-busted address) and the service worker's (a plain reload, as before). The startup guard's reset after a missing code file, and the error screen's hard reset, are left as they are. The unpin waits at most 3 seconds; if it fails or times out (offline, or a page whose pinned build is older than this PR and has no `/api/public/unpin`), the page reloads anyway, exactly as it does today. The address is POST only, so a link or prefetch can never unpin anyone.
- **Why:** the item says "when an update is ready, the app clears its own pin and reloads", which covers both kinds of update. The resets aren't updates, and they already reload with the worker and caches cleared. The 3-second limit is the reference branch's.
- **To change it:** `unpinBuild` and `applyUpdate` in `src/lib/sw-register.ts`; `UNPIN_TIMEOUT_MS` in `src/lib/releaseCheck.ts`.

### [#525](https://github.com/the-kya-project/perch-perfect-plan/pull/525) · 1.14 Billing foundation (switched off) · approved and merged by Brittany, Nov 23, 2026
- **Decision:** Test mode is enforced in code: billing refuses any Stripe key that isn't a test key (`getBillingStripe` in `src/lib/stripe.server.ts`), in every deployment, production included. Gifts keep using the live key as before.
- **Why:** your approval was "test mode only". Putting it in code means turning `BILLING_ENABLED` on in production can't charge a real card by accident. Going live becomes a deliberate one-line code change you approve.
- **To change it:** remove the key check in `getBillingStripe` when payments go live.

### [#525](https://github.com/the-kya-project/perch-perfect-plan/pull/525) · 1.14 Billing foundation (switched off) · approved and merged by Brittany, Nov 23, 2026
- **Decision:** The switch is on only when `BILLING_ENABLED` is exactly `true`. Anything else, unset included, is off. While it's off, the webhook answers 503 before reading anything, the server functions return "off" without calling Stripe, and Membership shows exactly what it shows today.
- **Why:** the spec names the variable but not its value. A single strict value means a typo can't turn billing on.
- **To change it:** `billingEnabled()` in `src/lib/billing.ts`.

### [#525](https://github.com/the-kya-project/perch-perfect-plan/pull/525) · 1.14 Billing foundation (switched off) · approved and merged by Brittany, Nov 23, 2026
- **Decision:** Nothing about the card step shows in the iPhone or Android app, not even an "open this in your browser" line. Membership looks the same there as it does today.
- **Why:** the backlog says "never shown in the native app". The plan's "open this link in your browser" line conflicts with that, and Apple's rules on pointing people to web payments outside the US make a line like that risky.
- **To change it:** `cardStep()` in `src/lib/billing.ts` returns "hidden" for the app.

### [#525](https://github.com/the-kya-project/perch-perfect-plan/pull/525) · 1.14 Billing foundation (switched off) · approved and merged by Brittany, Nov 23, 2026
- **Decision:** A founder whose founding price is still open always gets the $15 founding price, with no monthly/yearly choice. Everyone else picks monthly or yearly, with yearly selected by default. With no free-season end stored, the card step says "Adding a card opens once the free season's end is set." and can't start a checkout. Within 49 hours of the end (Stripe's 48-hour minimum for a trial, plus an hour), or after it, the card is charged the same day, with no trial. A member with a card already on file can't start a second subscription; they see "Manage billing" (Stripe's Customer Portal) instead.
- **Why:** this follows payments-plan section d ("No yearly founding option"; `trial_end` = the free season's end). The yearly default, the not-ready line and the near-the-end rule weren't specified.
- **To change it:** `checkoutPlan`, `firstCharge` and `cardStep` in `src/lib/billing.ts`; the default `useState("annual")` in `BillingCardStep.tsx`.

### [#525](https://github.com/the-kya-project/perch-perfect-plan/pull/525) · 1.14 Billing foundation (switched off) · approved and merged by Brittany, Nov 23, 2026
- **Decision:** Left out of this PR: refunds of memberships (the plan says "a full refund ends access now"), cancelling a Stripe subscription when an account is deleted, the end-of-season job that releases founders, the admin lists, and the 14-day trial. Stripe's statuses are mapped as follows: `unpaid` → past_due (access runs out with the period), `paused` and `incomplete_expired` → canceled, `incomplete` → no row.
- **Why:** 1.14 covers the payments build's items 1–3 (schema, webhook, card step); the rest are later items. Refunds need a choice: the webhook re-reads the subscription, so marking a refunded row as ended would be undone by the next event. The simplest fix is to cancel the subscription in Stripe when refunding, and the webhook then ends access. Account deletion is a care-app flow current users rely on, so it was left alone.
- **To change it:** say which you'd like for refunds, and it becomes its own item.

### [#529](https://github.com/the-kya-project/perch-perfect-plan/pull/529) · 1.8 Do good voting
- **Decision:** Where votes show. Today shows open votes only (the spec's "on Today while it's open"). Do good shows open votes first, then a closed vote's result card ("The Flock chose …" or "Too few votes to share.") for 14 days after it closes. After that the vote is still readable from its link. A tie names every choice at the top as the winner.
- **Why:** the spec says everyone sees the results after closing but not where, or for how long, and doesn't cover a tie.
- **To change it:** `private.flock_vote_results_days()` in the migration; `votesFor` and `winnerNames` in `src/lib/flockVotes.ts`.

### [#529](https://github.com/the-kya-project/perch-perfect-plan/pull/529) · 1.8 Do good voting
- **Decision:** Once a vote is open, its question, description, audience and choices are locked. Only the close date (Extend, later only) and the announcement can change. Close early is final, and only drafts can be deleted. The announcement shows to members only after the vote closes.
- **Why:** a member's ballot points at a choice, so rewriting choices after people have voted would change what they voted for.
- **To change it:** `admin_vote_save` refuses non-drafts; allowing text-only edits while open would be a small change there.

### [#529](https://github.com/the-kya-project/perch-perfect-plan/pull/529) · 1.8 Do good voting
- **Decision:** The open vote card leaves out the mockup's row of voter avatars and shows only "31 members have voted" (or "You voted · …"). Percentages are each choice's share rounded to a whole number, so they may add up to 99 or 101.
- **Why:** faces of who voted aren't in the spec, which says members see "that they voted and how many have voted". Leaving them out keeps votes as private as possible.
- **To change it:** say if you'd like the avatars. That needs a new function returning a few voters' photos.

### [#529](https://github.com/the-kya-project/perch-perfect-plan/pull/529) · 1.8 Do good voting
- **Decision:** Deleting an account deletes that person's ballots, so a closed vote's results then count one fewer. "Founding member" means having a founding claim. The "fewer than 10" and "14 days" numbers are fixed in two small database functions, not admin settings.
- **Why:** ballots belong to the person (like every other row of theirs). The spec gives 10 as a rule, not a setting.
- **To change it:** `private.flock_vote_min_results()` and `private.flock_vote_results_days()`.

### [#523](https://github.com/the-kya-project/perch-perfect-plan/pull/523) · D2.1 Seasonal and holiday Today cards on Home · approved and merged by Brittany, Nov 23, 2026

- **Decision:** A card's end date is the last day of its unbroken run for that reader, so a season card interrupted by a holiday shows the day before the holiday (US, Nov 23: "Through Nov 23"), and "Got it" hides it through that day. It can come back after the holiday, because a different card has come up in between.
- **Why:** the brief says "until a different card comes up" and an end date "for that reader". Saving the end date with the dismissal also means a card returns normally next year.

### [#523](https://github.com/the-kya-project/perch-perfect-plan/pull/523) · D2.1 Seasonal and holiday Today cards on Home · approved and merged by Brittany, Nov 23, 2026

- **Decision:** "Pet sitter" stays "oppas" in Dutch, and "Holiday helper" is "Feestdagenhulp".
- **Why:** the locked glossary makes "sitter" "oppas" everywhere in the app. "Feestdagenhulp" is the closest short label for the pill.

### [#523](https://github.com/the-kya-project/perch-perfect-plan/pull/523) · D2.1 Seasonal and holiday Today cards on Home · approved and merged by Brittany, Nov 23, 2026
- **Decision:** The switch is a new table, `public.care_features` (`today_cards`, off / admins / everyone, starting off), built the same way as the health switches, rather than a row in `health_features`. "Brittany's account only" is `admins`: production has exactly one admin account (checked read-only, a count).
- **Why:** the calendar file says the cards are plain care reminders, never health advice, so they don't belong with the switches waiting on the avian vet. A per-account list would be new machinery for one person; `admins` already means you.
- **To change it:** move the row into `health_features` (and `HEALTH_FEATURES`) instead, or add another account to the admins.
- **Now:** on for everyone. On Nov 23, 2026, Brittany turned it on for admins at 12:08 PM Eastern, checked the card on her own account, and turned it on for everyone at 12:09 PM Eastern. She decided to skip the before-and-after Home screenshots D2.1 called for first.

### [#523](https://github.com/the-kya-project/perch-perfect-plan/pull/523) · D2.1 Seasonal and holiday Today cards on Home · approved and merged by Brittany, Nov 23, 2026
- **Decision:** The country (for the US-only and Netherlands-only cards) comes from the account's home time zone (Account → Time zone), or the phone's time zone when the account has none yet. A US time zone gets the US cards, Amsterdam gets the Dutch ones, and anywhere else (Canada, Belgium, the UK…) gets only the cards for everyone. The app's language isn't used. The day is the phone's own date, read after the page loads.
- **Why:** an English speaker in Amsterdam still hears King's Day fireworks, and a Dutch speaker in Ohio still has Thanksgiving. The home time zone is the one country-like thing the app already stores.
- **To change it:** `seasonalRegionForTimeZone` in `src/lib/todayCard.ts`; `npm run test:today-card` pins it.

### [#523](https://github.com/the-kya-project/perch-perfect-plan/pull/523) · D2.1 Seasonal and holiday Today cards on Home · approved and merged by Brittany, Nov 23, 2026
- **Decision:** The card sits right under Home's Today list (above the birds), as a white card with a small icon for its topic (sun, snowflake, sparkles, flame, plate, car, wind, house, party popper, clock), the card's title and its body. No label, no button, no way to dismiss it. It isn't shown during the onboarding tour's demo Home, and it doesn't appear on a Home with no birds yet.
- **Why:** the backlog asks for "the day's card" with no layout; this is the plainest card the Home design system already has. Dismissing wasn't asked for, so it's a question in the PR instead of a guess.
- **To change it:** `src/components/SeasonalTodayCard.tsx` and its one line in `src/routes/_authenticated/dashboard.tsx`.
### [#520](https://github.com/the-kya-project/perch-perfect-plan/pull/520) · 2.3 Open pages notice a new release · approved and merged by Brittany, Nov 23, 2026
- **Decision:** The open page reads `/api/public/version` through a hidden, zero-size frame instead of an ordinary request, as the reference branch `fix/native-release-catchup` does. Vercel's Skew Protection answers an open page's ordinary requests from the copy it started with, so they would only ever see the old build; page loads, frames included, aren't pinned (checked on that branch, Nov 2, 2026).
- **Why:** without it the check would never see a release while Skew Protection is on, which is the setting Brittany chose to keep (2.4, option B).
- **To change it:** `readLiveBuild` in `src/lib/sw-register.ts`. If Skew Protection were ever turned off, a plain uncached request would do.

### [#520](https://github.com/the-kya-project/perch-perfect-plan/pull/520) · 2.3 Open pages notice a new release · approved and merged by Brittany, Nov 23, 2026
- **Decision:** A reload the version check asks for goes to the same address with `?_r=<time>` added (the cache-busted reload the startup guard already uses), so the iPhone's web view can't answer it from its own cache. A service-worker update still reloads exactly as before. Dropping Vercel's pin before that reload is left to 2.4, and the sitter preview's own catch-up (with no worker) to 2.5. The background watcher also listens for the native app's `pause` and `resume`, which the iOS web view doesn't always report as a visibility change.
- **Why:** keeps 2.3 to its "done means" line and leaves the service-worker path that web users already have unchanged.
- **To change it:** `reloadFresh` and `applyUpdate` in `src/lib/sw-register.ts`.

### [#528](https://github.com/the-kya-project/perch-perfect-plan/pull/528) · 1.6 Curated chapter collections
- **Decision:** Place suggestions have their own functions (`flock_place_suggestions`, `flock_place_review`) and their own "Places" chip in `/admin/review`, rather than a rewrite of `flock_review_queue` and `flock_review_counts`. The queue's and Flock settings' "waiting" totals add them in.
- **Why:** It keeps the migration purely additive: no existing function changes.
- **To change it:** fold places into `flock_review_queue` in a later migration if one combined list is wanted.

### [#528](https://github.com/the-kya-project/perch-perfect-plan/pull/528) · 1.6 Curated chapter collections
- **Decision:** A suggestion is approved or declined, with no "Ask for changes". Approving lists it as sent, at the end of its group, and the lead can then add a phone or website with Edit. Declining deletes it. The member isn't notified either way.
- **Why:** The spec says "approve or decline", and the mockup's suggest form has no phone or website fields. A notification would have meant changing the existing Flock notification functions and checks.
- **To change it:** say if members should hear back. That's a "place" notification kind plus a change to `flock_notifications_list`.

### [#528](https://github.com/the-kya-project/perch-perfect-plan/pull/528) · 1.6 Curated chapter collections
- **Decision:** The suggest form has kind, name, city or area, and "Why do you recommend it?", as in the mockup. Only the name is required. Leads and admins add phone and website. Each member can have at most 10 suggestions waiting at once.
- **Why:** The spec lists name, type and note, and the mockup adds city or area. The cap stops one account flooding a lead's queue. There's no hourly limit like the one on posts.
- **To change it:** the cap is `private.flock_place_suggest_limit()`.

### [#528](https://github.com/the-kya-project/perch-perfect-plan/pull/528) · 1.6 Curated chapter collections
- **Decision:** Managing listings is its own screen, `/flock/places` (the mockup's screen 3). The Resources tab links to it through a small lime "Manage listings" card, shown only to the chapter's lead and admins. Admins get a "Chapter" dropdown there to pick any chapter, since their own chapter page shows only their own. Reordering uses up and down arrows within a group. Remove sits inside Edit and asks before removing.
- **Why:** The mockup shows the lead's screen but not how to get to it, how an admin reaches another chapter, or how reordering works. These are the smallest additions that cover the spec.
- **To change it:** tell us the entry point or reorder control you'd like.

### [#528](https://github.com/the-kya-project/perch-perfect-plan/pull/528) · 1.6 Curated chapter collections
- **Decision:** Small differences from the mockup: the tab order stays Posts, Events, Resources, Members (the backlog says so); each card's square tile carries an icon (stethoscope, heart-handshake, shop); and every group always shows, with an empty one inviting a suggestion.
- **Why:** The spec asks for an empty group to invite a suggestion, and the tiles were blank in the mockup.
- **To change it:** say which you'd prefer.

### [#522](https://github.com/the-kya-project/perch-perfect-plan/pull/522) · 1.3 Deleted posts stay hidden for 180 days, then are purged
- **Decision:** a deleted post or comment is moved into a new holding table (`flock_deleted_items`, readable only by the server), rather than marked "deleted" in place. The post and comment tables, and every rule about who sees what, are unchanged.
- **Why:** "hidden from everyone at once, the author included" is then true everywhere automatically. Marking in place would have meant rewriting about fifteen visibility functions, which already carry the blocking and moderation rules.
- **To change it:** to let an author restore a deleted post, a function would copy the held row back.
- **Decision:** reactions on a deleted post or comment are deleted at once, as today. Only the post, its comments and their photos are held.
- **Why:** D10 names the post and its comments. Reactions aren't content anyone wrote.
- **To change it:** hold them in the same table with a new `kind`.
- **Decision:** the delete confirmations keep their wording ("This can't be undone."). For the member that's still true: nothing in the app brings a deleted post back. The 180 days will be explained in the privacy policy (1.5).
- **Why:** the backlog item asks for no copy change.
- **To change it:** `flock.posts.deleteLine`, `deleteCommentLine` and `deleteReplyLine` in `src/locales/en.jsonc`.
- **Decision:** the daily job (`flock-deleted-purge-daily`, 04:23 UTC) calls a new hook, `/api/public/hooks/flock-purge`, instead of being SQL only. The migration schedules it on production only.
- **Why:** SQL can't remove the photo files. Only the Storage API can. Staging and preview branches would otherwise call production's hook.
- **To change it:** the `cron.schedule` block at the end of `20261123074500_flock_deleted_hold.sql`.
- **Decision:** when someone deletes their account, their held items go at once. Another member's reply held under their post stays held on its own until its own 180 days are up.
- **Why:** D10 says deleting an account stays immediate, and the reply is the other member's content.
- **To change it:** `held_with` would need `on delete cascade` instead of `set null`.

### [#519](https://github.com/the-kya-project/perch-perfect-plan/pull/519) · 2.2 A version endpoint and release rules
- **Decision:** Ported the endpoint and rules from the reference branch `fix/native-release-catchup`, with three changes: (1) "update now or later" is its own rule, `releaseUpdateAction`, the same rule a service-worker update follows today (a quiet moment with no form in progress → now; otherwise the banner); (2) a new `parseVersionResponse` reads the endpoint's answer and ignores anything else (an error page, a proxy); (3) the branch's `staleCodeAction` (what a missing code file does) was left out, since 2.1 already handles missing files on `main` and it isn't part of 2.2. The numbers are the branch's: check hourly, at most once a minute on return to the foreground, give up after 8 seconds, never reload for the same build twice within 10 minutes.
- **Why:** the backlog asks for the pure rules for "a new release is out, update now or later", with nothing behaving differently yet. Nothing calls them until 2.3.
- **To change it:** the constants at the top of `src/lib/releaseCheck.ts`; `npm run test:release-check` pins them.

### [#516](https://github.com/the-kya-project/perch-perfect-plan/pull/516) · D3 Seasonal calendar file · approved and merged by Brittany, Nov 22, 2026
- **Decision:** Some cards are for one country: Fourth of July, Halloween, Thanksgiving and the US clock changes are US-only; King's Day, Sinterklaas and the European clock changes are Netherlands-only. `cardForDate(date, region)` shows a country's cards only when it's asked for that country, and only the cards for everyone when no country is given. The file doesn't decide how Home knows the country: that's D2.1's call (the home time zone or the app's language would both work).
- **Why:** the scope notes warn about "holidays wrong for the region (the app ships in Dutch too)". Keeping the country out of the file leaves D2.1 free to pick the signal.
- **To change it:** change a card's `region` in `src/lib/seasonalCalendar.ts`.

### [#516](https://github.com/the-kya-project/perch-perfect-plan/pull/516) · D3 Seasonal calendar file · approved and merged by Brittany, Nov 22, 2026
- **Decision:** One card per day. Seven season cards cover the year with no gaps (northern-hemisphere seasons); holiday cards take over for a few days around their date (for example fireworks Dec 29 – Jan 1, Thanksgiving's card the Tuesday to Thursday, the clock changes Thursday to Sunday). When two holidays share a day, the shorter one wins (Halloween over the US clock change). Left out: holidays on a moving lunar date (Hanukkah, Diwali, Lunar New Year), Mother's Day and Guy Fawkes; the December candles card covers candles for every tradition.
- **Why:** the backlog asked for "a rule for which day it shows"; one card a day keeps Home simple, and a test proves no day is empty.
- **To change it:** add, remove or re-date a card in `src/lib/seasonalCalendar.ts` and its two lines in each language file; the test lists anything missing.
- **Still open after the merge:** `npm run test:seasonal-calendar` isn't in CI yet (one line in `.github/workflows/hydration.yml`; runs can't push workflow changes).

### [#516](https://github.com/the-kya-project/perch-perfect-plan/pull/516) · D3 Seasonal calendar file · approved and merged by Brittany, Nov 22, 2026
- **Decision:** Food and fume lines (chocolate, avocado, alcohol, overheated non-stick pans, the oven's self-clean setting, cleaning sprays, candles) are treated as plain care reminders, not health advice, so they don't wait for the vet. No card mentions symptoms, illness or what to do if a bird is unwell.
- **Why:** the item says "plain care reminders only, never health advice". These are common household safety steps the app already uses elsewhere, but you may want the vet to see them too.
- **To change it:** soften or remove the line in `src/locales/seasonal.en.jsonc` (and its Dutch), or add the cards to the vet packet.

### [#516](https://github.com/the-kya-project/perch-perfect-plan/pull/516) · D3 Seasonal calendar file · approved and merged by Brittany, Nov 22, 2026
- **Decision:** The words are their own language files (`seasonal.en.jsonc` and `seasonal.nl.jsonc`), listed in the translate step like the routine catalog. The app doesn't load them yet; D2.1 adds them when Home shows the card (it has, for everyone, since Nov 23, 2026). The Dutch was written by hand and stamped, because the run can't call the translate step.
- **Why:** keeps the cards out of the main word list (which only holds words the code names) and adds nothing to any page until D2.1.
- **To change it:** a native speaker can edit the Dutch directly; the next translate run keeps hand edits.

### [#515](https://github.com/the-kya-project/perch-perfect-plan/pull/515) · 1.2 Vet-content settings file and a switch for every health feature · approved and merged by Brittany, Nov 22, 2026
- **Decision:** Seven switches: `daily_health_check`, `care_weight_trend`, `emergency_guides`, `passing_guidance`, `diet_conversion`, `vet_nudge` (all start at `everyone`, so nothing changes) and `weight_baseline` (starts `off`, for D1). None is read by the app yet. "Everyone" means every signed-in person, and the server for sit links; signed-out visitors can't call the switch directly.
- **Why:** wiring a live feature to a switch means deciding what users see when it's off, which the backlog doesn't say. Starting at everyone keeps the merge invisible.
- **To change it:** add or rename rows in a new migration and in `src/lib/healthFeatures.ts`; wiring a feature is its own PR.

### [#515](https://github.com/the-kya-project/perch-perfect-plan/pull/515) · 1.2 Vet-content settings file and a switch for every health feature · approved and merged by Brittany, Nov 22, 2026
- **Decision:** Most sources say "Kya & Co. starting value; no published source", because that's what they are. Only the baseline's 10% "call your vet today" level and the poison lines cite outside sources. Wording isn't copied into the file: it lists the language keys for each area, and a test checks those keys exist. The app's code keeps its own copies of the numbers, and the test fails if they drift from the file, so this PR doesn't touch the live triage or weight code.
- **Why:** the backlog asked for a research source per value, and making one up would mislead the vet. Leaving the live code alone keeps the PR from changing anything users see.
- **To change it:** add sources as the vet review supplies them; make the code import from the file in a later PR if you'd prefer one copy.

### [#514](https://github.com/the-kya-project/perch-perfect-plan/pull/514) · 2.1 The startup guard listens before anything can fail · approved and merged by Brittany, Nov 22, 2026
- **Decision:** The guard is added to each page's HTML by the server entry (`src/server.ts`, `withStartupGuard` in `src/lib/startupGuard.ts`), not rendered by React. It goes right after `<meta charset>`, not before it.
- **Why:** React 19 moves every `<meta>`, `<link>` (including the code preloads and the font stylesheet) and `<title>` above any script in `<head>`, so a React-rendered guard can't come first. The charset has to stay in the page's first 1024 bytes. Only the app's own pages get the guard (a `<head>` that loads `/assets/` code). The unsubscribe, bereavement-review and error pages don't, because there it would show "Something's taking too long".
- **To change it:** `src/lib/startupGuard.ts`. The order is pinned by `e2e/startup-guard.spec.ts`.

### [#514](https://github.com/the-kya-project/perch-perfect-plan/pull/514) · 2.1 The startup guard listens before anything can fail · approved and merged by Brittany, Nov 22, 2026
- **Decision:** The 30 WebKit runs live inside `e2e/startup-guard.spec.ts` (30 copies of the missing-file test, WebKit only), not as a new step in `hydration.yml`. The checks of how the guard is added to the HTML are in the same file.
- **Why:** GitHub refused this run's push of a workflow change: the hourly runs' token has no Workflows permission. The iPhone hydration job already runs every spec, so the 30 runs happen in CI anyway.
- **To change it:** if you'd rather have its own step, add `npx playwright test -c e2e startup-guard.spec.ts --project 'webkit-en'` to `hydration.yml` yourself. Runs can't edit workflows.

### [#514](https://github.com/the-kya-project/perch-perfect-plan/pull/514) · 2.1 The startup guard listens before anything can fail · approved and merged by Brittany, Nov 22, 2026
- **Decision:** The "list of the page's code files" is `window.__kyaCode` (`files` and `failed`), kept by the guard. The root error screen treats any failed code file on it as a missing file (one automatic reload, then the error screen), without asking the server first.
- **Why:** it's simple and needs no network call. The one-reload limit already stops a loop. The reference branch (`fix/native-release-catchup`) also asked the server (HEAD) and waited for loading to settle. That's the sitter-preview fix and belongs with 2.5, so it isn't here.
- **To change it:** `pageCodeFailed` in `src/lib/sw-register.ts`.

### [#508](https://github.com/the-kya-project/perch-perfect-plan/pull/508) · 0.5 Admin review for pending posts
- **Decision:** The way in is a "Review queue" row in its own card at the top of Flock settings, shown to anyone `flock_can_review()` lets in (admins today, and chapter leads, who see Events only). It isn't in the care app's settings or any shared menu.
- **Why:** the item allowed "admin menu or Flock settings". There's no admin menu, and Flock settings keeps it inside Flock-only code, so free users can't be affected.
- **To change it:** move the row in `src/routes/_authenticated/flock.you.index.tsx`.

### [#508](https://github.com/the-kya-project/perch-perfect-plan/pull/508) · 0.5 Admin review for pending posts
- **Decision:** The space for reports comes from a new function (`flock_review_post_spaces`) rather than changing `flock_review_queue`. A report shows its date as the latest report's time.
- **Why:** the item says to hold the PR if an existing database function has to change. A new function only adds, so the PR could merge.
- **To change it:** fold the space into `flock_review_queue` in a later migration (that changes an existing function, so it needs Brittany's approval).

### [#507](https://github.com/the-kya-project/perch-perfect-plan/pull/507) · 1.11 Buddy pods
- **Decision:** A "keep going" group is still a pod, so the block, reporting, admin and 3-week rules apply. When the 3-week rule closes one, it ends without asking "Keep going together?" again. "You finished!" and "Keep going together?" aren't in the mockup, so they're built from the app's existing card and sheet components and listed in the PR.
- **Why:** Brittany's answer didn't cover a "keep going" group going quiet, and asking again could keep an inactive group open forever. The spec holds PRs for unmocked screens, and this keeps those two small messages from blocking 1.11.
- **To change it:** change the item in `docs/BACKLOG.md`, or ask for a mockup of the two messages.

### [#506](https://github.com/the-kya-project/perch-perfect-plan/pull/506) · 1.11 Buddy pods
- **Decision:** Progress from a "Just me" journey is never shown in a pod.
- **Why:** The spec shows journey progress on the pod page, but its first rules say nothing from a "Just me" journey reaches anyone outside the household.
- **To change it:** change the item in `docs/BACKLOG.md`.
- **Brittany:** agreed (Nov 22, 2026).

### [#506](https://github.com/the-kya-project/perch-perfect-plan/pull/506) · 1.13a Badges
- **Decision:** A badge earned only through "Just me" journeys shows on the member's own Badges screen and not to other members.
- **Why:** A public badge would reveal activity from a private journey.
- **To change it:** change the item in `docs/BACKLOG.md` if these badges should be public.
- **Brittany:** agreed (Nov 22, 2026).

### [#506](https://github.com/the-kya-project/perch-perfect-plan/pull/506) · 1.10 Challenges
- **Decision:** Diet conversion can't be used as a challenge's journey template.
- **Why:** The spec says challenges never involve food restriction, weight goals or anything health-related.
- **To change it:** change the item in `docs/BACKLOG.md`.
- **Brittany:** agreed (Nov 22, 2026).

### [#506](https://github.com/the-kya-project/perch-perfect-plan/pull/506) · 1.12 Flock insights
- **Decision:** The mockup's "Share my profile with my chapter" switch stays out, and the diet conversion duration is marked as a question for Brittany.
- **Why:** The switch isn't in the spec, and a typical diet conversion length could read as health guidance, which the spec rules out.
- **To change it:** say so when approving 1.12.
- **Brittany:** agreed that the "Share my profile with my chapter" switch won't be built (Nov 22, 2026). Diet conversion duration: no typical length (Nov 24, 2026). Diet conversion shows no number, range or "usually takes" line anywhere.
- **Brittany (Nov 28, 2026):** 1.12 is on hold. It's moved to "Later (deferred, still applies)" → Product in `docs/BACKLOG.md` as a later idea, and nothing is to be built until she reopens it. Both decisions above still apply then.

### [#506](https://github.com/the-kya-project/perch-perfect-plan/pull/506) · 1.6, 1.8, 1.7, 1.13a, 1.10, 1.11 order
- **Decision:** The six items go after the existing Ready items, in the requested order. 1.6 depends on 0.5, 1.13a on 1.6 and 1.8, and 1.10 on 1.13a. 1.6 keeps the app's tab order (Resources before Members), which differs from its mockup.
- **Why:** This leaves work already queued in place, and each dependency is something the spec's feature uses.
- **To change it:** reorder the items in `docs/BACKLOG.md`.

### [#505](https://github.com/the-kya-project/perch-perfect-plan/pull/505) · 0.4 Credit /get-page sign-ups to the link that brought them
- **Decision:** Brought over the reference commit `d974e8e` exactly as it was, including that it also covers `/get-app` (both share the same desktop page) and not `/review`. Left the two files' existing Prettier warnings alone (they're on `main` too), so the diff stays only the change.
- **Why:** The backlog item says to build from that commit; reformatting would bury the real change in a large diff.
- **To change it:** ask for the files to be reformatted in a separate PR, or for `/get-app` to be left out.

### [#504](https://github.com/the-kya-project/perch-perfect-plan/pull/504) · Backlog: Brittany's decisions
- **Decision:** 1.15 and 1.17 moved to "Ready to build" with "Depends on: 1.14 merged", and the Skew one-pager (2.4a) sits second, right under the admin review item. 1.14 and its followers go at the end of Ready, and D1.2 right after D1.1.
- **Why:** Runs never start anything under "Needs Brittany before work starts", so 1.15 and 1.17 had to move to start once 1.14 merges. Existing priorities otherwise keep their order.
- **To change it:** reorder the items in `docs/BACKLOG.md`.

### [#504](https://github.com/the-kya-project/perch-perfect-plan/pull/504) · D1.2 Weight baseline shadow mode
- **Decision:** Until you answer, the shadow log covers your birds only. The item used to say "every bird", and your approval says "on for my account only".
- **Why:** The narrower reading can't touch anyone else's data.
- **To change it:** say that it should log every bird.

### [#500](https://github.com/the-kya-project/perch-perfect-plan/pull/500) · 0.3 Translation check passes and stays passing
- **Decision:** In Dutch, "the Flock" stays "de Flock" (the product's name). The glossary's "flock" → "je vogels" is kept for "your flock" meaning your birds.
- **Why:** "Een jaar in je vogels" would make no sense; the Flock is a name, like Kya & Co.
- **To change it:** pick a Dutch name for the Flock and add it to `src/locales/glossary.nl.json`.

### [#500](https://github.com/the-kya-project/perch-perfect-plan/pull/500) · 0.3 Translation check passes and stays passing
- **Decision:** "Eastern time" in the gift send-date hint became "Amerikaanse oostkusttijd" (US East Coast time).
- **Why:** A Dutch buyer would otherwise read the time as their own.
- **To change it:** edit `gift.sendOnHint` in `src/locales/nl.jsonc`.

### [#500](https://github.com/the-kya-project/perch-perfect-plan/pull/500) · 0.3 Translation check passes and stays passing
- **Decision:** The translation check runs right after install in the iPhone hydration job, before the browsers download.
- **Why:** It takes seconds, so a drifted catalog fails fast instead of after the long browser tests.
- **To change it:** move the "Translation catalog matches the code" step in `.github/workflows/hydration.yml`.

### [#499](https://github.com/the-kya-project/perch-perfect-plan/pull/499) · Setup: rules for the continuous runs
- **Decision:** A run that opens no PR (stopped by the lock, or found nothing it's allowed to build) writes its log entry to `~/.kya-agent/pending-log.md` on the Mac, and the next run with a PR copies it into `docs/agent-log.md`.
- **Why:** Every run must be logged, but a run with no PR has no way to change `main`, and must not touch the main project folder.
- **To change it:** say where those entries should go instead.

### [#499](https://github.com/the-kya-project/perch-perfect-plan/pull/499) · Setup: rules for the continuous runs
- **Decision:** "Behind the Flock gate" counts as hidden only while the Flock is closed to members (`members_open` is false in production). Once the Flock opens, Flock changes are visible to members and must be held.
- **Why:** The gate is admins-only today, but opening the Flock turns it on for members, and from then on a Flock change is something real people notice.
- **To change it:** set a different rule for after opening day.

### [#499](https://github.com/the-kya-project/perch-perfect-plan/pull/499) · Setup: rules for the continuous runs
- **Decision:** A run waits for checks inside its own 3-hour window. If they haven't finished, it logs the PR as "waiting on checks", and a later run may merge it (if every rule passes) before picking new work.
- **Why:** The Free-user regression waits for the preview deployment and can take a while; this keeps each run short without leaving finished work stranded.
- **To change it:** say how long a run should wait, or that a later run shouldn't finish another run's PR.

### [#499](https://github.com/the-kya-project/perch-perfect-plan/pull/499) · Setup: rules for the continuous runs
- **Decision:** An item's own "Needs Brittany" line in the backlog still applies. If it asks for an approval, a decision, a read of copy or a hands-on check, the PR is held. "Merge only" doesn't stop a self-merge.
- **Why:** Many "Overnight alone: yes" items already name something you want to approve (deletions, health content, Dutch copy).
- **To change it:** rewrite the item's "Needs Brittany" line.

---

## Held for Brittany

PRs waiting on Brittany, and exactly what each one needs.

### [#652](https://github.com/the-kya-project/perch-perfect-plan/pull/652) · 2.12 Sign in with Apple handles two requests at once (Dec 7)
- **Needs:** a real-iPhone test once it's in a build: a normal Sign in with Apple, a cancel, and starting it twice quickly; each should end (signed in, or back on the sign-in screen) with no endless spinner. Then your word to merge, and it ships with the next iPhone build (with #650 and #651). The Swift wasn't compiled by the hourly run (no Xcode), so the first archive is also its first compile.

### [#624](https://github.com/the-kya-project/perch-perfect-plan/pull/624) · `main` merged in again (Dec 1, 07:19 run)
- **Update:** after #639, #640 and #623 merged, it conflicted with `main` only in `docs/agent-log.md`. The 07:19 run merged `main` into it, kept both sides' entries, and pushed, so its checks run again. It stays held for your review.

### [#624](https://github.com/the-kya-project/perch-perfect-plan/pull/624) · 2.8 iPad landscape polish, built (Dec 1)
- **Needs:** your review of the before and after screenshots in the PR (both iPad sizes), and your word to merge. iPad owners see the change once it merges.
- **What changed:** see the PR. Phones, the iPhone Duo (951px) and desktop windows are untouched; the full `screens:duo` run (486 screens) passes.

### [#609](https://github.com/the-kya-project/perch-perfect-plan/pull/609) · Native Save to Photos (iOS 1.3.0 build 14, Android 5 / 1.3.0)
- **Needs:** Brittany's review and merge, after #606 (I'll move it onto `main` once #606 merges). A read of the new Dutch iOS permission text: "Kya & Co. bewaart de kaarten die je maakt in je Foto's." Then the store steps together: Xcode archive, TestFlight, App Store submission, the Android bundle, internal testing and production. Nothing has been archived, uploaded or submitted.
### [#612](https://github.com/the-kya-project/perch-perfect-plan/pull/612) · Share card customization: spike results
- **Needs:** Brittany's look at the spike results (section 3 of `docs/share-card-customization.md`) before anything else is built. The iPhone works at full size with sound. The Android emulator only goes to 720p, so the plan now uses a 1080 → 720 → 540 size ladder; a real Android phone still needs a check, on the first build PR's preview. Also still open: the section 7 copy (Brittany is reviewing it).

### Share card customization plan (`docs/share-card-customization.md`)
- **Needs:** Brittany's approval of the plan before any code. Her answers on: whether a big moment card should start with that moment's clip (suggested) rather than the newest item; which of the three ideas to build (edit the words, card color, journey day), if any; and the new copy in section 7. Also: #609 stays held until all share card work is done, so one 1.3.0 store build covers it.

### [#606](https://github.com/the-kya-project/perch-perfect-plan/pull/606) · Share cards: Save to Photos (update 2, Nov 29)
- **Needs:** Brittany's iPhone test of the preview, then her word to merge (unchanged). Separately, her approval of the updated native plan in `docs/share-card-save-to-photos.md`: Android saves through `@capgo/capacitor-file-sharer` into the shared Pictures and Movies folders, so cards survive an uninstall; iPhone stays on `@capacitor-community/media`. The Android uninstall decision from the earlier update is settled: Brittany chose to keep cards.

### [#606](https://github.com/the-kya-project/perch-perfect-plan/pull/606) · Share cards: Save to Photos (update, Nov 29)
- **Copy:** approved by Brittany, with the helper line changed to "Tap Save Image in the menu that opens to add the card to your Photos." (done, Dutch to match). The iOS photo permission text is approved for the native build.
- **Needs:** Brittany's iPhone test of the Vercel preview, then her word to merge. Separately, her approval of the native plan in `docs/share-card-save-to-photos.md`, including one decision: the recommended plugin saves Android cards in the app's own media folder, which Android deletes if the app is uninstalled. The other option is our own Android code, which means more to maintain.

### [#606](https://github.com/the-kya-project/perch-perfect-plan/pull/606) · Share cards: Save to Photos
- **Needs:** your review and OK to merge (the Moments page's share changes for everyone: on iPhone the sheet now shows the card as a photo with Save Image). A read of the new copy (English and Dutch, in the PR's table): "Save to Photos", "Save image", "Save to Photos opens the share sheet. Tap Save Image to add the card to your Photos.", and, for a later native build, "Saved to your Photos." and the "can't add photos yet" Settings steps. A yes or no on the native step (a photo-library plugin, new App Store and Play Store builds): `docs/share-card-save-to-photos.md`.

### <PR link> · <item ID> <item title>
- **Needs:** <the decision, approval or read, in one or two lines>
```

### [#638](https://github.com/the-kya-project/perch-perfect-plan/pull/638) · 1.22 Membership in the iPhone and Android apps (Apple and Google in-app purchase)
- **Merged on Brittany's word (Dec 1, 2026)**, switched off and sandbox only, with every check passing. **Still needs:** your setup checklist in `docs/BACKLOG.md` ("Before billing opens"); then a sandbox test on your iPhone and an Android phone, which I'll walk you through; then your go-ahead before anything is archived for TestFlight or uploaded to Play. Also: your read of the new copy above, the Apple price points you pick, and the offer-code recommendation.

### [#624](https://github.com/the-kya-project/perch-perfect-plan/pull/624) · `main` merged in again (19:42 run)
- **Update:** it conflicted with `main` only in `docs/REVIEW_QUEUE.md` again (after #633). The 19:42 run merged `main` into it, which also brings in #632's Free-user fix, kept both sides' entries, and pushed, so its checks ran again. Every check now passes, including the Free-user regression. It stays held for your review.

### [#624](https://github.com/the-kya-project/perch-perfect-plan/pull/624) · checks to run again after #632
- **Needs:** fresh checks. The 17:19 run merged `main` (#628) into the branch (record-file conflicts only). Its Free-user regression then failed at sign-in, in the window when #628 had broken that check for every PR; #632 fixed it on `main` minutes later. Runs leave a branch with a failing check as it is, so it wasn't touched again. Merging `main` into it (no conflicts) would run them again with #632's fix. It stays held for your review as before.

### [#628](https://github.com/the-kya-project/perch-perfect-plan/pull/628) · Trial-first billing (replaces "free now, bill later")
- **Needs:** your review and your word to merge (billing, so I didn't merge it). The migration changes existing objects (the entitlements status check, `join_flock`, rescue approval, the founding claim trigger) and deletes the one undated founding row in production, so merging is a production schema change. Before you merge: read the draft copy above ("Copy that merged" will move once you approve), look over the Apple note under "Decisions agents made". The Crew switch, the Stripe trial email and the founder rule are decided (Nov 30). Then the test-mode walkthrough results on the PR.
- **Before billing is turned on** (after merge): set the trial settings at opening (`select public.admin_set_billing_trials('{"trial_mode": "fixed", "season_fixed_end": "<end> America/New_York"}');` or rolling with `season_joins_until`), add the `payment_method.attached` event to the test-mode billing webhook, and run a test signup, a trial ending with no card (Stripe test clock), adding a card to resume, and a promotion code at signup.


### [#624](https://github.com/the-kya-project/perch-perfect-plan/pull/624) · 2.8 iPad landscape polish
- **Unblocked (Nov 30, 2026):** Brittany said the hourly job may use the Playwright browsers already on the Mac, and she's changing the job's settings so it can read `~/Library/Caches/ms-playwright`. The next run builds 2.8 on #624's branch with before and after screenshots (see the backlog item), not in a new PR.
- **Needs, once it's built:** Brittany's review of the screenshots at both iPad sizes. Still held.
- **Still blocked (Nov 30, 2026, 15:16 EST run):** the job still can't read `~/Library/Caches/ms-playwright` ("Operation not permitted"), and `npm run screens:duo` fails the same way as before ("icudtl.dat not found in bundle", then the browser closes). Nothing was built. Needs that folder in the job's sandbox read allowlist (next to `~/.kya-agent`), not only in its command rules.

### [#625](https://github.com/the-kya-project/perch-perfect-plan/pull/625) · 2.9 Delete the `_to_delete/` folder (a command for you, not a held PR)
- **Needs:** you to run one command on the Mac: `rm -r ~/perch-perfect-plan/_to_delete`. Checked read-only on Nov 30, 2026 at 03:35 EST: the folder holds exactly one file, `index.lock.stale`, 0 bytes, dated Sep 21, 2026, and nothing else. The `.gitignore` line stays. The PR itself is docs only and merged on its own (the item allows it).

### [#608](https://github.com/the-kya-project/perch-perfect-plan/pull/608) · CR10 Share a moment with the community (care side)
- **Needs:** your OK to merge, since it touches the care app's Moments page (the backlog asks for this). For free accounts the Add a milestone sheet should look and work exactly as before: the page reads the Community gate from the cache only and loads the switch's code only when the gate says yes (CI's new e2e test checks no Community code or call for a non-admin). The spec asks for before/after screenshots of the sheet as the free staging account; browsers can't start in the hourly job's sandbox, so that look is yours (the Free-user regression doesn't open Moments). No database change.
- **New copy (not merged yet):** "Also share with the community" (the switch), "Posts to the community Feed with {{bird}} photo" (its line when the moment has a photo, `{{bird}}` = "Echo's") or "Posts to the community Feed" (no photo), "Shared with the community." (after it posts), "Your moment is saved. We couldn't share it with the community." (if posting fails). The post itself: the moment's title as its title and "[Bird]'s [title]" as its text, as the spec says. English only; Dutch is CR14.

### [#615](https://github.com/the-kya-project/perch-perfect-plan/pull/615) · 1.21 and 1.22 Billing in the apps (backlog and mockups, update Nov 29)
- **Merged on Brittany's OK (Nov 29):** mockups and copy approved. The decisions still open are listed under "Decisions agents made" (#615, Copy approved).
- **Needs:** your read and OK. Docs and mockups only, with nothing switched on. Open `docs/flock/mockups/billing/compare-app-billing.html`: every changed or new screen sits next to the approved one. Decisions:
  - **The mockups:** approve them.
  - **US iPhone:** "Pay with Apple" next to the Safari button from the day free time ends (as drawn), or from the start with "Apple charges today". Apple still expects its own purchase alongside the link.
  - **iPhone outside the US:** the Apple button opens on the end date (as drawn), or a one-month Apple trial instead.
  - **Android:** no Google enrollment and a "Finish on the website" note with no link, everywhere (recommended), or enroll in the US.
  - **The 7-day grace (1.21):** for founders too (h16 says no grace today)? After a gift or rescue membership ends too? A Feed banner as well as the Membership card?
  - **Apple's billing grace for failed renewals:** 3, 16 or 28 days. Apple has no 7-day option.
- **New copy (not merged), round 2:** rewritten as complete sentences at your request (Nov 29). Every line is in `docs/flock/specs/app-billing-copy.md`, including the card-free 14-day trial ("Try it free for 14 days. No card needed."), the Feed banners and the app states without a mockup. It ends with four word choices to confirm. The mockups match it. English only; Dutch comes after you approve.

### [#613](https://github.com/the-kya-project/perch-perfect-plan/pull/613) · 1.21 No card until the free months end, and 1.22 membership in the apps
- **Needs:** a read of the draft English wording in backlog 1.21: the rescue and gift reminder cards, the grace banners (the founder one is new), the paused screen, the card-step line, the reminder email you'd send from Brevo, and the phone line before 1.22. Dutch comes later. Then your OK to merge. Your Nov 29 answers are in 1.21, 1.22 is the new in-app build, and decision 16 in `docs/flock/payments-plan.md` now says founders get 7 days' grace. Docs only.

### [#602](https://github.com/the-kya-project/perch-perfect-plan/pull/602) · CR8 Save a post to the bird's moments
- **Needs:** your OK to merge. It adds one nullable column, `moments.flock_post_id` (plus a unique index on it), to the care table `moments`; merging applies that to production. Nothing existing changes: no policy, grant or data, and every current moment keeps the column empty. The backlog also asks for a look at the Moments page as a free account: it reads only the columns it always did, so it should look the same; the Free-user regression covers sign-in, Home and the bird flows but doesn't open Moments, so that look is yours. Every check passed, but "Supabase Preview" skipped this PR, so the migration was validated only by the Database checks job (fresh database, new check passing).
- **New copy (not merged yet):** "Save to {{bird}}'s moments too" (the checkbox), "Saved to {{bird}}'s moments" (a line under your own post on its page, linking to the bird's Moments), "Your post is up. We couldn't save it to {{bird}}'s moments." (if the save fails). English only; Dutch is CR14.

### Reminder · the hourly runs' GitHub token expires Feb 20, 2027
- **Needs:** a new token before **Feb 20, 2027**. That's 90 days from Nov 22, 2026; GitHub → Settings → Developer settings → Fine-grained tokens shows the exact date. When it expires, runs can still build and test but can't push or open PRs, and each run's note in `~/.kya-agent/job.log` says so.
- **To replace it:** make a new fine-grained token for `the-kya-project/perch-perfect-plan` only, with the same permissions as the old one (Contents and Pull requests: read and write; Actions, Commit statuses and Checks: read). Then run the save command again in Terminal (it asks you to paste the token and doesn't show it). It overwrites `~/.config/kya-agent/github-token`, readable only by you. Delete the old token on GitHub after that. Clear this item and add a new one with the new date.
