# Billing in the apps: copy for approval (1.21–1.23)

Every new or changed line, by screen, written as complete sentences. Lines from the approved screens that don't change aren't listed. English only; Dutch comes after the English is approved. Placeholders in brackets are filled in by the app. Status: **approved by Brittany (round 2, Nov 29, 2026)**, including the four word choices in section 10 as written. Dutch still to come (PR #615). Mockups: `docs/flock/mockups/billing/compare-1.21a.html`.

Short labels stay as labels: buttons ("Add my card"), price tiles ("€29.99/mo"), timeline step names ("Today", "Until [date]") and summary rows ("Renews", "Card"), as on the approved screens.

---

## 1. Gift holders and rescue adopters (web and every app)

**Card step**
- Header, gift: "Add a card now so you can stay in the Flock after your gift ends. You won't pay anything until [your free months end]."
- Header, rescue: "Add a card now so you can stay in the Flock after your six free months. You won't pay anything until [your free months end]."
- How it works, step 2 ("Until [your free months end]"):
  - gift, during the free season: "Everything in the Flock stays free through the free season, and then your gift covers you."
  - gift, after the free season: "Your gift covers everything in the Flock until then."
  - rescue: "Your six free months for adopting a rescue parrot cover everything in the Flock."
- How it works, step 3 is dated "[your free months end]".

**Checkout**
- Heading: "You're free until [your free months end]"
- Small print: "You won't be charged until [your free months end]. You can cancel anytime before then from the Membership and billing screen."

**You're all set**
- Under "You're all set": "Welcome to the Flock. You won't be charged until [your free months end]."

**Membership and billing**
- Under "Flock member", gift: "Your gift covers you until [your free months end]."
- Under "Flock member", rescue: "Your six free months cover you until [your free months end]."

---

## 2. The 14-day trial, with no card (no mockup yet)

- Join the Flock, under the button: "Try it free for 14 days. No card needed."
- Membership, under "Flock member": "You're on a free trial until [trial end]."
- Card step header: "Your free trial ends on [trial end]. Add a card now to stay in the Flock, and you won't pay anything until then."
- Card step, How it works, step 2: "Your free trial covers everything in the Flock."
- Someone who has already had a trial: "You've already used your free trial. Pick a plan to join the Flock."

---

## 3. iPhone in the US: the button opens our web checkout

- Under "Add my card · $0 today": "This opens our secure checkout in Safari. If you'd rather pay with Apple, you can start on [end date], when your free time ends."
- From the end date, a second button: "Pay with Apple"

---

## 4. iPhone outside the US: Apple's payment sheet

**Card step**
- Header: "Your free time ended on [end date]. Pick a plan to stay in the Flock."
- Yearly tiles: "€299.99/yr" with "That's about €25 a month." Crew yearly: "€449.99/yr" with "That's about €37.50 a month." and "Save €90". Monthly tiles: "€29.99/mo" and "€44.99/mo" with "Billed monthly". Euro amounts are samples; the app shows Apple's local prices.
- How it works:
  - Today: "Start with your Apple ID. Apple charges your first payment today."
  - After that: "Your membership renews automatically at the same price until you cancel."
  - Cancel anytime: "You can cancel anytime in your iPhone's Settings. Tap your name, then Subscriptions, at least a day before it renews."
- Button: "Continue with Apple"
- Under the button: "You'll pay €299.99 a year, and it renews automatically until you cancel."
- Footer: "You'll pay with your Apple ID." with the links "Restore purchases", "Terms of Use" and "Privacy Policy".

Apple's own sheet that follows is written by Apple, not us.

**You're all set**
- "Welcome to the Flock. Apple will renew your membership on [renewal date]."

**Membership and billing**
- Under "Flock member": "You pay through Apple."
- Button: "Manage in Settings"
- Under the button: "Apple handles your payment, so you can change your plan or cancel in your iPhone's Settings."

---

## 5. Android, every country

In place of the button:
- Heading: "Finish joining on our website"
- Text: "You can set up your membership on the Kya & Co. website. Sign in at app.thekyaproject.com with this account, then come back to the app."

The address is plain text, never a link.

---

## 6. New: 7 days before free time ends

- Heading: "Your free time ends in 7 days"
- Text:
  - web, iPhone in the US and Android: "Your free time in the Flock ends on [end date]. Add a card now to stay, and you won't pay anything until then."
  - iPhone outside the US: "Your free time in the Flock ends on [end date]. You can start your membership with your Apple ID that day."
- Button: "Add my card" (web and iPhone US); "Start with Apple on [end date]", greyed out until then (iPhone outside the US); none on Android.
- Under the button:
  - iPhone US: "This opens our secure checkout in Safari. You can also pay with Apple starting [end date]."
  - iPhone outside the US: "Apple charges you on the day you start, so this button opens when your free time ends. You'll have 7 days after that to start."
  - Android: "You can add a card on the Kya & Co. website at app.thekyaproject.com."
- Feed banner (no mockup yet): "Your free time ends in 7 days. Add a card now to stay in the Flock." Link: "Add a card" (outside the US: "See your options"; Android: "See how").

---

## 7. New: the 7-day grace period

- Heading: "Your free time has ended"
- Text: "You're still in the Flock until [7 days later]. Add a card by then to keep your place. Nothing you've shared is lost." Outside the US: "…Pick a plan by then to keep your place…"
- Buttons: "Add my card" (web); "Add my card" and "Pay with Apple" (iPhone US); "Pick a plan" (iPhone outside the US); none on Android.
- Under the buttons:
  - iPhone US: "This opens our secure checkout in Safari."
  - iPhone outside the US: "You'll pay with your Apple ID, and Apple charges you on the day you start."
  - Android: "You can add a card on the Kya & Co. website at app.thekyaproject.com."
- Feed banner (no mockup yet): "Your free time has ended. You have until [7 days later] to add a card and keep your place."

---

## 8. New: paused membership

- Heading: "Your membership is paused"
- Text: "Add a card to turn it back on. You'll pick up right where you left off." Outside the US: "Pick a plan to turn it back on…"
- Button: "Add a card" (web and iPhone US); "Pick a plan" (iPhone outside the US); none on Android.
- Under the button:
  - iPhone US: "This opens our secure checkout in Safari. You can also pay with Apple."
  - iPhone outside the US: "You'll pay with your Apple ID."
  - Android: "You can add a card on the Kya & Co. website at app.thekyaproject.com."
- Box heading: "Everything you've shared is saved"
- Box text: "Your posts, comments, photos, journeys, clips, profile, chapter and badges are all still here, waiting for you."
- Under it: "Your birds' care plans, weights and health checks aren't part of the Flock. They stay free in the app, as always."

Opening the Flock while paused goes straight to this screen.

---

## 9. Other states in the apps (no mockup yet)

- An older app build: "Please update the app to join the Flock from your iPhone."
- Founder, iPhone outside the US: "Your founding price is set up on the Kya & Co. website, not in the app."
- Founder, Android: "Your founding price is set up on the Kya & Co. website at app.thekyaproject.com."
- Founder, iPhone in the US: the approved founder card step, with the Safari line from section 3.
- Someone who pays on the web, opening Membership in the app: "You pay for your membership on the Kya & Co. website, so you can change your plan or card there." (US: with a "Manage billing" link; elsewhere, plain text.)
- Restore purchases found nothing: "We couldn't find a Flock membership on this Apple ID. If you joined on the website, sign in with the same account."
- Restore purchases found one: "Welcome back. Your membership is active again."
- Waiting for a parent's approval (Ask to Buy): "We're waiting for approval. Your membership starts as soon as it's approved."
- Apple purchase didn't go through: "Your purchase didn't go through, and you weren't charged. Would you like to try again?"
- Apple couldn't renew: "Apple couldn't renew your membership. Update your payment method in your iPhone's Settings by [end of grace] to keep your place." Button: "Open Settings"
- Deleting an account while paying through Apple: "Deleting your account doesn't cancel your Apple subscription. Please cancel it first in your iPhone's Settings. Tap your name, then Subscriptions."

---

## 10. Word choices (approved as written)

- **"Free time"** as the one term for the free season, a gift, rescue months and the trial. "Free months" doesn't fit the 14-day trial.
- **"Pick a plan"** on Apple screens, or "Pick your membership" to match the approved card step's heading.
- **"Paused"**, which says nothing is deleted, or "Ended".
- **"Continue with Apple"** on the Apple button, or "Join with Apple".
