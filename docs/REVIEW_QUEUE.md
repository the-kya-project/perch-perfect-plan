# Review queue

Things for Brittany to look over from the unattended agent runs, with PR links. Agents add new items at the **top** of their section, in the same PR as the work.

**Brittany clears items as she reviews them. Agents never remove or rewrite an item she hasn't cleared,** including items another run added. The rules are in CLAUDE.md, "Working the backlog unattended"; the run-by-run record is [`agent-log.md`](agent-log.md).

---

## Copy that merged

Every new or changed line of wording that merged, so it can be read after the fact. One item per PR.

Format:

```
### <PR link> · <item ID> <item title>
- **Where:** <screen, email or file the line appears in>
  - Before: "<old wording>" (or "new")
  - After: "<new wording>"
```

**Cleared Dec 12, 2026:** Brittany approved every item that was here. What's left is Dutch only: each item below waits for a native speaker's read.

### [#707](https://github.com/the-kya-project/perch-perfect-plan/pull/707) · Before the Journeys screens: no "How into it was…?", and card videos that can be tried again
Asked for by Brittany (Jan 2, 2027). Lines removed or reused only, so there's no new Dutch to read.
- **Where:** Post an update
  - Before: "How into it was {{name}}?" with "All in" / "Distracted" / "Not today", and "A tip for next time" after the last two
  - After: removed
- **Where:** share card, when the video can't be made
  - Before: "We couldn't make the video. Try again, or save it as a picture." with nothing to tap
  - After: the same line, with a "Try again" button (wording already used for clips)

### [#708](https://github.com/the-kya-project/perch-perfect-plan/pull/708) · Start here is only for introductions
Asked for by Brittany (Jan 2, 2027). The English is her words. The Dutch needs a native read.
- **Where:** under Start here's title
  - Before: "Say hello, introduce your birds, and ask your first questions."
  - After: "Say hello, introduce yourself, and tell us about your birds." / "Zeg hallo, stel jezelf voor en vertel ons over je vogels."
- **Where:** side menu, sidebar and Post to tiles
  - Before: "Say hello and ask your first questions"
  - After: "Introduce yourself and your birds" / "Stel jezelf en je vogels voor"
- **Where:** Start here with no posts yet
  - Before: "Introductions and first questions land here. It's the easiest place to begin once the Flock opens."
  - After: "Introductions land here. It's the easiest place to begin once the Flock opens." / "Kennismakingen komen hier terecht. Het is de makkelijkste plek om te beginnen zodra de Flock opengaat."

### [#704](https://github.com/the-kya-project/perch-perfect-plan/pull/704) · Space descriptions, pinned posts and the Start here hint
Asked for by Brittany (Jan 1, 2027). The three descriptions and the hint are Brittany's words. The short versions and the pin wording are new, and all the Dutch needs a native read.
- **Where:** side menu, sidebar and Post to tiles (the shorter descriptions)
  - Before: "Introductions and first questions" / "Say hi and ask first questions"; "Questions, wins, and everyday life with your bird"; "Rescue, conservation, ways to help" / "Rescue needs and causes"
  - After: "Say hello and ask your first questions"; "Questions, small wins, and everyday life with your birds"; "Rescue, conservation, and ways to help"
- **Where:** Flock talk with no posts yet
  - Before: "Questions, wins, and everyday life with members' birds will gather here."
  - After: "Questions, small wins, and everyday life with members' birds will gather here."
- **Where:** pinned posts
  - After (new, everyone): "Pinned"
  - After (new, admins only): "Pin to the top of {space}" / "Unpin from {space}" / "Pinned to the top of {space}." / "Unpinned." / "Unpin a post first" / "{space} can have two pinned posts at a time. Unpin one to make room for this one." / "Waiting for review" / "Not showing right now" / "Unpin" / "Pin this post" / "We couldn't pin that. Try again." / "We couldn't unpin that. Try again."

### Branch `claude/legal-pages-0101` · 1.5 Legal pages
Asked for by Brittany (Jan 1, 2027). The two pages and the notice are her words. The Dutch needs a native read.
- **Where:** Home, once, for people who already have an account
  - After (hers): "We've updated our terms of service and privacy policy."
- **Where:** Delete your account
  - Before: "The unsubscribe link in any of our emails stops further email; to have the record deleted, email…"
  - After: "The unsubscribe link in our marketing emails stops those emails. To have the record deleted, email…"
  - After (new section, "If you have a Flock membership"): "You joined on our website. Deleting your account cancels your membership right away, and you won't be charged again. We don't refund the time you have left, except where our Terms of service say we do." / "You joined through Apple or Google. We can't cancel it for you, and deleting your account doesn't stop the charges. Cancel it first, in your iPhone's Settings or in Google Play."
  - After (what gets deleted): "Everything you shared in the Flock, our community: your profile, posts, comments, photos, reactions, votes, and journeys and their clips. This includes posts and comments you had already deleted."
  - After (what we keep): "Membership payment records. Stripe, our payment provider, keeps the record of what you paid on our website, because it's needed for tax and accounting. If you joined through Apple or Google, they keep their own record, and so does RevenueCat, which connects store purchases to our app." / "Chapter events you created and places you suggested. They stay for your chapter, without your name. We take out any online meeting link you added." / "If we ever paused or removed you from the Flock. We keep the dates, what we did, and which admin did it, without your name. We erase the reasons and any notes. If you were removed, we also keep a coded version of your email address, so it can't be used to rejoin."

