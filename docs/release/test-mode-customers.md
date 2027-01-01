# Finding test-mode customers in the live database

`billing_customers` links an account to its customer in Stripe. Live Stripe doesn't know a customer made in test mode, so an account with one:

- **can't be deleted:** the app can't confirm the membership is canceled, so it stops and deletes nothing;
- **can't join** on the website;
- and, if it also has a membership row, makes the 15-minute free-time job or the daily reminder email Brittany that something failed.

Nothing in the row says which kind it is. A customer ID (`cus_…`) looks the same in both.

## How to check

**1. List the rows.** In the Supabase SQL editor, on the production project (`koyqdyamazuuwvqbttnj`). This only reads:

```sql
select b.user_id, b.stripe_customer_id, b.created_at,
  (select count(*) from entitlements e where e.user_id = b.user_id and e.source = 'stripe') as membership_rows
from billing_customers b
order by b.created_at;
```

No rows means there's nothing to do.

**2. Look each one up in live Stripe.** Make sure you're in the live account, not the sandbox, and paste the `cus_…` ID into the search box.

- **Found:** it's real. Leave it alone.
- **Not found:** it was made in test mode. Searching for it in the sandbox should find it.

**3. Check for membership rows from test mode,** the same way, with each subscription ID (`sub_…`):

```sql
select user_id, external_ref, status, plan, created_at
from entitlements where source = 'stripe' order by created_at;
```

**4. Send Claude the IDs that weren't found.** Nothing is deleted until Brittany has seen the exact list and said yes. Deleting a test-mode row takes away no real membership; the next time that person joins, the app makes them a live customer.
