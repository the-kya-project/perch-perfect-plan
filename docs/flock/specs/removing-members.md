# Pausing and removing Flock members (backlog 2.14)

**Status:** approved by Brittany (December 23, 2026): the spec, the mockups, the guidelines wording and "Choices I made", with the answers and changes below. Built in [#680](https://github.com/the-kya-project/perch-perfect-plan/pull/680), which waits for her merge. It must be live before the Flock opens.

**Mockups:** [at the end](#mockups). Every name, date and amount in them is a sample.

## In short

| | Paused | Removed |
|---|---|---|
| How long | 30 days, ends by itself; an admin can end it early | Until an admin lets them back in |
| The Flock | Can read, can't take part | Can't open or join it by any route |
| Their posts and comments | Stay up | Hidden at once, deleted for good after 180 days |
| Journeys they shared | Stay shared | "Just me" at once. The journey stays with the bird for good |
| Membership | Billing continues, with no refund | Website: canceled at once, and Brittany sends the refund by hand. Apple or Google: they cancel and ask that store for a refund |
| What they're told | The reason, the end date, and brittany@thekyaproject.com | The reason, and brittany@thekyaproject.com |
| Care app, birds, records, household, sits | No change | No change |

## Brittany's answers and changes (December 23, 2026)

1. **Shared journeys after 180 days:** the Flock side is deleted (comments, reactions, sharing). The journey itself stays as "Just me" with the bird.
2. **Billing continues during a pause,** with no refund, and the pause message says so.
3. **A removed founder's spot and price** are held for 180 days. After that, the price is gone.
4. **Unused time on a redeemed gift:** no automatic refund. Brittany's email lists the time left, and she decides.
5. **The guidelines wording** is approved. It goes live with this feature, before the Flock opens.
6. **Change A, refunds within 14 days:** if the terms would refund the last payment in full, the refund amount is the whole payment, less anything already refunded. The admin, the member and Brittany's email all show that amount.
7. **Change B, the removal message:** it gives the date their content is deleted for good, and says their journeys stay with their bird.
8. **Change C, their own shared journeys** open for their household as "Just me" as soon as they're removed. Sharing can be restored if they're let back in within 180 days.

## Who can do it, and where

- **Admins only.** Chapter leads and reviewers don't see the buttons, and the database refuses them. An admin can't pause or remove themselves or another admin; the admin role has to be taken away first.
- **From a member's profile** (mockup 1), or from a flag in the review queue. A new admin page, "Paused and removed", lists everyone and holds the history.
- **Steps:** write the reason, see what will happen, then confirm. The reason is required, and the member reads it word for word. A separate private note is optional.
- **A removed member who has deleted their account** has no profile. An admin finds them by typing their email address on that page.

**The private history** records who acted, when and why: each pause, early end, removal and return, plus blocked attempts to join or pay, and what happened to the membership. Only admins can read it, and nobody can edit it. If the person deletes their account, the reasons, notes and link to them are erased. What stays is the dates, the action, which admin took it, and a random removal number that links the entries from one removal. The coded email is never written in the history, because nothing can be deleted from there. It's kept only on the private list of removed addresses, which is also how an admin finds a deleted account by email.

## What a paused member can and can't do

- **Can't:** post, comment, react, RSVP, vote, suggest an event or place, answer Today's idea, join a challenge or pod, share a journey or its updates, leave a finisher tip, or change their public name, bio, photo or shown birds.
- **Can:** read, follow journeys, flag, block, delete their own things, withdraw an RSVP or reaction, stop sharing a journey, leave a pod, manage billing, and use "Just me" journeys.
- A paused chapter lead or reviewer can't do that work until the pause ends.

## What happens to everything else

| | Paused | Removed |
|---|---|---|
| **Free trial** | Keeps running | Ends at once, with nothing to refund. No second trial if they return; an admin can give free time by hand |
| **Founding spot and price** | Kept | Off the founders page at once, and the price can't be used. Both are held for 180 days, then the price is gone |
| **Unredeemed gift** | Redeeming it works, since it only adds membership time | Refused before the code is used. The code still works for someone else |
| **Redeemed gift** | Keeps running | Access stops. The gift's dates keep running. No automatic refund: Brittany's email lists the time left |
| **Gifts they bought for others** | No change | No change |
| **Rescue code** | Works as usual | Refused before it's recorded. A request that's waiting is closed |
| **Events they host** | Stay on. The confirm screen lists them | Canceled, and people going get the usual notice with no reason. To keep one, change the host first |
| **Event and place suggestions** | Waiting ones stay in the queue | Waiting ones are declined. Places already listed stay (no name is shown) |
| **Buddy pods** | Keep their place and can read. Not matched to new pods | Leave the pod. Its usual rules decide whether it carries on |
| **Challenges** | Can't join or enter. Earlier entries stay | Entries are hidden and unfeatured. A wrap-up that names them has to be edited by hand |
| **Votes already cast** | Count | Count, with no name attached |
| **Chapter lead or reviewer role** | On hold | Ends, and doesn't come back by itself |

**Journeys.** Every journey screen is inside the Flock today, so a removed member would have no way to open theirs. They get an "Open my journeys" button that shows only their own household's journeys.
- **Journeys they shared** are there straight away as "Just me", with their own updates and clips. Nobody outside the household can see them.
- **Other members' comments and reactions** on those journeys are hidden from everyone, the household included.
- **Nobody in the household can share those journeys again** while the member is removed.
- **After 180 days,** the comments, reactions and sharing are deleted for good. The journey, its updates and its clips stay.

**Being let back in.** The block and the coded email are deleted, so no copy of the code is left anywhere. That includes the code from an earlier account of theirs that was removed and then deleted. They can join again, and paying again is up to them.
- **Within 180 days,** their hidden posts and comments return once they have a membership. Anything a reviewer took down earlier stays down.
- **Their journeys stay "Just me" until they choose to share again,** so nothing they added in the meantime goes public without them knowing. Sharing one again brings back its comments and reactions.
- **After 180 days,** the deleted content can't come back.

## New accounts and deleted accounts

- When someone is removed, we store a one-way coded version of their email address. The key that makes the code is kept apart from it, so the list alone can't be used to test addresses. It outlives the account.
- **A new account with the same address** can use the care app, but is stopped at every Flock door: joining, trial, checkout, gift, founding spot and rescue code (mockup 12).
- It matches the exact address, ignoring capital letters. A different address isn't caught, and neither is a variation such as name+2@. No card, phone number or device is kept.

## How it's enforced

The app's screens explain the block. **The database enforces it**, so an old page left open or a direct call gets the same answer.

1. **One record of who is paused or removed,** which only the admin functions can write.
2. **Reading.** Every Flock read already asks one of two membership checks, `private.is_flock_member` and `private.can_use_flock`. Both will say no for a removed member, whatever memberships they hold. Most reads also check the author this way, so their content disappears from the Flock at once. Their own shared journeys become private in the same step, which also covers the household's own view of the comments.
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

**The amount** is worked out when they're removed:

| When they're removed | Refund amount | Example |
|---|---|---|
| Within 14 days of a payment the terms refund in full: a first payment on a plan, or a yearly renewal | The whole payment, less anything already refunded | $300.00 paid 6 days ago: $300.00 |
| Any other time, including after a monthly renewal | The last payment, less anything already refunded, times the share of the period left, rounded up to the cent | $300.00 with 306 of 365 days left: $251.51 |

The same amount shows on the admin's remove screen, in the member's message and on their screen, and in Brittany's email. It's worked out again at the moment of removal, in case the form sat open. The member doesn't have to ask for it.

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
> Your posts, comments and shared journeys are no longer visible. Your posts and comments, and the comments and reactions on your journeys, will be deleted for good on {date}, unless the Kya team lets you back in.
>
> **Your journeys stay with your birds.** They're "Just me" now, so only you and your household can see them. In the app, open Community and choose "Open my journeys".
>
> This account can't rejoin the Flock until the Kya team lets you back in. Your birds, records, household and sits haven't changed, and the care app is still free.
>
> {membership line}
>
> Think we got this wrong? Write to brittany@thekyaproject.com and we'll take another look.

**The membership line** depends on how they paid:
- **Website, part of the payment:** "Your membership is canceled, and you won't be charged again. We'll refund the part you haven't used, {amount}, to the card you paid with."
- **Website, within 14 days:** "Your membership is canceled, and you won't be charged again. We'll refund your last payment in full, {amount}, to the card you paid with." If part was already refunded: "We'll refund the rest of your last payment, {amount}, to the card you paid with."
- **Stripe hasn't confirmed yet:** "We're canceling your membership, and we'll refund anything you're charged in the meantime."
- **Free trial:** "Your free trial has ended, and you won't be charged."
- **Apple or Google:** the steps to cancel and ask that store for a refund.
- **Gift, rescue code or free time:** no membership line.

The paragraph about journeys shows only if they have any. A person with one bird sees "your bird".

A short email also goes out if a pause ends early or they're let back in. Every line needs Dutch.

## Community guidelines wording

Two things in today's text would be wrong once this is live. It promises everyone a refund, which we can't do for Apple and Google. "The member's account is paused" also sounds like the care app stops.

**Now** ("What happens when a rule is broken."):
> Most of the time, it starts with a private note from the Kya team. If it keeps happening, the content comes down, then the member's account is paused for 30 days, and after that they're removed from the Flock. Harassment, hateful content, animal cruelty, sharing someone's personal information, and selling birds lead straight to removal. Anyone removed from the Flock gets a refund for the unused part of their membership.

**Approved (December 23, 2026), to go live with this feature:**
> Most of the time, it starts with a private note from the Kya team. If it keeps happening, the content comes down, then the member is paused for 30 days, which means they can read the Flock but can't post or take part. After that, they're removed. Harassment, hateful content, animal cruelty, sharing someone's personal information, and selling birds lead straight to removal.
>
> When someone is removed, their posts, comments, and shared journeys come down, and they can't rejoin unless the Kya team lets them back in. Either way, we'll tell them why privately, and they can write to brittany@thekyaproject.com to ask us to take another look. Their birds, records, and the care app are never affected.
>
> If they paid on our website, we refund the unused part of their membership. If they pay through Apple or Google, the refund comes from the store, and we'll explain how to cancel and ask for one.

**Legal pages** (part of 1.5; these need to match, and their wording is approved with the legal text):
- **Privacy policy, new:** "If we remove you from the Flock and you later delete your account, we keep a one-way coded version of your email address, so that address can't rejoin. We can't turn it back into your address, and we don't use it for anything else. If we let you back in, we delete it."
- **Delete your account page:** the same point, in the list of records that outlive the deletion.
- **Terms:** a refund promise for removed members has to leave out Apple and Google. Compare with the current draft in your Claude document, which I haven't seen.

## Choices I made

Brittany approved these on December 23, 2026.

- A paused member can't change their public profile, since that's a way of posting.
- An admin can add a private note, because the member reads the reason.
- The email to you leaves the reason out. It stays in the history.
- A new account stopped by its email address is told the address can't join, and not that someone was removed.
- If someone buys a gift for a removed person, the buyer isn't warned, since that would tell them about the removal.

**Added with the December 23 changes,** to follow through on change C:
- When someone is let back in, they choose whether to share each journey again. It isn't automatic.
- Nobody else in the household can share those journeys while the member is removed.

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

### 4b. Admin: remove, within 14 days of a first payment or yearly renewal

<img src="../mockups/removing-members/04b-remove-form-within-14-days-phone.png" alt="4b. Admin: remove, within 14 days of a first payment or yearly renewal, phone" width="300">

<img src="../mockups/removing-members/04b-remove-form-within-14-days-desktop.png" alt="4b. Admin: remove, within 14 days of a first payment or yearly renewal, desktop" width="800">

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

### 9b. Removed member: within 14 days of a first payment or yearly renewal

<img src="../mockups/removing-members/09b-removed-within-14-days-phone.png" alt="9b. Removed member: within 14 days of a first payment or yearly renewal, phone" width="300">

<img src="../mockups/removing-members/09b-removed-within-14-days-desktop.png" alt="9b. Removed member: within 14 days of a first payment or yearly renewal, desktop" width="800">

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

### 13b. Email to Brittany: within 14 days, the whole payment

<img src="../mockups/removing-members/13b-email-refund-within-14-days-phone.png" alt="13b. Email to Brittany: within 14 days, the whole payment, phone" width="300">

<img src="../mockups/removing-members/13b-email-refund-within-14-days-desktop.png" alt="13b. Email to Brittany: within 14 days, the whole payment, desktop" width="800">

### 14. Email to Brittany: an Apple or Google membership

<img src="../mockups/removing-members/14-email-store-phone.png" alt="14. Email to Brittany: an Apple or Google membership, phone" width="300">

<img src="../mockups/removing-members/14-email-store-desktop.png" alt="14. Email to Brittany: an Apple or Google membership, desktop" width="800">

### 15. Email to Brittany: the cancellation failed

<img src="../mockups/removing-members/15-email-stripe-failed-phone.png" alt="15. Email to Brittany: the cancellation failed, phone" width="300">

<img src="../mockups/removing-members/15-email-stripe-failed-desktop.png" alt="15. Email to Brittany: the cancellation failed, desktop" width="800">

### 16. Email to the removed member

<img src="../mockups/removing-members/16-email-to-member-phone.png" alt="16. Email to the removed member, phone" width="300">

<img src="../mockups/removing-members/16-email-to-member-desktop.png" alt="16. Email to the removed member, desktop" width="800">