### Branch `claude/legal-app-fixes-0101` · App fixes before the new terms and privacy policy
Asked for by Brittany (Jan 1, 2027). The gift pages' rule uses the words she approved on Dec 23, 2026. All the Dutch needs a native read.
- **Where:** after accepting a gift (each person sees only the line that's true for them)
  - Before: "It starts today." / "It starts when the time you already have ends, so none of it goes unused." / "Your dates: {start} to {end}."
  - After: "When you join the Flock, you'll get your full free trial first, then your full gift." / "Your free trial runs until {date}. Your gift starts that day and runs until {date}." / "It starts on {date}, when the time you've already paid for ends. Your next payment moves to {date}." / "It starts today and runs until {date}." / "It starts on {date}, when the time you already have ends, and runs until {date}." / "You pay through Apple, so your gift starts when that membership ends. It won't expire while you wait." (and Google Play) / "There's nothing to buy and no card to add."
- **Where:** joining with a gift
  - After (new): "Your free trial first, then your gift" / "Your free trial runs until {date}, and nothing is due today. Your gift starts that day and runs until {date}. To stay after that, it's {price}, and you can add a card any time before then. Without one, your membership pauses and you aren't charged."
- **Where:** the welcome screen
  - After (new): "Your free trial runs until {date}. Your gift starts that day and runs until {date}. There's nothing to pay, and we'll email you before then."
- **Where:** Membership in the apps, a gift with no dates yet
  - Before: "You have a gift membership, so there's nothing to buy. We'll email you when the Flock opens."
  - After: "You have a gift membership, so there's nothing to buy. Email {email} and we'll help you get started."
- **Where:** Membership summary, a gift not started
  - After: "Gift membership · starts after your free trial"
- **Where:** a chapter event whose creator deleted their account
  - After (leads and admins): "This event needs a host." / "The person who set it up has left." / "Once you're the host, add a new meeting link." / "I'll host it"; (everyone) "The link will be added soon."
  - After (email to Brittany): "A chapter event needs someone to take over"
- **Where:** the review queue, Remove
  - After: "Why are you removing it? We'll tell them." / "Tell them why"
- **Where:** the person's updates
  - After: "We removed something you posted. Reason: {reason}."
- **Where:** Settings, for members
  - After: "Membership and billing"
- **Where:** the Feed (can be closed) and Edit profile, for the owner of a shown bird whose photo we couldn't clean
  - After (new): "Members can't see {name}'s photo" / "We couldn't remove its location and camera details, so we don't show it in the Flock. Your photo is safe and still in the care app. To show one here, add a different photo." / "Change the photo"

### Branch `claude/scheduled-plan-switch-0101` · Moving to a cheaper plan waits for the paid time to end · **not merged yet**
- **Where:** Your account, under the plan's name, while a switch is waiting
  - After (Brittany's words, Jan 1, 2027): "Switches to the Flock, yearly, on Jun 28, 2027" / "Switches to Kya's Crew, yearly, on Jun 28, 2027" (and "monthly")
  - Dutch (needs a native read): "Gaat op {{date}} over op de Flock, jaarlijks"
- **Where:** the email 30 days before a yearly charge, only when the membership changes to monthly that day (approved by Brittany, Jan 1, 2027)
  - After (subject): "Your membership changes to monthly on September 1, 2028"
  - After: "Your membership changes to the Flock, monthly, on September 1, 2028. We'll charge $30.00 to the card you have on file that day, and the same amount every month after that until you cancel."
  - After: "If you'd like to update your card, change your plan, or cancel, you can do that in Membership and billing any time before September 1, 2028."

### Branch `claude/flock-first-time-flow` · The first-time flow
Asked for by Brittany (Jan 1, 2027). Her own wording is used word for word and isn't repeated here. These lines are new; she approved them on Jan 1, 2027, with the gift page's words changed to hers. All the Dutch needs a native read.
- **Where:** the account screen
  - After (gift): "Your gift is saved. Your membership is waiting for you."
  - After (founding): "Next, we'll bring you right back to claim your founding spot."
- **Where:** the invite page
  - After (no code): "Enter the code from your invite." / "Have a gift? Redeem a gift"
  - After (closed): "The Flock isn't open yet" / "Keep your invite and try it again once we're open. Until then, you can use Kya & Co., our free bird care app."
  - After (a code that can't be used): "About your invite" / "Try another code"
  - After (used during a trial, the date still moving): "Your code worked. You'll see your new date under Membership and billing within a few minutes."
- **Where:** the gift page
  - Before: "Redeem my gift" / "I have an account" / "There's nothing else you need to do."
  - After: "Accept your gift" / "I have a Kya & Co. account" / open: "Next, join the Flock. You'll read our guidelines and choose your chapter." / closed: "The Flock isn't open yet. Your gift is saved to your account, and we'll email you when it opens."
  - After (from a gift link): "Someone sent you a gift" / "It's a membership to the Flock, our community for people who love parrots."
- **Where:** the welcome screen
  - After (a card is saved, or it's set to end): "Your membership is free until {date}."
  - After (gift): "Your membership is a gift, and it runs until {date}. There's nothing to pay."
- **Where:** `/admin/codes` (English only)
  - After: "Copy invite link" / "Link copied" / "That looks like a gift code. Choose one that doesn't start with KYA."

### Branch `claude/flock-beta-codes` · Beta invite codes
Asked for by Brittany (Jan 1, 2027). All new, English and Dutch; the Dutch needs a native read.
- **Where:** the card on the chapter step, under the membership cards, and on Membership during a free trial
  - After: "Have an invite code?" / "It makes your first year in the Flock free." Saved: "Your invite is saved" / "Your first year in the Flock is free, from the day you join."
- **Where:** the pop-up
  - After: "Enter your invite code" / "Invite code" / "Use my code" / "Checking…". On a trial already: "Your free year is set" / "Your membership is now free until {date}." (or "Your code worked. Your new date will show on this page within a few minutes.")
- **Where:** a code that can't be used
  - After: "Every spot for this invite has been taken." / "This invite has ended." / "This invite isn't open right now." / "We couldn't find that code. Check the spelling and try again." Each is followed by "You can still join with 6 months free. You don't need a card." (the trial they'd get)
  - After: "You've already used an invite code on this account." / "That's a lot of tries. Wait an hour, then try again." / "Invite codes are for people who are new to the Flock, so this one can't be added to your account." / "This invite is for the Flock membership, so it can't be added to Kya's Crew." / "Your membership is set to end. Choose to keep it first, then add your code." / "We couldn't check that just now. Check your connection and try again."
- **Where:** before the year starts
  - After: "Your first year in the Flock is free" / "The Flock · 12 months free" / "Your first year is free, until {date}. You don't need a card, and we'll email you before the year is up. To stay after that, it's $30 a month, and you can add a card any time before then. Without one, your membership pauses and you aren't charged." / "Start my free year" / "Terms of Use"
  - After (the code stopped working meanwhile, on the confirmation): "This is the free trial you'd get without it."
- **Where:** `/admin/codes` (admins only, English): "Invite codes" and its labels

### Branch `claude/founder-keeps-price` · A founder can't switch away from the $15 price by accident
Asked for by Brittany (Jan 1, 2027). The line is one already used on the same screen, in English and Dutch, so there's no new Dutch.
- **Where:** Membership, under "Manage billing", for founding members with a card saved. Everyone else sees what they saw before.
  - Before: "Change your card or plan, or cancel, any time."
  - After: "Cancel your membership, or see your card and receipts."
- **Where:** the same screen, for the same members: the separate "Your account" link is gone, because "Manage billing" now opens that page.
- **Where:** Your account, for a member while the Flock is closed (the button's words are already used in the review queue, in English and Dutch)
  - Before: the page couldn't be opened
  - After: the last button says "Go to Home" instead of "Go to the Flock"

### Branch `claude/crew-yearly-439` · Kya's Crew yearly is $439 on the website
Asked for by Brittany (Jan 1, 2027). Only amounts change, no sentences, so there's no new Dutch.
- **Where:** the join cards (and the same cards in the iPhone app in the US, where Join opens our website)
  - Before: "$36.67 a month", "$439.99 billed yearly after your trial"
  - After: "$36.58 a month", "$439 billed yearly after your trial"
- **Where:** checkout
  - Before: "$439.99 billed yearly. Save $100."
  - After: "$439 billed yearly. Save $101."
- **Where:** the confirmation page, Your account, Membership and the renewal emails
  - Before: $439.99 a year
  - After: $439 a year (totals in checkout and emails are written $439.00, like every other amount there)
- **The App Store and Google Play stay at $439.99,** so the legal text needs a line again saying the price in the apps can differ from the website's. That's for the final legal text (1.5).

### Branch `claude/founding-join-store-chapter` · 1.25 Last fixes after staging testing
- **No new wording in the app.** Two approved messages now show in more places:
  - **Founding confirmation:** "The Flock is open, so you can join now. …" and Join the Flock show whenever the join page would let that person join, even with opening day still ahead. Everyone else still sees "We'll email you before the Flock opens. …"
  - **In-app purchase screen:** "We couldn't check your chapter", with Try again, is the website's own message.
- **Where:** Legal draft (`docs/legal/drafts/2026-11-flock-legal-update.md`), **not published, for the lawyer's read**
  - Before: "Founding: $15 a month for life, the first 50 people, no closing date. … If a founding membership ends, the founding price ends with it."
  - After: "Founding: $15 a month for as long as they stay a member, the first 50 people, no closing date. … If a founding membership pauses, the price waits for them. It ends only if the membership is canceled and runs out."
  - Before: "Founding members pay $15 a month for life once billing starts after July 6, 2027."
  - After: "Founding members pay $15 a month for as long as they stay a member, once billing starts after July 6, 2027."
  - Before: "If your founding membership ends, the founding price ends with it. Rejoining later is at the regular price."
  - After: "If your founding membership pauses, your founding price waits for you. It ends only if your membership is canceled and runs out. Rejoining after that is at the regular price."

### Branch `claude/pensive-sagan-ng9unz` (no PR yet) · 1.25 Small fixes after staging testing
- **Still needs:** Brittany's read of the English, and a native Dutch speaker's read.
- **Where:** Founding page (price box)
  - Before: "After that, your founding price is $15 a month for life."
  - After: "After that, your founding price is $15 a month for as long as you stay a member."
    - Dutch: "Daarna is je oprichtersprijs $15 per maand zolang je lid blijft."
- **Where:** Founding page (link preview)
  - Before: "…then it's $15 a month for life."
  - After: "…then it's $15 a month for as long as you stay a member."
    - Dutch: "…en kost daarna $15 per maand zolang je lid blijft."
- **Where:** Founding confirmation, the price
  - Before: "After your free trial, your price is $15 a month, locked in for life."
  - After: "After your free trial, your price is $15 a month for as long as you stay a member."
    - Dutch: "Na je gratis proefperiode is je prijs $15 per maand zolang je lid blijft."
- **Where:** Membership, a founder's line (English only)
  - Before: "Founding · $15/mo for life"
  - After: "Founding · $15 a month for as long as you stay a member"
- **Where:** Founding confirmation, once the Flock is open to them (with a Join the Flock button)
  - Before: "We'll email you before the Flock opens. Your membership starts with a free trial, and we'll tell you well before billing begins."
  - After: "The Flock is open, so you can join now. Your membership starts with a free trial, and we'll tell you well before billing begins."
    - Dutch: "De Flock is open, dus je kunt nu lid worden. Je lidmaatschap begint met een gratis proefperiode, en we laten het je ruim van tevoren weten als het betalen begint."
- **Where:** Last guidelines page, for someone who hasn't joined yet
  - Before: "I agree, take me to the Flock"
  - After: "I agree, continue"
    - Dutch: "Ik ga akkoord, ga verder"
- **Where:** Membership, when we can't check their chapter (the text and Try again are existing lines)
  - Before: new
  - After: "We couldn't check your chapter"
    - Dutch: "We konden je afdeling niet controleren"
- **Where:** After redeeming a gift
  - Before: "Six months in the Flock are yours. If you're on a free trial or already a member, your gift starts when that time ends, so none of it goes unused." (and the year version)
  - After: "Six months in the Flock are yours." / "A year in the Flock is yours."
    - Dutch: "Zes maanden in de Flock zijn van jou." / "Een jaar in de Flock is van jou."
- **Where:** Under the gift's dates, one of these
  - Before: new
  - After: "It starts today."
    - Dutch: "Het begint vandaag."
- **Where:** Under the gift's dates, one of these
  - Before: new
  - After: "It starts when the time you already have ends, so none of it goes unused."
    - Dutch: "Het begint als de tijd die je al hebt afloopt, zodat er niets verloren gaat."

### Branch `claude/pensive-sagan-ng9unz` (no PR yet) · 1.25 Rescue months are added to the free trial
- **Still needs:** Brittany's read of the English, and a native Dutch speaker's read. Each line with a number also has a one-month version.
- **Before:** these places said an adoption gives "six months in the Flock, free", or that the free months start once it's confirmed. The approval card said "From {{name}}".
- **Where:** The code banner (join step, gift code page, rescue code page)
  - "Adopted from a partner rescue? Your code adds free months to your free trial."
    - Dutch: "Geadopteerd via een partneropvang? Met je code krijg je extra gratis maanden bij je gratis proefperiode."
- **Where:** Join step and Membership, before joining
  - "Once it's confirmed, usually within a day or two, we'll add {{count}} months to your free trial."
    - Dutch: "Zodra het is bevestigd, meestal binnen een dag of twee, voegen we {{count}} maanden toe aan je gratis proefperiode."
  - "Once it's confirmed, usually within a day or two, you'll get {{count}} more free months."
    - Dutch: "Zodra het is bevestigd, meestal binnen een dag of twee, krijg je {{count}} extra gratis maanden."
  - "It adds {{count}} months to your free trial."
    - Dutch: "Je gratis proefperiode wordt {{count}} maanden langer."
  - "It gives you {{count}} free months in the Flock."
    - Dutch: "Je krijgt {{count}} gratis maanden in de Flock."
  - "Once it's confirmed, usually within a day or two, you can start your free trial with {{count}} months added to it. We wait so you get all of them. Come back here then to join."
    - Dutch: "Zodra het is bevestigd, meestal binnen een dag of twee, kun je je gratis proefperiode starten, met {{count}} maanden extra. We wachten, zodat je ze allemaal krijgt. Kom dan hier terug om lid te worden."
  - "Once it's confirmed, usually within a day or two, you can start your free trial with your adoption's free months added to it. We wait so you get all of them. Come back here then to join."
    - Dutch: "Zodra het is bevestigd, meestal binnen een dag of twee, kun je je gratis proefperiode starten, met de extra gratis maanden van je adoptie. We wachten, zodat je ze allemaal krijgt. Kom dan hier terug om lid te worden."
  - "Your adoption adds {{count}} months to your free trial. It all starts the day you join."
    - Dutch: "Door je adoptie wordt je gratis proefperiode {{count}} maanden langer. Alles begint op de dag dat je lid wordt."
- **Where:** The confirmation before joining ("{{count}} months" and "{{count}} days" fill the gaps)
  - "This is your free trial of {{trial}}, with {{adoption}} added for your rescue adoption."
    - Dutch: "Dit is je gratis proefperiode van {{trial}}, met {{adoption}} extra voor je adoptie via de opvang."
  - "This is your free trial, with {{adoption}} added for your rescue adoption."
    - Dutch: "Dit is je gratis proefperiode, met {{adoption}} extra voor je adoptie via de opvang."
  - "This is {{adoption}} for your rescue adoption."
    - Dutch: "Dit is {{adoption}} voor je adoptie via de opvang."
- **Where:** The "being confirmed" page
  - "Once we confirm the adoption, you can start your free trial with {{count}} months added to it. We wait so you get all of them."
    - Dutch: "Zodra we de adoptie hebben bevestigd, kun je je gratis proefperiode starten, met {{count}} maanden extra. We wachten, zodat je ze allemaal krijgt."
  - "Your free trial carries on as it is. Once we confirm the adoption, we'll add {{count}} months to the end of it."
    - Dutch: "Je gratis proefperiode loopt gewoon door. Zodra we de adoptie hebben bevestigd, komen er {{count}} maanden bij aan het einde."
  - "Your membership carries on as it is. Once we confirm the adoption, we'll add {{count}} free months to it."
    - Dutch: "Je lidmaatschap loopt gewoon door. Zodra we de adoptie hebben bevestigd, voegen we er {{count}} gratis maanden aan toe."
- **Where:** The welcome
  - "{{rescue}} confirmed {{bird}}'s adoption. That adds {{count}} months to your free trial."
    - Dutch: "{{rescue}} heeft de adoptie van {{bird}} bevestigd. Je gratis proefperiode wordt daardoor {{count}} maanden langer."
  - "{{rescue}} confirmed {{bird}}'s adoption. That gives you {{count}} more free months in the Flock."
    - Dutch: "{{rescue}} heeft de adoptie van {{bird}} bevestigd. Je krijgt daardoor {{count}} extra gratis maanden in de Flock."
  - "Your free trial and the added months start the day you join."
    - Dutch: "Je gratis proefperiode en de extra maanden beginnen op de dag dat je lid wordt."
- **Where:** Admin: the approval card and the Rescue partners page
  - "Admin · each approved adoption adds free months to the free trial"
    - Dutch: "Beheer · elke goedgekeurde adoptie voegt gratis maanden toe aan de gratis proefperiode"
  - "Adopter"
    - Dutch: "Adoptant"
  - "Email"
    - Dutch: "E-mail"
  - "No name on this account"
    - Dutch: "Geen naam bij dit account"
  - "Sent {{when}}"
    - Dutch: "Verstuurd: {{when}}"
  - "Approving adds {{count}} months to their free trial."
    - Dutch: "Goedkeuren voegt {{count}} maanden toe aan de gratis proefperiode."
  - "Approving gives them {{count}} more free months in the Flock."
    - Dutch: "Goedkeuren geeft diegene {{count}} extra gratis maanden in de Flock."
- **Where:** The apps, while an adoption is being confirmed
  - "Your adoption is being confirmed, usually within a day or two, so there's nothing to buy. Once it's confirmed, we'll add your rescue's free months to your free trial."
    - Dutch: "Je adoptie wordt bevestigd, meestal binnen een dag of twee, dus je hoeft niets te kopen. Daarna voegen we de gratis maanden van de opvang toe aan je gratis proefperiode."
- **Where:** The email to Brittany when a charge couldn't be moved (English only)
  - Before: "A member has a gift or a rescue code, and moving their next charge in Stripe didn't work."
  - After: "A member has a gift, or free months to add for a rescue adoption, and moving their next charge in Stripe didn't work."

### Branch `claude/pensive-sagan-ng9unz` (no PR yet) · 1.25 Community names never come from an email
- **Still needs:** Brittany's read of the English, and a native Dutch speaker's read.
- **Where:** The join step, and a screen of its own for someone already in, only for a person with no name (or one made from their email).
  - "What should members call you?"
    - Dutch: "Hoe mogen leden je noemen?"
  - "Choose your name before you go in. You can change it any time."
    - Dutch: "Kies je naam voordat je naar binnen gaat. Je kunt hem altijd wijzigen."
  - "Your name in the community"
    - Dutch: "Je naam in de community"
  - "Enter the name you'd like members to see." (also on Edit profile)
    - Dutch: "Vul de naam in die leden te zien krijgen."
  - "Use a name, not an email address." (also on Edit profile)
    - Dutch: "Gebruik een naam, geen e-mailadres."
- **Where:** The care app, for a household member who never gave a name. **Current users would see this once it merges.** Home, Account, the bird page and the new-helper welcome used the first part of their email.
  - Before: "You and robin.t84" · After: "You and someone" (or "Someone", "An owner", words already in use)

### Branch `claude/pensive-sagan-ng9unz` (no PR yet) · 1.25 Canceling without a card
- **Still needs:** Brittany's read of the English, and a native Dutch speaker's read.
- **Where:** Membership and billing on the website, under every membership that hasn't been canceled, as the line under a new "Your account" link (words already in use).
  - "Cancel your membership, or see your card and receipts."
    - Dutch: "Zeg je lidmaatschap op, of bekijk je kaart en bonnen."
- **Where:** Your account, above "Cancel membership", for founding members only (Brittany asked for the line, Dec 29, 2026).
  - "If you cancel, you can change your mind until your membership ends. After that, your founding price is gone for good, even if you join again."
    - Dutch: "Als je opzegt, kun je je bedenken tot je lidmaatschap eindigt. Daarna ben je je oprichtersprijs voorgoed kwijt, ook als je opnieuw lid wordt."

### Branch `claude/pensive-sagan-ng9unz` (no PR yet) · 1.25 A founder whose price can't load
- **Still needs:** Brittany's read of the English, and a native Dutch speaker's read.
- **Where:** `/flock/join` and Membership and billing on the website, for a founding member, only when the founding price can't be read. Replaces the founding screen with its price left blank.
  - "We can't show your founding price right now"
    - Dutch: "We kunnen je oprichtersprijs nu niet laten zien"
  - "Your founding spot and price are still yours. Nothing has started, and nothing was charged."
    - Dutch: "Je oprichtersplek en -prijs blijven van jou. Er is niets gestart en er is niets afgeschreven."
  - "Try again in a moment. If it keeps happening, write to brittany@thekyaproject.com and we'll sort it out."
    - Dutch: "Probeer het zo opnieuw. Blijft het gebeuren, schrijf dan naar brittany@thekyaproject.com. Dan lossen we het op."

### [#671](https://github.com/the-kya-project/perch-perfect-plan/pull/671) · Delete some of your data and keep your account · **merged on Brittany's approval (Dec 27, 2026)**
- **Still needs:** a native Dutch speaker's read of the fifteen Dutch lines below.
- **Where:** a new section on the Delete your account page, after "How to request deletion" (`/delete-account#delete-some-data`)
  - "Delete some of your data and keep your account"
    - Dutch: "Een deel van je gegevens verwijderen en je account houden"
  - "You can delete these in the Kya & Co. app at any time:"
    - Dutch: "Dit kun je op elk moment zelf verwijderen in de Kya & Co.-app:"
  - "A bird, and everything logged for it. Open the bird's page, scroll to the bottom, and tap Delete [your bird's name]."
    - Dutch: "Een vogel, met alles wat ervoor is genoteerd. Open de pagina van de vogel, scrol naar onderen en tik op [naam van je vogel] verwijderen."
  - "A journal entry. On the bird's page, tap Journal, open the entry, tap Edit, then tap Delete entry."
    - Dutch: "Een dagboeknotitie. Tik op de pagina van de vogel op Dagboek, open de notitie, tik op Bewerken en daarna op Notitie verwijderen."
  - "A weight. On the bird's page, tap Weight, tap the weight in the history, then tap Delete."
    - Dutch: "Een gewicht. Tik op de pagina van de vogel op Gewicht, tik op het gewicht in de geschiedenis en daarna op Verwijderen."
  - "A health check. Tap Health, open the check, then tap Delete this check."
    - Dutch: "Een gezondheidscheck. Tik op Gezondheid, open de check en tik op Deze check verwijderen."
  - "A video clip in a care plan. On the bird's page, tap Care plan, then Tips. Tap Edit next to the clip, then Remove. The clip of your bird's normal behavior is under Health instead."
    - Dutch: "Een videoclip in een verzorgingsplan. Tik op de pagina van de vogel op Verzorgingsplan en daarna op Tips. Tik naast de clip op Bewerken en daarna op Verwijderen. De clip van het normale gedrag van je vogel staat onder Gezondheid."
  - "A sit. Tap Sits. For a current or upcoming sit, tap Edit sit, then Delete sit. For a past sit, open it and tap Delete this sit. Health checks and weights logged during the sit stay with your bird."
    - Dutch: "Een oppasperiode. Tik op Oppasperiodes. Bij een huidige of komende oppasperiode tik je op Oppasperiode bewerken en daarna op Oppasperiode verwijderen. Een eerdere oppasperiode open je, en dan tik je op Deze oppasperiode verwijderen. Gezondheidschecks en gewichten uit de oppasperiode blijven bij je vogel staan."
  - "Your saved emergency contacts. On Home, tap the settings (gear) icon, then Emergency info. Tap a contact, clear the details, and tap Save."
    - Dutch: "Je opgeslagen noodcontacten. Tik op Home op het instellingenicoon (tandwiel) en daarna op Noodinformatie. Tik op een contact, maak de velden leeg en tik op Opslaan."
  - "Only a bird's owner can delete its journal entries, weights and health checks."
    - Dutch: "Alleen de eigenaar van een vogel kan de dagboeknotities, gewichten en gezondheidschecks van die vogel verwijderen."
  - "This covers photos and PDFs too. When you remove or replace one, or delete what it's attached to, it disappears from the app right away. We then erase the file from our storage within a few days, unless something else in the app still uses it. If you delete a whole bird, its files are erased right away."
    - Dutch: "Dit geldt ook voor foto's en pdf's. Als je er een weghaalt of vervangt, of verwijdert waar die bij hoort, verdwijnt die meteen uit de app. Daarna wissen we het bestand binnen een paar dagen uit onze opslag, tenzij iets anders in de app het nog gebruikt. Verwijder je een hele vogel, dan worden de bestanden van die vogel meteen gewist."
  - "To have anything else deleted, email brittany@thekyaproject.com from the address registered to your account, with the subject "Delete some of my data", and tell us what you'd like removed. We'll confirm your request and complete it within 30 days."
    - Dutch: "Wil je iets anders laten verwijderen? Mail dan naar brittany@thekyaproject.com vanaf het e-mailadres van je account, met als onderwerp "Verwijder een deel van mijn gegevens", en vertel ons wat we moeten verwijderen. We bevestigen je verzoek en ronden het binnen 30 dagen af."
  - "Deleted records may stay in our encrypted daily backups for up to seven days. We keep gift payment records because we need them for our tax and accounting records."
    - Dutch: "Verwijderde gegevens kunnen tot zeven dagen in onze versleutelde dagelijkse back-ups blijven staan. We bewaren betaalgegevens van cadeaus, omdat we die nodig hebben voor onze belastingzaken en boekhouding."
- **Where:** changed lines elsewhere on the same page
  - Before: "Everything listed below is removed as soon as you confirm"
  - After: "There is no waiting period and no recovery step. Everything listed under "What gets deleted" is removed as soon as you confirm, and you are signed out."
    - Dutch: "Er is geen wachttijd en geen herstelmogelijkheid. Alles onder "Wat er wordt verwijderd" wordt verwijderd zodra je bevestigt, en je wordt uitgelogd."
  - "Last updated: 27 December 2026." (set to the day it merges)
    - Dutch: "Laatst bijgewerkt: 27 december 2026."

### [#680](https://github.com/the-kya-project/perch-perfect-plan/pull/680) · 2.14 Pausing and removing Flock members · **not merged yet**
- **English approved by Brittany (Dec 23, 2026).**
- **Still needs:** a native Dutch speaker's read of all the Dutch (`flock.standing.*`, `flock.standingAdmin.*` and `founding.removed` in `nl.jsonc`; `email.standing.*` in `emails.nl.jsonc`). Everything else is worded as in [the approved spec and mockups](flock/specs/removing-members.md).
- **Where:** community guidelines, "When someone breaks the rules" (approved wording)
  - Before: "Most of the time, it starts with a private note from the Kya team. If it keeps happening, the content comes down, then the member's account is paused for 30 days, and after that they're removed from the Flock. Harassment, hateful content, animal cruelty, sharing someone's personal information, and selling birds lead straight to removal. Anyone removed from the Flock gets a refund for the unused part of their membership."
  - After: the three approved paragraphs, starting "Most of the time, it starts with a private note from the Kya team. If it keeps happening, the content comes down, then the member is paused for 30 days, which means they can read the Flock but can't post or take part."
- **All of these are new:**
- **Where:** the removed screen, Google Play version (the mockup showed Apple only)
  - "Cancel your membership with Google Play" / "You joined through Google Play, so you'll need to cancel it there. Until you do, Google will keep charging you."
  - "Open Google Play, tap your profile picture, then Payments & subscriptions, then Subscriptions." / "Tap Kya & Co., then Cancel subscription." / "Ask Google for a refund at your Google Play order history. Google decides whether to give one."
- **Where:** the removed screen, other membership cases
  - Trial: "Your free trial has ended, and you won't be charged."
  - Stripe hasn't confirmed: "We're canceling it, and we'll refund anything you're charged in the meantime."
  - Part already refunded: "We'll refund the rest of your last payment, {amount}, to the card you paid with."
  - After 180 days: "Your posts and comments, and the comments and reactions on your journeys, have been deleted for good."
- **Where:** Journeys, for someone who's been let back in
  - "Share your journeys again?" / "They're "Just me" now. Share the ones you'd like the community to see, and their comments and reactions come back with them."
  - A journey that can't be shared: "This journey can't be shared with the community right now."
- **Where:** the founding page and the rescue code step, for a removed member
  - "This account can't join the Flock, so it can't claim a founding spot. If you have a question about this, write to {email}."
  - "This account can't join the Flock."
- **Where:** email to a member whose pause you end early, "Your pause in the Flock has ended"
  - "The Kya team ended your pause early, so you can post, comment and take part in the Flock again."
- **Where:** email to someone you let back in, "You can rejoin the Flock"
  - "The Kya team has let you back in, so this account can join the Flock again. Membership doesn't restart by itself. Whether to join again is up to you."
  - Within 180 days: "Once you've joined, the posts and comments that were hidden will show again. Journeys you'd shared stay "Just me" until you choose to share them."
- **Where:** emails to you
  - "Fixed: a removed member's membership is canceled": "Stripe has now confirmed that their membership is canceled. They won't be charged again, and there's nothing to refund."
  - "A removed member has time left on a gift", sent when a gift is the only thing left to decide
- **Where:** "Paused and removed" (admins only)
  - "Someone who deleted their account" / "We keep only a coded version of a removed member's email address, so type it to look it up."
  - Letting someone back in: "They can join again, with a new membership. Their posts and comments come back, and they choose which journeys to share again. We'll tell them by email."
  - Ending a pause: "They can post and take part again right away. We'll tell them by email."

### [#681](https://github.com/the-kya-project/perch-perfect-plan/pull/681) · The apps never sell a membership to someone who already has one coming
- **English approved by Brittany (Dec 23, 2026). Still needs:** a native Dutch speaker's read of the six Dutch lines below.
- **Where:** Membership and billing in the iPhone and Android apps, in place of the plans. Hidden while `BILLING_ENABLED` and `IAP_ENABLED` are off, except the last line, which the apps' Membership and billing screen (the Community, admins only today) also shows when the request itself fails.
  - Founder
    - Before (iPhone): "Your founding price is set up on the Kya & Co. website, not in the app."
    - Before (Android): "Your founding price is set up on the Kya & Co. website at app.thekyaproject.com."
    - After: "You have a founding spot, so there's nothing to buy here. Email brittany@thekyaproject.com and we'll help you set up your founding membership."
    - Dutch: "Je hebt een oprichtersplek, dus je hoeft hier niets te kopen. Mail naar brittany@thekyaproject.com en we helpen je om je oprichterslidmaatschap te regelen."
  - Gift, not started (new): "You have a gift membership, so there's nothing to buy. Your gift time starts on {{date}}. Want to join before then? Email brittany@thekyaproject.com and we'll help you get in."
    - Dutch: "Je hebt een cadeaulidmaatschap, dus je hoeft niets te kopen. Je cadeau gaat in op {{date}}. Wil je eerder meedoen? Mail naar brittany@thekyaproject.com en we helpen je om binnen te komen."
  - Gift, no date yet (new): "You have a gift membership, so there's nothing to buy. We'll email you when the Flock opens."
    - Dutch: "Je hebt een cadeaulidmaatschap, dus je hoeft niets te kopen. We mailen je als de Flock opengaat."
  - Gift, running (new): "Your gift membership covers you until {{date}}, so there's nothing to buy."
    - Dutch: "Je cadeaulidmaatschap loopt tot {{date}}, dus je hoeft niets te kopen."
  - Rescue adopter (new): "Your rescue adoption is confirmed, so there's nothing to buy. Email brittany@thekyaproject.com and we'll help you get started."
    - Dutch: "Je adoptie is bevestigd, dus je hoeft niets te kopen. Mail naar brittany@thekyaproject.com en we helpen je op weg."
  - Couldn't check (new): "We couldn't check your membership just now. Check your connection and try again."
    - Dutch: "We konden je lidmaatschap nu niet controleren. Controleer je verbinding en probeer het opnieuw."

### [#669](https://github.com/the-kya-project/perch-perfect-plan/pull/669) · Legal pages: gifts, the waitlist and email tracking · **merged on Brittany's approval (Dec 23, 2026)**
- **English approved by Brittany (Dec 23, 2026). Still needs:** a native Dutch speaker's read of the four Dutch lines below. The privacy policy itself is English only.
- **Where:** the Delete your account page, "What we keep, and for how long"
  - "Some records outlive the deletion:"
    - Dutch: "Sommige gegevens blijven na de verwijdering bestaan:"
  - "Gift payment records. If you bought or received a gift membership, we and Stripe, our payment provider, keep the record of that purchase, because we need it for our tax and accounting records. It can include the buyer's name and email address, and the recipient's name, email address, and gift message."
    - Dutch: "Betaalgegevens van cadeaus. Als je een cadeaulidmaatschap hebt gekocht of gekregen, bewaren wij en Stripe, onze betaalprovider, de gegevens van die aankoop, omdat we die nodig hebben voor onze belastingzaken en boekhouding. Daar kunnen de naam en het e-mailadres van de koper in staan, en de naam, het e-mailadres en het cadeaubericht van de ontvanger."
  - "Waitlist sign-up. If you joined our waitlist, your answers stay until you ask us to delete them. Email brittany@thekyaproject.com and we'll do that for you."
    - Dutch: "Aanmelding voor de wachtlijst. Als je je hebt aangemeld voor onze wachtlijst, blijven je antwoorden bewaard tot je ons vraagt ze te verwijderen. Mail naar brittany@thekyaproject.com en we doen dat voor je."
  - "Last updated: 23 December 2026."
    - Dutch: "Laatst bijgewerkt: 23 december 2026."

### [#663](https://github.com/the-kya-project/perch-perfect-plan/pull/663) · Deleting an account cancels its Stripe membership · **merged on Brittany's approval (Dec 23, 2026)**
- **English approved by Brittany (Dec 23, 2026). Still needs:** a native Dutch speaker's read of the three Dutch lines below.
  - Delete account, billed by Apple: "Your Flock membership is billed through Apple. Deleting your account doesn't cancel it. Cancel it in your iPhone's Settings, under your name, then Subscriptions." (your wording)
    - Dutch: "Je Flock-lidmaatschap wordt via Apple betaald. Als je je account verwijdert, wordt het niet opgezegd. Zeg het op in Instellingen op je iPhone: tik op je naam en dan op Abonnementen."
  - Delete account, billed by Google Play: "Your Flock membership is billed through Google Play. Deleting your account doesn't cancel it. Cancel it in Google Play, under Payments and subscriptions." (your wording)
    - Dutch: "Je Flock-lidmaatschap wordt via Google Play betaald. Als je je account verwijdert, wordt het niet opgezegd. Zeg het op in Google Play, onder Betalingen en abonnementen."
  - When a cancellation can't be confirmed (approved as written): "We couldn't confirm that any paid membership is canceled, so we haven't deleted your account. Please try again, or email brittany@thekyaproject.com."
    - Dutch: "We konden niet bevestigen dat een eventueel betaald lidmaatschap is opgezegd, dus we hebben je account niet verwijderd. Probeer het opnieuw of mail naar brittany@thekyaproject.com."

### Dutch not written yet
- **English approved by Brittany (Dec 12, 2026). Still needs:** the Dutch written, then a native speaker's read, for the trial reminder email and trial-first billing screens ([#628](https://github.com/the-kya-project/perch-perfect-plan/pull/628)), membership in the apps ([#638](https://github.com/the-kya-project/perch-perfect-plan/pull/638)) and the share card wording in section 7 of `docs/share-card-customization.md` ([#616](https://github.com/the-kya-project/perch-perfect-plan/pull/616), [#617](https://github.com/the-kya-project/perch-perfect-plan/pull/617), [#618](https://github.com/the-kya-project/perch-perfect-plan/pull/618), [#619](https://github.com/the-kya-project/perch-perfect-plan/pull/619)). Dutch readers see the English until then.

### [#615](https://github.com/the-kya-project/perch-perfect-plan/pull/615) · 1.21 and 1.22 Billing in the apps, Dutch draft
- **English approved by Brittany (Nov 29, 2026). Still needs:** a native Dutch speaker's read of the Dutch half of [`docs/flock/specs/app-billing-copy.md`](flock/specs/app-billing-copy.md), and an answer to its three questions:
  - Is "Je bent gratis lid tot [date]" natural for "You're free until [date]"?
  - Does "de extra week" work as a name for the grace period?
  - Is "gepauzeerd" right for a membership that has run out?

### [#609](https://github.com/the-kya-project/perch-perfect-plan/pull/609) · Native Save to Photos, iPhone permission text
- **English approved by Brittany. Still needs:** a native Dutch speaker's read, before the next store build: "Kya & Co. bewaart de kaarten die je maakt in je Foto's."

### [#606](https://github.com/the-kya-project/perch-perfect-plan/pull/606) · Share cards: Save to Photos, Dutch
- **English approved by Brittany (Nov 29, 2026). Still needs:** a native Dutch speaker's read:
  - "Save to Photos" → "Bewaar in Foto's"
  - "Save image" → "Afbeelding bewaren"
  - "Tap Save Image in the menu that opens to add the card to your Photos." → "Tik in het menu dat opent op Bewaar afbeelding om de kaart aan je Foto's toe te voegen."
  - "Saved to your Photos." → "Bewaard in je Foto's."
  - "Kya & Co. can't add photos yet" → "Kya & Co. mag nog geen foto's toevoegen"
  - "To save cards, open Settings, tap Kya & Co., then Photos, and choose Add Photos Only." → "Om kaarten te bewaren: open Instellingen, tik op Kya & Co., dan Foto's, en kies Alleen foto's toevoegen."
  - "To save cards, open Settings, tap Apps, then Kya & Co., then Permissions, and allow Photos." → "Om kaarten te bewaren: open Instellingen, tik op Apps, dan Kya & Co., dan Rechten, en sta Foto's toe."

### [#648](https://github.com/the-kya-project/perch-perfect-plan/pull/648) · CD9 The "Get the app" card (admins only, desktop browsers) · **merged Dec 7, 2026, on Brittany's "merge on e2e" without screenshots; the Dutch hasn't been read by a native speaker yet**
- **English approved by Brittany (Dec 12, 2026). Still needs:** a native Dutch speaker's read of the Dutch below.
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

### [#643](https://github.com/the-kya-project/perch-perfect-plan/pull/643) · CD6 The Journeys grid page (admins only, desktop windows) · **merged on Brittany's OK without screenshots (Dec 2, 2026); Dutch not yet read by a native speaker**
- **English approved by Brittany (Dec 12, 2026). Still needs:** a native Dutch speaker's read of the Dutch below.
- **Where:** Journeys, the band under the title (only when the community's journeys are shown)
  - Before: new
  - After: "What members are teaching their birds, and how they're doing it." (the mockup's line; Dutch "Wat leden hun vogels leren, en hoe ze dat aanpakken.")
- **Where:** Journeys, the titles in Your journeys and on the grid's cards
  - Before: "[Bird] · [skill]" (the phone's, kept for finished journeys)
  - After: "[Bird] is learning [skill]" for journeys still going (the mockup's; Dutch "[Bird] leert [skill]"). CD4 (#641) adds the same words under its own key for the Feed's right-hand column.
- Reused, no new wording: "Start a journey" (Add something's), "Your journeys", "From the Flock", "Following", "Everyone", "Post an update", "Filter journeys" (the switch's label for screen readers), the phone's "Last posted…", "Paused" and "Learned it" lines.

### [#641](https://github.com/the-kya-project/perch-perfect-plan/pull/641) · CD4 The Feed's desktop layout and right-hand column (admins only, desktop windows) · **merged on Brittany's OK without screenshots (Dec 2, 2026); Dutch not yet read by a native speaker**
- **English approved by Brittany (Dec 12, 2026). Still needs:** a native Dutch speaker's read of the Dutch below.
- **Where:** the right-hand column's "Your journeys" card, each journey
  - Before: new
  - After: "{{bird}} is learning {{skill}}", e.g. "Echo is learning step up" (Dutch "{{bird}} leert {{skill}}")
- **Where:** the right-hand column's chapter card, under the event
  - Before: new
  - After: "See the chapter" (Dutch "Bekijk de afdeling")
- Everything else reuses existing wording: the prompt is New post's body placeholder, "Ask a question, share what worked, or say hello." (the mockup has no full stop); "Today's idea", "Share how it went" (the idea page's button) or "See how everyone did" once you've answered; "[chapter] chapter"; "Online"; "Your journeys"; "Post an update"; "Last posted 2 days ago" and the other "Last posted…" lines from "Post an update for…".

### [#593](https://github.com/the-kya-project/perch-perfect-plan/pull/593) · Dutch for the new English lines · **merged on Brittany's OK (Nov 28, 2026), not yet read by a native speaker**
- **English approved by Brittany (Dec 12, 2026). Still needs:** a native Dutch speaker's read of the Dutch below.
133 lines, all new Dutch, listed English next to Dutch in [`docs/translations/nl-2026-11-28-new-lines.md`](translations/nl-2026-11-28-new-lines.md). For a native speaker's read.
- **Where:** the guidelines walk-through (44) and full guidelines page (45), the flag sheets (29), the join step (3) and guidelines link (1), all in the Flock; the weather cards on Home and the home postcode in Account (11, behind the `weather_cards` switch).
- **Terms:** "flag" is "melden" ("Meld dit bericht"), the same word as "report"; the promises Dutch-speaking members agree to are in the walk-through section of the list.

### [#586](https://github.com/the-kya-project/perch-perfect-plan/pull/586) · Dutch wording gaps from #582 · **merged on Brittany's OK (Nov 28, 2026)**
- **English approved by Brittany (Dec 12, 2026). Still needs:** a native Dutch speaker's read of the Dutch below.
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

### [#582](https://github.com/the-kya-project/perch-perfect-plan/pull/582) · Dutch for everything still in English · **merged on Brittany's OK (Nov 28, 2026), not yet read by a native speaker**
- **English approved by Brittany (Dec 12, 2026). Still needs:** a native Dutch speaker's read of the Dutch below.
1,535 lines, too many to list here: every one, English next to Dutch, is in [`docs/translations/nl-2026-11-28.md`](translations/nl-2026-11-28.md), grouped by screen. For a native speaker's read.
- **Where:** the whole Flock (journeys, posts, chapter, events, places, pods, challenges, votes, library, badges, review and admin screens); the public `/founding` page (48 lines, all English until now); care badges (behind their switch); the weight-baseline lines (draft, behind their switch); a few live care-app lines (6 weight, 16 sitter-check, 2 dashboard, 4 sit form and link); and the emails: sign-in and confirmation (35, the old Dutch kept where it still matched) and gifts (40).
- **Terms:** journey = traject (tab "Trajecten"), chapter = afdeling, chapter lead = afdelingsleider, comment = reactie, reactions = aanmoedigingen, buddy pod = buddygroep, challenge = uitdaging, Today's idea = Idee van de dag, review queue = beoordelingslijst, Resources tab = Bronnen, avian vet = vogeldierenarts, free season = de gratis periode. Brand names stay (Do good, Founding 50, Kya's Crew).
- **Badge names (new):** Vaste weger, Klaar voor de oppas, Trajectafronder, Trucjesster, Uitdagingskampioen, Goede buur.

### [#579](https://github.com/the-kya-project/perch-perfect-plan/pull/579) · Chapter names in Dutch · **merged on Brittany's OK (Nov 28, 2026), not yet read by a native speaker**
- **English approved by Brittany (Dec 12, 2026). Still needs:** a native Dutch speaker's read of the Dutch below.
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
- **English approved by Brittany (Dec 12, 2026). Still needs:** a native Dutch speaker's read of the Dutch below.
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

### [#574](https://github.com/the-kya-project/perch-perfect-plan/pull/574) · 1.16 Rescue partner codes, Dutch · **merged on Brittany's OK (Nov 28, 2026), not yet read by a native speaker**
- **English approved by Brittany (Dec 12, 2026). Still needs:** a native Dutch speaker's read of the Dutch below.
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

### [#533](https://github.com/the-kya-project/perch-perfect-plan/pull/533) · 1.14a Card step and checkout design
- **English approved by Brittany (Dec 12, 2026). Still needs:** a native Dutch speaker's read of the Dutch below. Nobody sees it while `BILLING_ENABLED` is off.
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

---

## Decisions agents made

- **[#704](https://github.com/the-kya-project/perch-perfect-plan/pull/704), pinned posts (Jan 1, 2027).** Trying to pin a third post opens a list of the two already pinned, each with Unpin, because one waiting for review can't be seen at the top. A pinned post hidden while flags on it are reviewed is treated like one back in review: it leaves the top, keeps its place in the two, and comes back if it's kept. In Do good, pinned posts sit above the votes. The community guidelines also describe the spaces in their own words; those are unchanged, because changing them would ask everyone to agree again.

- **Branch `claude/flock-closed-in-apps`, the Flock closed in the phone apps (Jan 1, 2027).** The switch is in the database, next to the one that opens the Flock, so it works within five minutes with no redeploy. If the check can't be answered, the app stays closed to everyone but the test account.

- **Branch `claude/friendly-newton-d1f9vn`, website billing for everyone (Jan 1, 2027).** The one-account limit is switched off rather than deleted, so it can be put back with one word if something goes wrong. `BILLING_ENABLED` in Vercel is now the only switch for website billing. Turning it on for everyone also turns it on for the other admin accounts, because the Flock is already open to admins. The founding members and gift pages are public and show their own prices, as they always have; nobody can join the Flock or pay for a membership from them while it's closed.
- **Branch `claude/live-billing-one-account`, live website billing for one account (Jan 1, 2027).** Its account is its own setting, `WEB_BILLING_ACCOUNT_ID`, not the iPhone test's, so merging can't turn it on and the two tests can use different accounts. The live site also needs a live Stripe key before anything shows, so a test key left there means "off", never test payments on the live site. Stripe messages about anyone else are answered and ignored, not refused, so Stripe doesn't keep retrying them. Deleting an account, or removing a member, can still cancel a live membership while billing is off.
- **Branch `claude/pensive-sagan-ng9unz`, community names (Dec 29, 2026).** Someone whose stored community name is exactly the first part of their email is asked for a name once, on their next visit; typing the same name keeps it. "Exactly" includes capitals, so "Ana" for ana@… isn't asked. Merging also runs a one-time cleanup Brittany approved (`20261229175113_founder_names_from_email_cleanup.sql`): a founder whose unconfirmed name is exactly the first part of their email becomes "Founding member", and is still asked. "Member" and "Founding member" can't be chosen as names. A paused member isn't asked until the pause ends. Household lists that show a person's whole email address (Household, Who can see) are unchanged: the owner invited them by that address.

### [#707](https://github.com/the-kya-project/perch-perfect-plan/pull/707) · Before the Journeys screens
- **The tip after a hard day is gone too.** It only showed after "Distracted" or "Not today", so with no question there's nothing to show it on. The tips are still in the database if Brittany wants them somewhere else.
- **Answers already given are kept,** and shown nowhere.

### Branch `claude/legal-pages-0101` · 1.5 Legal pages
- On a phone and a computer alike, each row of a table is a box with the column names above each value, so nothing scrolls sideways.
- The notice is on Home for anyone whose account existed by the end of the day the text goes live. Closing it puts it away on every device.
- The gift thank-you page, the join step and the join confirmation were the only screens missing a link. They now have both.

### Branch `claude/flock-first-time-flow` · The first-time flow
- The invite page is `/join`, because `/invite` links already open the iPhone app for household invites.
- The account screen says the free year is waiting before the code is checked. It's checked right after they sign in, so nobody can test codes from outside.
- Home's card is hidden from anyone who has already had a free trial, because "You can try it free" wouldn't be true for them.
- "Do you have a bird at home?" and "Add your bird" don't show to someone who helps with a bird or whose bird has passed.
- The chapter isn't asked again on the welcome screen; admins, who skip the join step, still see it there.
- "We'll email you before then" shows only to someone on a website trial with no card, because the reminder emails go only to them.

### Branch `claude/flock-beta-codes` · Beta invite codes
- Beta members start on the monthly plan ($30 a month after the year), as rescue adopters do; they can switch to yearly on Your account.
- One beta code per account, ever. Someone who has been a member before can't use one.
- A code can't be respelled or deleted once it's made, because people may already have it; pause it instead.
- Ten wrong tries an hour per account.
- A code used during a trial whose membership is set to end is refused until they choose to keep it.

### Branch `claude/founder-keeps-price` · A founder can't switch away from the $15 price by accident
- **A founder whose payment failed goes straight to Stripe's change-your-card page,** not to Your account first. They still have one tap to fix it.
- **If Stripe's founders' page can't be made or found, a founder sees an error and can try again.** They're never sent to the ordinary page, where they could switch.
- **While the Flock is closed, billing opens on Your account,** not on the Membership screen, because that screen sits inside the community. Links to Membership, the reminder emails' included, lead there.
- **In the iPhone and Android apps, a Membership link still goes Home while the Flock is closed.** Website members manage billing in a browser, and Apple and Google members in their phone's settings.
- **Someone whose membership has fully ended goes Home while the Flock is closed,** because there's nothing left to manage.

### 1.25 step 4 · Welcome and Your account (branch `claude/pensive-sagan-ng9unz`, no PR yet)
- **Words Brittany hasn't approved yet, on Your account:** "This page has timed out / To keep your account safe, this page closes after an hour. Nothing has changed. Sign in to open it again."; "Your membership ends on {date}. You won't be charged again." with "Keep my membership"; "Your receipts will be here after your first payment."; "Plans can't be changed on this page right now. Nothing has changed. Email brittany@thekyaproject.com and we'll change it for you."; "That didn't work, and nothing has changed. Please try again."; "You're signed out / You're still signed in to the app on your phone."; the Google Play version of the Apple line.
- **Dutch:** all 36 lines on these pages are drafts and need a native speaker's read (keys `flock.account.*`, `flock.checkout.changeAnytime`, `manage`, `openAccount`, `paidRenews` in `src/locales/nl.jsonc`).
- **Choices made:** there's no "Open iPhone Settings" button, because a web page can't open iPhone Settings; the line says where to go. "Sign out" from the app's page ends that page's visit only, never the app. After a visit times out, "Sign in" opens the account with their ordinary sign-in. Founders see no "Change plan", so nobody gives up their price by accident. A plan change is refused, not opened, until Stripe's settings keep the free trial.

### 1.25 step 3 · Sign-in link and checkout (branch `claude/pensive-sagan-ng9unz`, no PR yet)
- **Nobody's free trial starts until their card is accepted.** Leaving the page halfway starts nothing and doesn't use up the trial.
- **A lost, stolen or suspicious card reads as an ordinary decline,** as Stripe asks. Other declines say what to do.
- **A discount code that would run out during the free months is turned down,** because it would never take anything off.
- **If the phone holds the browser back,** the app shows "Continue in your browser" with an "Open checkout" button.
- **After ten tries in an hour,** Join says to try later or join with Apple.
- **New words to read** (English, and Dutch drafts that need a native speaker): every `flock.checkout.*` line and `flock.cards.continue*` / `website*` in `src/locales/en.jsonc` and `nl.jsonc`.

### 1.25 steps 1 and 2 · Membership cards and Join with Apple (branch `claude/pensive-sagan-ng9unz`, no PR yet)
- **Nothing here is merged.** All words, sources and the giving list are in [`docs/flock/specs/join-pages-copy.md`](flock/specs/join-pages-copy.md).
- **Someone with no free trial left sees the same cards,** then their own approved words on Join with Apple.
- **When our records and Apple disagree about the free trial, nothing is promised.** Someone who had a trial on the website may still be offered one by Apple; the screen says they'll see what's due before they confirm.
- **Join with Apple is a pop-up over the cards,** like Brittany's Patreon example, for the plan chosen on the card. The price is larger than in the example because Apple wants the amount it charges to be the clearest one.
- **US prices drop empty cents** ("$300", not "$300.00") on the Apple screens. Other currencies show as Apple writes them.
- **Saving badges use whole dollars,** rounded down. Twelve months of Crew at $45 less $439.99 is $100.01, shown as "Save $100".
- **Apple is asked whether someone can still have the free trial.** Before this, the purchase screen could have promised one to someone who had used it.
- **Dutch:** 36 draft lines (`flock.cards.*`, `flock.apple.*`, and `flock.store.restore`, `.terms`, `.privacy` in `src/locales/nl.jsonc`) need a native speaker's read.

### [#680](https://github.com/the-kya-project/perch-perfect-plan/pull/680) · 2.14 Pausing and removing Flock members · **not merged yet**
- **Everyone agrees to the guidelines again.** The wording changed, so the walk-through shows once more. While the Flock is closed that's only admins.
- **A returning member's journeys** are offered in one card at the top of Journeys, each with its own Share button, until they've shared them or 180 days pass.
- **A removed member's journeys page** lists only their own birds' journeys, with nothing from the community and no way to share.
- **The confirm step names the event** and how many are going ("Everyone going to Harness training online (12) will hear that it's canceled."), because someone can host more than one.
- **The billing line on the pause form** shows only when the member has a paid membership.
- **Looking up a deleted account:** since we keep only a coded email, you type the address to find it and let it back in. That's a small card the mockups didn't have.
- **Letting someone back in also clears an earlier account of theirs** that was removed and then deleted with the same address. Otherwise its coded email would stay and keep them blocked.
- **If the member's own email can't be sent,** the admin page says so. They still see the message in the app.
- **A paused member can take back a reaction,** but not add one.

### In-app purchase test in Production, one account, iPhone only (Dec 23, 2026)
- The one account is a Vercel setting (`IAP_TEST_ACCOUNT_ID`), not written in the code, because this repository is public. Without it, nobody can buy.
- The website's billing stays off in Production even with `BILLING_ENABLED` on, for everyone, until web billing goes live. That is what stops the errors on Membership.
- Pressing Redeploy in Vercel now always builds. Before, our docs-only rule skipped it, so a changed setting never took effect.

### [#681](https://github.com/the-kya-project/perch-perfect-plan/pull/681) · The apps never sell a membership to someone who already has one coming
- **Someone who fits two messages** sees the first that applies: founder, gift running, rescue adopter, gift not started.
- **A second gift queued after a running one:** "covers you until" gives the end of the last gift.
- **The email address is a link** that opens the phone's mail app.
- **Founders now see their message before "Please update the app".**
- **Complimentary and chapter lead memberships still see the plans.** They weren't in the approved wording.

### [#676](https://github.com/the-kya-project/perch-perfect-plan/pull/676) · Photo and PDF files are erased once their record is gone · **merged on Brittany's approval (Dec 23, 2026)**
- A file that isn't in its own bird's or owner's folder is set aside on the list and never erased by the job, so nobody can get someone else's file erased by pointing their own record at it.
- When a file is let go of again, its 24 hours start over.
- While erasing is paused, files still go on the list, and the "failing for a day" alert stays quiet. The "more than 50 in an hour" alert still goes.

### [#667](https://github.com/the-kya-project/perch-perfect-plan/pull/667) · Emails before a yearly renewal and before a trial with a card ends · **merged on Brittany's approval (Dec 23, 2026)**
- **A card added with 3 to 7 days left** still gets the email, on the next daily run. With fewer than 3 days left there's no email and you get an alert, as you asked for late ones. That can be someone who has only just added their card.
- **An address we can't reach** (no address, or one our email service won't deliver to after a bounce, complaint or unsubscribe): you get an alert at once, rather than a try every day until it's too late.
- **Nothing to charge:** no email when a yearly renewal costs $0, or when a trial leads to a membership that's free for good. A trial whose first payment is $0 but that charges later still gets one.
- **The run:** the same daily job as the trial reminders, after them. If one part breaks, the other still runs.

### [#665](https://github.com/the-kya-project/perch-perfect-plan/pull/665) · Browser checks keep their Ubuntu packages between runs · **merged on Brittany's approval (Dec 23, 2026)**
- **Decision:** the Ubuntu packages are saved, not the browsers. The browsers come from another server and take about 15 seconds.
- **Decision:** the normal install still runs every time and decides whether the step passes. The saved copy only spares it the download.
- **Decision:** a new workflow, "Browser packages", runs daily and when the installed packages change, because GitHub shares a copy with every PR only when it was saved on `main`. It isn't a required check, and if it fails the other checks download as before.
- **Decision:** a download is stopped after 1 to 2 minutes and tried up to three times, skipping Azure's server from the second try.
- **To change it:** `.github/actions/install-browsers/` and `.github/workflows/browser-packages.yml`.

### [#664](https://github.com/the-kya-project/perch-perfect-plan/pull/664) · Refunding a membership also cancels it · **merged on Brittany's approval (Dec 23, 2026)**
- **Decision:** "the latest paid period" is the newest paid invoice that really paid for a period. A trial's $0 invoice doesn't count, and neither does a small charge for the difference when someone changes plans partway through a month: refunding that difference keeps the membership and emails you.
- **Decision:** a refund on a membership that has already ended sends no email, since "still active" wouldn't be true.
- **Decision:** when part refunds add up to the full payment, the earlier ones have each been emailed; the last one cancels without an email.
- **Decision:** the emails go to the same address as the failed founding payment alerts (`FOUNDING_ALERT_TO`, otherwise brittany@thekyaproject.com). Each refund is remembered in a small new table, `billing_refund_alerts` (admins read it; ids only).
- **To change it:** `src/lib/billingRefunds.ts`.

### [#663](https://github.com/the-kya-project/perch-perfect-plan/pull/663) · Deleting an account cancels its Stripe membership · **merged on Brittany's approval (Dec 23, 2026)**
- **Decision:** the Apple / Google note is behind the same Community gate as everything else (`flock_enabled()`), so free accounts read and load nothing new. If the kill switch is ever on, an Apple or Google member who deletes their account then won't see the note.
- **Decision:** the note also shows to someone who has already turned off renewal in their store but still has time left, and to someone whose store membership is paused.
- **Decision:** one message covers every way the cancellation can fail, so it says "any paid membership": a failed lookup can happen to someone who never paid.
- **Decision:** if Stripe says it doesn't know the customer at all, the deletion stops instead of assuming there's nothing to cancel, because it could mean the wrong Stripe mode or account. **Before going live:** clear `billing_customers` rows made in test mode, or those accounts can't be deleted with a live key.
- **To change it:** `src/lib/accountBilling.ts`, `src/components/flock/StoreMembershipDeleteNote.tsx`.

### [#660](https://github.com/the-kya-project/perch-perfect-plan/pull/660) · Joining before opening day stays on "You're in"
- **Decision:** in the iPhone and Android apps, someone who joins before opening day with a gift that hasn't started also stays on "You're in", instead of going to the purchase screen.
- **Why:** they already have a membership waiting, and it was the same bug.
- **Decision:** the "You're in" screen shows only while opening day is still ahead. Once the Flock is open, someone whose gift starts later (at the free season's end) can join like anyone, instead of reading that it "opens on" a past day.
- **To change it:** `isWaitingForOpening` and `afterJoin` in `src/lib/flockJoin.ts`.

### [#651](https://github.com/the-kya-project/perch-perfect-plan/pull/651) · 2.11 "Open settings" on the Notifications are off card · **merged Dec 12, 2026 (supervised session)**
- **Decision:** the hourly runs may not add packages, so the PR has the web side only. It talks to `capacitor-native-settings` by its registered name (`NativeSettings`), the way the app already talks to its own DuoBridge plugin, so the website needs no package and the button shows only in an app build that has the plugin. Today's store builds keep the sentence with no button, exactly as now.
- **Decision:** the button opens the app's own page on both phones: Android's "App info" page for Kya & Co. (which has the Notifications row) and Kya & Co.'s page in iPhone Settings. Not Android's notification-settings page directly, because that option isn't in every version of the plugin.
- **Decision:** the card is only used on Home now (Settings no longer shows it), so Home's card is the only place the button was wired. Tapping it is recorded as `push_banner_result` with `open_settings` (or `open_settings_failed`); coming back with notifications on hides the card through the existing foreground check.
- **Decision:** if the phone refuses to open settings, nothing else happens (no error message), since the card's sentence already says where to go and the item adds no copy.

Judgment calls a run made on its own, even small ones: a name, an order, a default, how an unclear spec was read.

Format:

```
### <PR link> · <item ID> <item title>
- **Decision:** <what was decided>
- **Why:** <the reason, in plain language>
- **To change it:** <what would need to change>
```

**Cleared Dec 12, 2026:** Brittany accepted every choice and recommendation that was here. What's left needs a pick or an answer that a yes can't settle.

**Cleared Dec 23, 2026:** "Share card customization: extra ideas and the big-moment default". Brittany confirmed both choices as built (`docs/share-card-customization.md`).

### [#628](https://github.com/the-kya-project/perch-perfect-plan/pull/628) · The Apple checkout question (answered by Brittany, Dec 23, 2026)
- **iPhone sign-ups use Apple's own free trial** (Apple's introductory offer), which is how in-app membership ([#638](https://github.com/the-kya-project/perch-perfect-plan/pull/638)) is already built. One system holds the membership, so nobody is billed twice.
- **The apps never link to web checkout,** US included (Brittany's Dec 1 direction).
- **"Add a card" emails keep linking to the website** for members who joined on the web, including those who also use the iPhone app. Apple's guideline 3.1.3 allows communication outside the app about other ways to pay.
- **No outside legal review is planned.** This question is closed, with nothing left open.

### [#638](https://github.com/the-kya-project/perch-perfect-plan/pull/638) · 1.22 Apple's price points (picked Dec 12, 2026)
- **Your pick:** $300.00, $30.00 and $45.00 as planned, and **$439.99 for Kya's Crew yearly**, because Apple has no $444 price point. **Updated Dec 27, 2026 (Brittany): $439.99 everywhere,** the website and Google Play included.
- **Nothing in the app assumes the prices match.** The purchase screen shows the store's own price.
- **No longer needed (Dec 27, 2026):** a line in the legal update about the App Store price being different. The draft now gives $439.99 a year everywhere.

### 1.22 The purchase screen may promise a free trial to someone who has used theirs (not confirmed)
- **What:** the screen takes "6 months free" from the product itself (`introTrialDays` in `src/lib/storeBilling.ts`). On iPhone, RevenueCat may return that offer even when this Apple ID has already used it, and Apple would then charge that day. Apple's own payment sheet would still show the right terms.
- **Needs:** step B5 of the [phone checklist](release/1.4.0-phone-test-checklist.md) shows whether it happens. If it does, fix it before billing opens. It's web code, so it doesn't need a store build.

### [#654](https://github.com/the-kya-project/perch-perfect-plan/pull/654) · Version numbers for the store release
- **Decided:** 1.4.0 (16) on both. 1.4.0 was never uploaded to Apple, so it stays. Android goes from code 6 to 16 so both numbers match; after an upload, Android codes can't go back down.

### [#615](https://github.com/the-kya-project/perch-perfect-plan/pull/615) · 1.22 Apple's grace period for failed renewals (decided by Brittany, Dec 23, 2026)
- **Decided:** 16 days, the length already in `docs/flock/payments-plan.md`. Brittany sets it herself in App Store Connect; it's on the "Still to do, Apple" list in `docs/BACKLOG.md`.

### [#549](https://github.com/the-kya-project/perch-perfect-plan/pull/549) · Health wording and limits waiting for an avian vet
- **Needs:** an avian vet's review. Your read approves the English, but it doesn't replace the vet's, so the switches stay off and every value stays "draft, pending vet review":
  - the weight baseline's limits and its draft wording (`weightBaseline.` in `src/locales/en.jsonc`, `WEIGHT_BASELINE_RULES` in `src/lib/healthRules.ts`)
  - the eclectus alert on Diet conversion ([#560](https://github.com/the-kya-project/perch-perfect-plan/pull/560); switch `diet_eclectus_alert`)
  - the 14 skills' safety notes ([#552](https://github.com/the-kya-project/perch-perfect-plan/pull/552); still `review_status = 'draft'` in production)
- **For the vet review:** the personal-range multiples and limits, the 3.5% "Worth watching" ceiling, the sudden-drop levels with the 100 g cutoff and 7-day comparison, which alerts the ideal range may quiet, and whether observational wording is enough for a confirmed sudden loss.

---

## Held for Brittany

### Branch `claude/weekly-ideas-tabled-0102` · Weekly ideas tabled until after launch (backlog only)
- **Needs:** your OK to merge. Documents only: nothing in the app changes.

### Branch `claude/nail-trims-hidden-0102` · Nail trims hidden until an avian vet approves it
- **Approved by Brittany (Jan 2, 2027)**, to merge after #704 once every check passes. Merge it before you approve the other 12 journeys: approving doesn't hide or show anything.
- **Database change:** adds one switch, off; leaves Nail trims out of what members can read; refuses a start while it's hidden. No data is changed or removed.

### [#704](https://github.com/the-kya-project/perch-perfect-plan/pull/704) · Space descriptions, pinned posts and the Start here hint
- **Approved by Brittany (Jan 1, 2027)**, to merge once every required check passes. Still needed: a native speaker's read of the Dutch.
- **Database change:** adds one new table for pins, the functions that pin, unpin and list them, and one rule that unpins a post when it's removed or declined. Nothing existing is changed or removed. It goes live when this merges.

### Branch `claude/late-membership-0102` · A membership that starts while its account is being deleted
- **Needs:** your OK to merge, and on the wording of two emails that go only to you (in the pull request).

### Branch `claude/diet-hidden-0102` · Diet conversion hidden until an avian vet approves it, and the backlog brought up to date
- **Needs:** your OK to merge. Merge it before you approve the other 13 journeys: approving doesn't hide or show anything, so without this Diet conversion would appear when the Flock opens.
- **Database change:** turns one switch off, leaves Diet conversion out of what members can read, and refuses a start while it's hidden. Nothing is removed.

### Branch `claude/empty-listings-line-0102` · Chapter listings no longer promise a chapter lead
- **Needs:** your OK to merge. Your three approved lines: "Know a good one nearby? Suggest it, and we'll take a look.", "We'll look it over before it shows." and "Thanks! Your suggestion will show once we've looked it over." Each promised a chapter lead before. The Dutch lines match.

### Branch `claude/legal-pages-0101` · 1.5 Legal pages
- **Needs from you:** a look at the screenshots, a decision on the lines that don't match the app yet, an OK on the Delete your account wording above, and an OK on one small database change (it adds one name to the list of cards people can close). Merging puts all of it live.

### Branch `claude/flock-first-time-flow` · The first-time flow
- Her OK on the wording above, and on one new database table (`closed_cards`), which goes live when this merges.
- "We'll email you when it opens" on the gift page is a promise: someone has to send that email on opening day.
- Merge after the pull requests for the apps switch and the beta codes, which this is built on.

### Branch `claude/flock-beta-codes` · Beta invite codes
- Needs: a read of the new wording above, and her OK on the database change (it only adds, and merging applies it to production). Then she makes the real code herself on `/admin/codes`.
### Branch `claude/flock-closed-in-apps` · The Flock stays closed in the iPhone and Android apps
- **Why it's held:** it adds a database change, which applies to production on merge.
- **Needs from you:** approve the database change (one new on/off setting, off to start; nothing existing changes), and your word to merge. **Merge it before you open the Flock.**
- **No new wording.**

### Branch `claude/flock-closed-in-apps` · The Flock stays closed in the iPhone and Android apps
- **Why it's held:** it adds a database change, which applies to production on merge.
- **Needs from you:** approve the database change (one new on/off setting, off to start; nothing existing changes), and your word to merge. **Merge it before you open the Flock.**
- **No new wording.**

### Branch `claude/friendly-newton-d1f9vn` · Website billing on for everyone
- **Why it's held:** merging lets every account the Flock is open to use real Stripe: admins today, members once you open it. It doesn't open the Flock.
- **Needs from you:** your word to merge, and your OK for read-only counts on the live database ([how to check for test-mode customers](release/test-mode-customers.md)).
- **Still untested:** a live refund.
- **No wording or database change.**

### Branch `claude/live-billing-one-account` · Live website billing, for one account only
- **Why it's held:** it lets the live site use real Stripe. Merging turns nothing on by itself.
- **Needs from you:** your word to merge, then the steps in [`docs/release/live-billing-one-account.md`](release/live-billing-one-account.md), which only you can do (live Stripe, Vercel's Production settings, your card).
- **No member-facing wording changed.** The links in your own billing emails now open live Stripe on the live site.

### [#671](https://github.com/the-kya-project/perch-perfect-plan/pull/671) · Delete some of your data and keep your account
- **Approved by Brittany (Dec 27, 2026)**, to merge once every required check passes.
- **The first real photo erase** (#676) was checked on Dec 24, 2026: the test photo was erased, and nothing else was.
- **Still needs:** a native Dutch speaker's read. The lines are under "Copy that merged".

### [#680](https://github.com/the-kya-project/perch-perfect-plan/pull/680) · 2.14 Pausing and removing Flock members · **waiting for your merge**
- **Why it's held:** merging applies the database change to production, and it touches existing Flock functions, the billing code and member emails. Nobody but admins sees anything while the Flock is closed.
- **Reviewed by Brittany (Dec 23, 2026),** who asked for one fix: the coded email was also copied into the private history, where it could never be deleted. It isn't any more.
- **Needs from you:** approval of that fix, then the merge. Supabase Preview and every required check have to pass first.
- **Nobody is removed for real until the new privacy policy is live** (1.5).
- **Before billing opens (required, in the backlog):** one real removal in Stripe's test mode, which needs a test key, and changing the Stripe links in the emails from test to live.

### In-app purchase test in Production, one account, iPhone only
- **Approved by Brittany (Dec 23, 2026)**, to merge once every check passes, and to test with a new account. Merging turns nothing on. **Still needs:** her OK before the account is made an admin and before the switches go on. The steps are in [`docs/release/iap-testflight-production-test.md`](release/iap-testflight-production-test.md).

### [#681](https://github.com/the-kya-project/perch-perfect-plan/pull/681) · The apps never sell a membership to someone who already has one coming
- **Approved by Brittany (Dec 23, 2026)** at b13a25a, to merge once every required check passes. The Dutch still needs a native speaker's read. The two screenshot sheets are in `docs/flock/mockups/app-membership-messages/`.
- **One thing to look at:** for founders, rescue adopters and "couldn't check", the card above the message still says "No membership yet", as it does today.

### [#677](https://github.com/the-kya-project/perch-perfect-plan/pull/677) · An email when a file is set aside instead of erased · **approved by Brittany (Dec 23, 2026)**
- **Needs:** your read of the email and your word to merge. It changes the live database (one new column, one function's answers).
  - Subject: "Kya & Co.: 2 files set aside instead of erased"
  - "2 files on the to-erase list have been set aside for more than a day. That happens when a file isn't in its own bird's or owner's folder, so the app can't be sure whose it is. It never erases these on its own."
  - "To see them:" and the line to run
- It repeats once a day until the files are dealt with by hand, and still goes while erasing is paused.

### [#676](https://github.com/the-kya-project/perch-perfect-plan/pull/676) · Photo and PDF files are erased once their record is gone · **merged on Brittany's approval (Dec 23, 2026)**
- **Approved by Brittany (Dec 23, 2026):** the merge, as it was at 1f7e3db.
- **Still needs:** the first real erase, checked about a day after she removes a test photo.
- **Then:** the wording changes to the Delete your account page in [#671](https://github.com/the-kya-project/perch-perfect-plan/pull/671), and your separate approval of the plan for older leftovers (`docs/photo-leftovers-cleanup.md`).

### [#672](https://github.com/the-kya-project/perch-perfect-plan/pull/672) · Spec and mockups for pausing and removing Flock members (2.14) · **approved by Brittany (Dec 23, 2026)**
- **Approved:** [the spec and mockups](flock/specs/removing-members.md), the new community guidelines wording, and "Choices I made", with her five answers and three changes.
- **Built** in [#680](https://github.com/the-kya-project/perch-perfect-plan/pull/680) on her go-ahead.
- **Two small choices added after her approval,** to follow through on her change to shared journeys: someone who's let back in chooses whether to share each journey again, and nobody else in the household can share those journeys while the member is removed.

### [#667](https://github.com/the-kya-project/perch-perfect-plan/pull/667) · Emails before a yearly renewal and before a trial with a card ends · **merged on Brittany's approval (Dec 23, 2026)**
- **Approved by Brittany (Dec 23, 2026):** the merge, all the wording below as written (the discount versions, the small print, the preview lines and the alert to her), and the `billing_charge_notices` table and its two functions in production.
- **Still needs, before billing opens** (`docs/BACKLOG.md`): plan switching in Stripe's Customer Portal, `payment_method.attached` on the billing webhook, one real run of the daily job in a test setup, the Dutch, and a lawyer's check.
- **Your wording, as you wrote it:** both subjects, all the paragraphs and the button. The amount, date and plan are filled in.
- **New wording: when later payments cost more than the first** (trial email). It replaces "We'll charge {amount} to the card you have on file, then the same amount every month until you cancel."
  - A discount on the first payment only: "We'll charge $250.00 to the card you have on file. That first payment is lower because of your discount. After that, we'll charge $300.00 every year until you cancel."
  - A discount that lasts a few months: "We'll charge $24.00 to the card you have on file. Your discount lasts until March 23, 2027. After that, we'll charge $30.00 every month until you cancel."
  - The first payment is free: "Nothing will be charged that day. Your discount covers the first payment. After that, we'll charge $45.00 every month until you cancel."
  - Discounts ending at different times: "We'll charge $10.00 to the card you have on file. Your discounts end at different times, so later payments will be higher, up to $30.00 every month until you cancel."
  - A credit on the account: "That first payment is lower because of a credit on your account. After that, we'll charge $30.00 every month until you cancel." (or "The credit on your account covers the first payment.")
- **New wording: the small print at the bottom:** "You're getting this because your yearly membership is about to renew. It's about your account, so there's no unsubscribe link." (trial: "because your free trial is ending and you have a card on file")
- **New wording: the inbox preview line:** "We'll charge $300.00 to the card you have on file." (or "Your paid membership starts that day." when nothing is charged)
- **The alert to you:** "A member wasn't emailed before their yearly renewal" (or "before their trial ends"), with why, what happens next, and the Stripe link. No name or email address.

### [#664](https://github.com/the-kya-project/perch-perfect-plan/pull/664) · Refunding a membership also cancels it · **merged on Brittany's approval (Dec 23, 2026)**
- **Approved by Brittany (Dec 23, 2026):** the merge, the refund guide (`docs/flock/refunds.md`) and the new email, both as written, and the new `billing_refund_alerts` table in production.
- **Still needs, before billing opens:** add `charge.refunded` to the billing webhook in Stripe.
- **The new email, approved as written** (to you only, never to members):
  - Subject: "A refund went through, and the membership is still active"
  - Part of a payment: "$10.00 was refunded on a $30.00 membership payment ($10.00 refunded so far). It was only part of the payment, so the membership wasn't canceled."
  - An older payment: "$30.00 was refunded, and that payment of $30.00 is now fully refunded. It wasn't the payment for the latest paid period, so the membership wasn't canceled."
  - Both end: "The membership is still active (Stripe status: active). To end it, cancel the subscription in Stripe.", then the Stripe IDs and links.
- **The guide, approved as written:** `docs/flock/refunds.md`.

PRs waiting on Brittany, and exactly what each one needs.

Format:

```
### <PR link> · <item ID> <item title>
- **Needs:** <the decision, approval or read, in one or two lines>
```

### [#665](https://github.com/the-kya-project/perch-perfect-plan/pull/665) · Browser checks keep their Ubuntu packages between runs · **merged on Brittany's approval (Dec 23, 2026)**
- **Needs:** your OK to merge. Nothing to set up.

### Open PRs held on Dec 12, 2026
Each PR's description and its own branch's queue entry have the full detail.
- None. The store release 1.4.0 (16) ([#654](https://github.com/the-kya-project/perch-perfect-plan/pull/654)) was merged on your word the same day.

### Phone tests and store steps for merged work
**All of these are in one checklist:** [`docs/release/1.4.0-phone-test-checklist.md`](release/1.4.0-phone-test-checklist.md).

Nothing was archived, uploaded or submitted in the Dec 12, 2026 session.
- **Pushes while the app is open** ([#650](https://github.com/the-kya-project/perch-perfect-plan/pull/650)): merged on Brittany's word (Dec 12, 2026), and it reaches the apps people have installed today. **Needs:** your phone test now that it's live: with the app open, send yourself a push. The toast shows its title and body once, and a tap opens the right screen.
- **Sign in with Apple, two requests at once** ([#652](https://github.com/the-kya-project/perch-perfect-plan/pull/652)): merged Dec 12, 2026 after it compiled in Xcode. **Needs:** a test on a real iPhone, in the next build: a normal sign-in, a cancel, and two quick starts. Each should end, with no endless spinner.
- **"Open settings" button** ([#651](https://github.com/the-kya-project/perch-perfect-plan/pull/651)): merged Dec 12, 2026 with its plugin added. **Needs:** a test on an iPhone and an Android phone, in the next build, with notifications turned off for Kya & Co.: the Home card shows "Open settings", it opens Kya & Co.'s settings page, and coming back with notifications on hides the card.
- **Native Save to Photos** ([#609](https://github.com/the-kya-project/perch-perfect-plan/pull/609)): **Needs:** the store steps together: Xcode archive, TestFlight, App Store submission, then the Android bundle, internal testing and production.
- **Share card video** ([#618](https://github.com/the-kya-project/perch-perfect-plan/pull/618), spike in [#612](https://github.com/the-kya-project/perch-perfect-plan/pull/612)): **Needs:** a check on a real Android phone. The emulator only reached 720p.
- **Membership in the apps** ([#638](https://github.com/the-kya-project/perch-perfect-plan/pull/638)): switched off and sandbox only. **Needs:** your setup checklist in `docs/BACKLOG.md` ("Before billing opens"), then a sandbox purchase on your iPhone and on an Android phone.

### Reminder · the hourly runs' GitHub token expires Feb 20, 2027
- **Needs:** a new token before **Feb 20, 2027**. That's 90 days from Nov 22, 2026; GitHub → Settings → Developer settings → Fine-grained tokens shows the exact date. When it expires, runs can still build and test but can't push or open PRs, and each run's note in `~/.kya-agent/job.log` says so.
- **To replace it:** make a new fine-grained token for `the-kya-project/perch-perfect-plan` only, with the same permissions as the old one (Contents and Pull requests: read and write; Actions, Commit statuses and Checks: read). Then run the save command again in Terminal (it asks you to paste the token and doesn't show it). It overwrites `~/.config/kya-agent/github-token`, readable only by you. Delete the old token on GitHub after that. Clear this item and add a new one with the new date.
