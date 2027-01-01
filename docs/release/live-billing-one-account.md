# Testing live website billing with one account

Website membership billing on the live site, with real payments, for **one account only**. Everyone else, other admins included, sees exactly what they see today. It doesn't open the Flock.

**Merging the code turns nothing on.** It starts only when all of the settings in step 4 are in place. Brittany does every step in Stripe and Vercel.

**What it costs:** real money on your own card. Your first membership starts with a 14-day free trial, so nothing is charged on day one. You can refund it, but Stripe may keep its processing fee.

## 1. Pick the account

Use an admin account with no founding spot and no Apple membership. Canceling a founding membership gives up the $15 price for good, and the website won't sell to someone who already pays through Apple.

In Supabase, on the production project (`koyqdyamazuuwvqbttnj`), open the SQL editor and run this. It only reads:

```sql
select u.id, u.email,
  exists (select 1 from founding_claims f where f.user_id = u.id) as founder,
  exists (select 1 from entitlements e where e.user_id = u.id and e.source = 'apple') as has_apple,
  exists (select 1 from billing_customers b where b.user_id = u.id) as has_stripe_customer
from user_roles r join auth.users u on u.id = r.user_id
where r.role = 'admin';
```

Pick the row where all three say `false`, and copy its `id`. If `has_stripe_customer` is `true` on any row, tell Claude first: it was made in test mode and won't work with live Stripe.

## 2. Set up live Stripe

Make sure you're in the **live** account, not the sandbox.

**Prices.** Recurring, in US dollars. Copy each price ID (`price_…`).

| Price | Vercel setting it goes in |
|---|---|
| The Flock, $30 a month | `STRIPE_PRICE_FLOCK_MONTHLY` |
| The Flock, $300 a year | `STRIPE_PRICE_FLOCK_YEARLY` |
| Kya's Crew, $45 a month | `STRIPE_PRICE_CREW_MONTHLY` |
| Kya's Crew, $439 a year | `STRIPE_PRICE_CREW_YEARLY` |
| Founding member, $15 a month | `STRIPE_PRICE_FLOCK_FOUNDING` |

**Customer Portal** (Settings → Billing → Customer portal):

- Updating a payment method: on.
- Canceling: on, **at the end of the billing period**.
- Pausing: off.
- Switching plans: on, with only the four regular prices. **Never the $15 one.**
- When someone switches plan during a free trial: **keep the trial**. If it isn't set, the app refuses plan changes.

**Webhook** (Developers → Webhooks), a new endpoint, separate from the gift one:

- Address: `https://app.thekyaproject.com/api/public/stripe/billing`
- Events:
  - `checkout.session.completed`
  - `customer.subscription.created`, `.updated`, `.deleted`, `.paused`, `.resumed`, `.trial_will_end`
  - `invoice.paid`, `invoice.payment_failed`, `invoice.payment_succeeded`
  - `payment_method.attached`
  - `charge.refunded`
- Copy its signing secret (`whsec_…`).

## 3. Check the key that's already in Vercel

`STRIPE_SECRET_KEY` is already in Production, and **gifts use it too**. Look at how it starts:

- `sk_live_` or `rk_live_`: leave it alone.
- `sk_test_`: **stop and tell Claude.** Swapping it also switches gifts to real payments, and gifts then need their own live prices and webhook secret at the same moment.

## 4. Add the settings in Vercel

Project `pet-sitter` → Settings → Environment Variables. Tick **Production only** for every one.

| Setting | Value |
|---|---|
| The five price settings above | the live price IDs |
| `STRIPE_PUBLISHABLE_KEY` | the live publishable key (`pk_live_…`) |
| `STRIPE_BILLING_WEBHOOK_SECRET` | the new webhook's signing secret |
| `JOIN_WEB_CARDS` | `on` |
| `WEB_BILLING_ACCOUNT_ID` | the account ID from step 1. **Add this one last: it's what turns billing on** |

`BILLING_ENABLED` is already there; check that it says `true`. Then redeploy Production, because new settings only count from the next deployment.

## 5. Test it

On a computer, signed in to that account at `app.thekyaproject.com`:

1. Open `app.thekyaproject.com/flock/you/membership`. The two membership cards should show live prices.
2. Join the Flock monthly. It should say when the free trial ends. In live Stripe, the subscription should say **Trialing**.
3. Open `/your-account`, add your card, and check that it shows there.
4. To see a real charge without waiting 14 days, open the subscription in live Stripe and end its free trial now. $30 should be charged, and the payment should appear under receipts on Your account.
5. Cancel from Your account. It should say when the membership ends.
6. Refund the payment in full in Stripe. The subscription should become **Canceled** within a minute or so (`docs/flock/refunds.md`).
7. In Stripe, open the webhook and check that its deliveries succeeded (200).

Then sign in with a **different** admin account: Membership should look as it does today, with no cards.

The free trial happens once per account. If this account joins again, it's charged the same day.

## 6. Turning it off

1. **First cancel the test subscription in Stripe.** Turning billing off in the app doesn't stop Stripe from charging.
2. Delete `WEB_BILLING_ACCOUNT_ID` in Vercel and redeploy.

## Before anyone else can pay

Opening to members is a separate code change Brittany approves (`WEB_BILLING_ONE_ACCOUNT` in `src/lib/webBillingAccess.ts`). The list is in `docs/BACKLOG.md`, "Before billing opens": sales tax, the legal text, trial settings and the rest still apply.
