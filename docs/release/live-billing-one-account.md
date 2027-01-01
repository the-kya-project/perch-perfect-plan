# Live website billing

**Since Jan 1, 2027, website billing on the live site is on for everyone.** These steps were first used to test it with one account. Brittany's live test passed that day: joining, the free trial, saving a card, a $30 charge and canceling at the end of the period, with every webhook delivery answered 200. **A live refund hasn't been tested yet** (step 5, number 6).

- **It doesn't open the Flock.** Until Brittany opens it, only admins can see membership prices in the app, join or pay. The public founding members and gift pages show their own prices, as they always have.
- **`WEB_BILLING_ACCOUNT_ID` does nothing now.** It can stay in Vercel or be deleted; the site works the same either way.
- Steps 2 to 4 are the record of how live Stripe is set up. Brittany does every step in Stripe and Vercel.

**What it costs:** real money on your own card. Your first membership starts with a 14-day free trial, so nothing is charged on day one. You can refund it, but Stripe may keep its processing fee.

## 1. Pick an account to test with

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
- Moving to a cheaper plan (Stripe calls it **Manage downgrades**): **at the end of the billing period**, for both a lower price and a shorter period. **Done in live Stripe (Brittany, Jan 1, 2027).** Upgrades are still immediate. Stripe's own setting is "Update immediately"; don't go back to it. The app's fix for waiting switches ([#696](https://github.com/the-kya-project/perch-perfect-plan/pull/696)) went live first.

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

- `sk_live_`: it can do everything memberships need. Leave it alone.
- `rk_live_`: this is a **restricted key**, and it works only if it has every permission below. A missing one doesn't show up until that step is tried, as an error for the member or a failed webhook. In Stripe, open Developers → API keys, edit that key, and check each line:

  | In Stripe | Needs | What it's for |
  |---|---|---|
  | Customers | Write | joining |
  | Subscriptions | Write | starting, changing and ending memberships, and reading and moving a plan change that's waiting. Stripe calls that a subscription schedule, and it has no permission of its own |
  | Checkout Sessions | Write | adding a card; gifts |
  | Setup Intents | Write | checking a card on our checkout page |
  | Payment Intents | Read | paying on the day; working out a refund |
  | Payment Methods | Read | showing which card is saved |
  | Invoices (with invoice payments) | Write | receipts, the next amount, and charging when a paused membership starts again |
  | Charges and Refunds | Read | noticing a refund |
  | Prices and Products | Read | every price on the site |
  | Coupons and Promotion Codes | Read | discount codes |
  | Customer portal | Write | changing a card or plan, canceling, and the founders' own page |

  Stripe's own list of what each request needs: https://docs.stripe.com/keys/permissions-reference. All of the app's requests were checked against it on Jan 1, 2027. To try a test key with only these permissions: `npx --yes vite-node scripts/limited-key-stripe.ts`. If Stripe ever refuses to show a waiting plan change, Your account leaves out that line, the emails before a charge still go out, and an error report (`WaitingSwitchUnread`) is sent.

  Stripe groups and names some of these a little differently from time to time. The live test on Jan 1, 2027 covered joining, adding a card, one charge and canceling. It didn't cover refunds, discount codes, a founder's page or a paused membership starting again.
- `sk_test_`: **stop and tell Claude.** Swapping it also switches gifts to real payments, and gifts then need their own live prices and webhook secret at the same moment.

## 4. Add the settings in Vercel

Project `pet-sitter` → Settings → Environment Variables. Tick **Production only** for every one.

| Setting | Value |
|---|---|
| The five price settings above | the live price IDs |
| `STRIPE_PUBLISHABLE_KEY` | the live publishable key (`pk_live_…`) |
| `STRIPE_BILLING_WEBHOOK_SECRET` | the new webhook's signing secret |
| `JOIN_WEB_CARDS` | `on` |

`BILLING_ENABLED` must say `true`: it's the switch for all of website billing. Then redeploy Production, because new settings only count from the next deployment.

## 5. Test it

On a computer, signed in to that account at `app.thekyaproject.com`:

1. Open `app.thekyaproject.com/flock/you/membership`. The two membership cards should show live prices.
2. Join the Flock monthly. It should say when the free trial ends. In live Stripe, the subscription should say **Trialing**.
3. Open `/your-account`, add your card, and check that it shows there.
4. To see a real charge without waiting 14 days, open the subscription in live Stripe and end its free trial now. $30 should be charged, and the payment should appear under receipts on Your account.
5. Cancel from Your account. It should say when the membership ends.
6. Refund the payment in full in Stripe. The subscription should become **Canceled** within a minute or so (`docs/flock/refunds.md`).
7. In Stripe, open the webhook and check that its deliveries succeeded (200).

Then sign in with an account that **isn't** an admin. While the Flock is closed, `/flock/you/membership` and `/checkout` should both go to Home.

The free trial happens once per account. If this account joins again, it's charged the same day.

## 6. Turning it off

In Vercel, set `BILLING_ENABLED` to `false` (Production) and redeploy. That turns off all website billing, for everyone.

**It doesn't stop Stripe from charging people who already joined,** and while it's off they can't change their card or cancel in the app, and Stripe's messages aren't recorded until it's back on. So use it for an emergency, and cancel any test membership in Stripe first.

To stop new people joining without touching anyone's billing, close the Flock instead (`select public.admin_set_flock_members_open(false);`).

## Before members can join

Billing being on is only half of it: members can join once Brittany opens the Flock. What's left is in `docs/BACKLOG.md`, "Before billing opens" and "When Brittany says we're opening".
