# Refunding a membership

For memberships bought on the website. You do the refund in the Stripe Dashboard, and the app follows.

**On a preview**, use the Dashboard's sandbox; on the live site, the live Dashboard. While billing is switched off, the app doesn't react to refunds at all.

## What the app does by itself

| What you refund | What happens |
|---|---|
| All of the latest payment, at once or in parts | The membership is canceled right away. Flock access ends, and they're never charged again. |
| Part of a payment | The membership stays. You get one email for each refund. |
| All of an older payment | The membership stays. You get one email. |
| Anything, on a membership that has already ended | Nothing more happens, and there's no email. |

- The care app, their birds and everything they've logged stay as they are. Only the Flock closes.
- If they also have another way in that's still running, such as a gift, they keep the Flock through that.
- A founding member whose membership is canceled loses the $15 founding price for good, however it was canceled.
- Canceling alone never refunds anything.
- **Canceling a refund doesn't bring a membership back.** Once Stripe has canceled it, they'd have to join again.

## 1. A full refund within 14 days

For a first payment on a plan, or a yearly renewal, when they ask within 14 days.

1. In Stripe, open **Payments** and find their latest payment.
2. Click **⋯** next to it, then **Refund payment**.
3. Leave the full amount, pick a reason, and click **Refund**.
4. That's all. Within a minute or so, the subscription should show as **Canceled**. If it doesn't, cancel it by hand (step 2 of the next section) and tell Claude.

## 2. Removing someone who broke the rules

Remove them in the app, not in Stripe. The app ends their access, cancels the membership and works out the refund. You send it.

1. In the Flock, open their profile and choose **Remove** (the "Admins only" card). Write the reason they'll read, check the amount, and confirm.
2. You get an email, "Refund $… in Stripe: a member was removed", with a link to the payment.
3. In Stripe, click **Refund payment** and type the amount from the email. Keep the full amount if the email says it's the whole payment.
4. Pick a reason and click **Refund**. That's all: the membership is already canceled.

**How much:** within 14 days of a first payment or a yearly renewal, the whole payment. Any other time, the part they haven't used. Anything you've already refunded is taken off.

- **If Stripe doesn't confirm the cancellation,** they still have no access. You get an "Action needed" email, and the app tries again every 15 minutes. You can also cancel by hand: **Cancel subscription**, **Immediately**, with no refund. The app sees that and emails you the amount.
- **They can't rejoin** until you let them back in, from Flock settings, **Paused and removed**.
- **A pause** doesn't change billing, and there's nothing to refund.

## 3. A goodwill refund (they stay a member)

1. In Stripe, open **Payments** and find the payment.
2. Click **⋯**, then **Refund payment**.
3. Type a smaller amount than the full payment, pick a reason, and click **Refund**.
4. You'll get an email saying the membership is still active. Nothing changes for them.

**Don't refund the whole latest payment as goodwill:** that cancels the membership.

## Bought through Apple or Google

You can't refund these in Stripe. Apple purchases are refunded by Apple, and Google Play purchases through Google. When the store refunds one in full, access ends by itself.

## Gifts

Refund a gift the same way, from **Payments**. The app marks the gift as refunded (see `/admin/gifts`). None of the rules above apply to gifts.

---
For Claude: the rules are `src/lib/billingRefunds.ts` and `handleRefund` in `src/lib/billingWebhook.ts`; tests are `npm run test:billing` and `scripts/billing-refund-stripe.ts` (real Stripe test mode).
