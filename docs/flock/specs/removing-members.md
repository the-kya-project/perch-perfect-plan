# Pausing and removing Flock members (backlog 2.14)

**Status:** waiting for Brittany's approval (December 2026). Nothing here is built. It must be finished before the Flock opens.

**Mockups:** [at the end](#mockups). Every name, date and amount in them is a sample.

## In short

| | Paused | Removed |
|---|---|---|
| How long | 30 days, ends by itself; an admin can end it early | Until an admin lets them back in |
| The Flock | Can read, can't take part | Can't open or join it by any route |
| Their content | Stays up | Hidden at once, deleted for good after 180 days |
| Membership | See question 2 | Website: canceled at once, and Brittany sends the refund by hand. Apple or Google: they cancel and ask that store for a refund |
| What they're told | The reason, the end date, and brittany@thekyaproject.com | The reason, and brittany@thekyaproject.com |
| Care app, birds, records, household, sits | No change | No change |

## Questions for Brittany

1. **Shared journeys after 180 days.** Your decision says to delete them. A shared journey is also the household's own training record, and Diet conversion uses it to watch for weight loss. **Recommendation:** after 180 days, delete the Flock side for good (comments, reactions, sharing), and keep the journey itself as "Just me" with the bird.
2. **Billing during a pause.** **Recommendation:** it carries on as normal with no refund, because they can still read the Flock. The pause message says so.
3. **A removed founder's price.** Today, canceling a founding membership gives up the $15 price for good. **Recommendation:** hold the spot and its price for 180 days, the same as their content. If you let them back in by then, they get both back. After that, the price is gone.
4. **Unused time on a gift they've already redeemed.** Someone else paid for it. **Recommendation:** no automatic promise of a refund. Your email lists the time left, and you decide.
5. **The guidelines wording** [below](#community-guidelines-wording). **Recommendation:** approve it and publish it before the Flock opens. Changing it shows everyone the walk-through again, and today only admins have agreed to it.

## Who can do it, and where

- **Admins only.** Chapter leads and reviewers don't see the buttons, and the database refuses them. An admin can't pause or remove themselves or another admin; the admin role has to be taken away first.
- **From a member's profile** (mockup 1), or from a flag in the review queue. A new admin page, "Paused and removed", lists everyone and holds the history.
- **Steps:** write the reason, see what will happen, then confirm. The reason is required, and the member reads it word for word. A separate private note is optional.
- **A removed member who has deleted their account** has no profile. An admin finds them by typing their email address on that page.

**The private history** records who acted, when and why: each pause, early end, removal and return, plus blocked attempts to join or pay, and what happened to the membership. Only admins can read it, and nobody can edit it. If the person deletes their account, the reasons, notes and link to them are erased. What stays is the coded email, the dates, the action and which admin took it.

## What a paused member can and can't do

- **Can't:** post, comment, react, RSVP, vote, suggest an event or place, answer Today's idea, join a challenge or pod, share a journey or its updates, leave a finisher tip, or change their public name, bio, photo or shown birds.
- **Can:** read, follow journeys, flag, block, delete their own things, withdraw an RSVP or reaction, stop sharing a journey, leave a pod, manage billing, and use "Just me" journeys.
- A paused chapter lead or reviewer can't do that work until the pause ends.

## What happens to everything else

| | Paused | Removed |
|---|---|---|
| **Free trial** | Keeps running | Ends at once, with nothing to refund. No second trial if they return; an admin can give free time by hand |
| **Founding spot and price** | Kept | Off the founders page at once, and the price can't be used. See question 3 |
| **Unredeemed gift** | Redeeming it works, since it only adds membership time | Refused before the code is used. The code still works for someone else |
| **Redeemed gift** | Keeps running | Access stops. The gift's dates keep running. See question 4 |
| **Gifts they bought for others** | No change | No change |
| **Rescue code** | Works as usual | Refused before it's recorded. A request that's waiting is closed |
| **Events they host** | Stay on. The confirm screen lists them | Canceled, and people going get the usual notice with no reason. To keep one, change the host first |
| **Event and place suggestions** | Waiting ones stay in the queue | Waiting ones are declined. Places already listed stay (no name is shown) |
| **Buddy pods** | Keep their place and can read. Not matched to new pods | Leave the pod. Its usual rules decide whether it carries on |
| **Challenges** | Can't join or enter. Earlier entries stay | Entries are hidden and unfeatured. A wrap-up that names them has to be edited by hand |
| **Votes already cast** | Count | Count, with no name attached |
| **Chapter lead or reviewer role** | On hold | Ends, and doesn't come back by itself |

**"Just me" journeys.** Every journey screen is inside the Flock today, so a removed member would keep these journeys but have no way to open them. They get an "Open my journeys" button that shows only their own household's journeys, with no Flock content.

**Being let back in.** The block and the coded email are deleted. They can join again, and paying again is up to them. Hidden content that hasn't been deleted returns once they have a membership. Anything a reviewer took down earlier stays down.

## New accounts and deleted accounts

- When someone is removed, we store a one-way coded version of their email address. The key that makes the code is kept apart from it, so the list alone can't be used to test addresses. It outlives the account.
- **A new account with the same address** can use the care app, but is stopped at every Flock door: joining, trial, checkout, gift, founding spot and rescue code (mockup 12).
- It matches the exact address, ignoring capital letters. A different address isn't caught, and neither is a variation such as name+2@. No card, phone number or device is kept.

## How it's enforced

The app's screens explain the block. **The database enforces it**, so an old page left open or a direct call gets the same answer.

1. **One record of who is paused or removed,** which only the admin functions can write.
2. **Reading.** Every Flock read already asks one of two membership checks, `private.is_flock_member` and `private.can_use_flock`. Both will say no for a removed member, whatever memberships they hold. Most reads also check the author this way, so their content disappears from the Flock at once.
3. **Places that don't check the author today,** found while researching this, and to be fixed with it: the founders page, an event's host name and counts, pod member lists, finisher tips, reaction counts, challenge counts, and updates posted to someone else's shared journey. The build has to go through every Flock read, not only these.
4. **Writing.** One shared rule on each Flock table and on photo uploads refuses anything new from a paused or removed member. It runs inside the database, whichever function or app version sent the request.
5. **Co-carers.** A removed member may still help care for a bird whose journey is shared by someone else. Their updates save for the household and never show in the Flock.
6. **Joining and paying.** The join, agreement, gift, founding, rescue, trial and checkout steps each check first. If a membership record is created anyway, step 2 still gives it no access.
7. **The end of a pause** is worked out from its end time, so it doesn't depend on a scheduled job.

One limit: a photo or clip link someone already has open can keep working for up to an hour.

**Tests before it merges:** a database check that tries every Flock read and write as a paused, a removed and a normal member, and fails if a new one is missed. The free-user regression check shows care accounts see no change.

## Money

### Removing someone with a website membership
1. The removal is saved first, so access ends even if Stripe is down.
2. Any open checkout is closed, and the membership is canceled at once. Stripe sends no refund or final invoice.
3. Brittany gets an email with the amount and a link to the payment (mockup 13). **The app never sends a refund.**

**The amount** is the last payment, less anything already refunded, times the share of the period left, rounded up to the cent. Example: $300.00 with 306 of 365 days left is $251.51. If they paid less than 14 days ago, the email says so, because the terms let them ask for all of it.

### If the Stripe cancellation fails
- The removal stands, and they have no access.
- The admin page says Stripe hasn't confirmed. Brittany gets an urgent email at once, then one a day until it's fixed (mockup 15).
- The app tries again every 15 minutes, and there's a "Try again now" button. Canceling by hand in Stripe works too.
- If they're charged in the meantime, that whole charge is added to the refund amount.

### If they try to pay or redeem while removed

| Route | What happens |
|---|---|
| Website trial, checkout, adding a card, promo code | Stopped before Stripe opens. No charge |
| Gift, rescue code, founding spot | Stopped before anything is used or recorded (mockup 11) |
| A website payment that finishes in the same moments as the removal | No access. It's canceled at once, and Brittany is emailed the full amount to refund |
| App Store or Google Play, in our app | The purchase button isn't shown |
| **A store purchase we can't stop** (a page left open, or resubscribing in the phone's settings) | The store charges them. It gives no access, they get the steps to cancel and ask for a refund, and Brittany is emailed |

### Apple and Google memberships
We can't cancel these. The person sees the steps on screen and by email (mockup 10), and Brittany is told at once and again each time it renews (mockup 14). Apple decides its own refunds. For Google, Brittany can also cancel and refund the order in the Play Console.

**A gap that remains:** someone with a running store membership could make an account under a different email and restore it there. Closing that would mean recognizing people by more than their email, which you decided against.

## What we send the member

Both appear in the app and by email.

**Paused.** Subject: "You're paused in the Flock until {date}"
> {reason}
>
> Until {date and time}, you can read the Flock but can't post or take part. It ends by itself. Your membership and its billing stay the same, and your birds and care app haven't changed.
>
> Think we got this wrong? Write to brittany@thekyaproject.com and we'll take another look.

**Removed.** Subject: "You've been removed from the Flock"
> {reason}
>
> Your posts, comments and shared journeys are no longer visible, and this account can't rejoin unless the Kya team lets you back in. Your birds, records, household and sits haven't changed, and the care app is still free.
>
> {website: "Your membership is canceled. We'll refund the part you haven't used, {amount}, to the card you paid with." / Apple or Google: the steps to cancel and ask for a refund}
>
> Think we got this wrong? Write to brittany@thekyaproject.com and we'll take another look.

A short email also goes out if a pause ends early or they're let back in. Every line needs Dutch.

## Community guidelines wording

Two things in today's text would be wrong. It promises everyone a refund, which we can't do for Apple and Google. "The member's account is paused" also sounds like the care app stops.

**Now** ("What happens when a rule is broken."):
> Most of the time, it starts with a private note from the Kya team. If it keeps happening, the content comes down, then the member's account is paused for 30 days, and after that they're removed from the Flock. Harassment, hateful content, animal cruelty, sharing someone's personal information, and selling birds lead straight to removal. Anyone removed from the Flock gets a refund for the unused part of their membership.

**Proposed:**
> Most of the time, it starts with a private note from the Kya team. If it keeps happening, the content comes down, then the member is paused for 30 days, which means they can read the Flock but can't post or take part. After that, they're removed. Harassment, hateful content, animal cruelty, sharing someone's personal information, and selling birds lead straight to removal.
>
> When someone is removed, their posts, comments, and shared journeys come down, and they can't rejoin unless the Kya team lets them back in. Either way, we'll tell them why privately, and they can write to brittany@thekyaproject.com to ask us to take another look. Their birds, records, and the care app are never affected.
>
> If they paid on our website, we refund the unused part of their membership. If they pay through Apple or Google, the refund comes from the store, and we'll explain how to cancel and ask for one.

**Legal pages** (part of 1.5; these need to match):
- **Privacy policy, new:** "If we remove you from the Flock and you later delete your account, we keep a one-way coded version of your email address, so that address can't rejoin. We can't turn it back into your address, and we don't use it for anything else. If we let you back in, we delete it."
- **Delete your account page:** the same point, in the list of records that outlive the deletion.
- **Terms:** a refund promise for removed members has to leave out Apple and Google. Compare with the current draft in your Claude document, which I haven't seen.

## Choices I made

Tell me if you'd change any of these. Otherwise they stand.

- A paused member can't change their public profile, since that's a way of posting.
- An admin can add a private note, because the member reads the reason.
- The email to you leaves the reason out. It stays in the history.
- A new account stopped by its email address is told the address can't join, and not that someone was removed.
- If someone buys a gift for a removed person, the buyer isn't warned, since that would tell them about the removal.

## Mockups

Source: [`mockups.html`](../mockups/removing-members/mockups.html) (open it in a browser).

### 1. Admin: a member's profile

<img src="../mockups/removing-members/01-admin-profile-phone.png" alt="1. Admin: a member's profile, phone" width="300">

<img src="../mockups/removing-members/01-admin-profile-desktop.png" alt="1. Admin: a member's profile, desktop" width="800">

### 2. Admin: pause, the reason

<img src="../mockups/removing-members/02-pause-form-phone.png" alt="2. Admin: pause, the reason, phone" width="300">

<img src="../mockups/removing-members/02-pause-form-desktop.png" alt="2. Admin: pause, the reason, desktop" width="800">

### 3. Admin: pause, confirm

<img src="../mockups/removing-members/03-pause-confirm-phone.png" alt="3. Admin: pause, confirm, phone" width="300">

<img src="../mockups/removing-members/03-pause-confirm-desktop.png" alt="3. Admin: pause, confirm, desktop" width="800">

### 4. Admin: remove, the reason

<img src="../mockups/removing-members/04-remove-form-phone.png" alt="4. Admin: remove, the reason, phone" width="300">

<img src="../mockups/removing-members/04-remove-form-desktop.png" alt="4. Admin: remove, the reason, desktop" width="800">

### 5. Admin: remove, confirm

<img src="../mockups/removing-members/05-remove-confirm-phone.png" alt="5. Admin: remove, confirm, phone" width="300">

<img src="../mockups/removing-members/05-remove-confirm-desktop.png" alt="5. Admin: remove, confirm, desktop" width="800">

### 6. Admin: after a removal, and when Stripe hasn't confirmed

<img src="../mockups/removing-members/06-admin-list-phone.png" alt="6. Admin: after a removal, and when Stripe hasn't confirmed, phone" width="300">

<img src="../mockups/removing-members/06-admin-list-desktop.png" alt="6. Admin: after a removal, and when Stripe hasn't confirmed, desktop" width="800">

### 6b. Admin: the private history

<img src="../mockups/removing-members/06b-admin-history-phone.png" alt="6b. Admin: the private history, phone" width="300">

<img src="../mockups/removing-members/06b-admin-history-desktop.png" alt="6b. Admin: the private history, desktop" width="800">

### 7. Paused member: the Feed

<img src="../mockups/removing-members/07-paused-feed-phone.png" alt="7. Paused member: the Feed, phone" width="300">

<img src="../mockups/removing-members/07-paused-feed-desktop.png" alt="7. Paused member: the Feed, desktop" width="800">

### 8. Paused member: "Read why", or tapping Comment, React or Add

<img src="../mockups/removing-members/08-paused-why-phone.png" alt="8. Paused member: "Read why", or tapping Comment, React or Add, phone" width="300">

<img src="../mockups/removing-members/08-paused-why-desktop.png" alt="8. Paused member: "Read why", or tapping Comment, React or Add, desktop" width="800">

### 9. Removed member: opening the Flock or trying to join (website membership)

<img src="../mockups/removing-members/09-removed-website-phone.png" alt="9. Removed member: opening the Flock or trying to join (website membership), phone" width="300">

<img src="../mockups/removing-members/09-removed-website-desktop.png" alt="9. Removed member: opening the Flock or trying to join (website membership), desktop" width="800">

### 10. Removed member: the same screen with an App Store membership

<img src="../mockups/removing-members/10-removed-apple-phone.png" alt="10. Removed member: the same screen with an App Store membership, phone" width="300">

<img src="../mockups/removing-members/10-removed-apple-desktop.png" alt="10. Removed member: the same screen with an App Store membership, desktop" width="800">

### 11. Removed member: trying a gift code

<img src="../mockups/removing-members/11-removed-gift-code-phone.png" alt="11. Removed member: trying a gift code, phone" width="300">

<img src="../mockups/removing-members/11-removed-gift-code-desktop.png" alt="11. Removed member: trying a gift code, desktop" width="800">

### 12. New account with a removed person's email address

<img src="../mockups/removing-members/12-blocked-email-phone.png" alt="12. New account with a removed person's email address, phone" width="300">

<img src="../mockups/removing-members/12-blocked-email-desktop.png" alt="12. New account with a removed person's email address, desktop" width="800">

### 13. Email to Brittany: the refund to send

<img src="../mockups/removing-members/13-email-refund-phone.png" alt="13. Email to Brittany: the refund to send, phone" width="300">

<img src="../mockups/removing-members/13-email-refund-desktop.png" alt="13. Email to Brittany: the refund to send, desktop" width="800">

### 14. Email to Brittany: an Apple or Google membership

<img src="../mockups/removing-members/14-email-store-phone.png" alt="14. Email to Brittany: an Apple or Google membership, phone" width="300">

<img src="../mockups/removing-members/14-email-store-desktop.png" alt="14. Email to Brittany: an Apple or Google membership, desktop" width="800">

### 15. Email to Brittany: the cancellation failed

<img src="../mockups/removing-members/15-email-stripe-failed-phone.png" alt="15. Email to Brittany: the cancellation failed, phone" width="300">

<img src="../mockups/removing-members/15-email-stripe-failed-desktop.png" alt="15. Email to Brittany: the cancellation failed, desktop" width="800">

