# Refunding a membership

For memberships bought on the website. You do the refund in the Stripe Dashboard, and the app follows.

**While billing is in test mode**, use the Dashboard's test mode or sandbox. While billing is switched off, the app doesn't react to refunds at all.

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

They get back the time they paid for and didn't use, and the membership ends.

1. In Stripe, open **Subscriptions** and find theirs.
2. Click **⋯**, then **Cancel subscription**.
3. Choose to end it **immediately**.
4. For the refund, choose the **prorated** amount. Stripe works out the unused time.
5. Confirm.

Use this route instead of a refund on its own: a prorated refund is only part of the payment, so by itself it wouldn't end the membership. You might still get a "still active" email if Stripe reports the refund first. Check that the subscription shows as **Canceled**, and ignore the email if it does.

This ends their paid membership. It doesn't block them from joining again.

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
