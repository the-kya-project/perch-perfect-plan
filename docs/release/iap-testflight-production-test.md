# Testing in-app purchase in the iPhone TestFlight app

Decided by Brittany (Dec 23, 2026). TestFlight loads the live site, so this test runs in Production, limited to **one account, on iPhone only**. Everyone else, other admins and Android included, sees what they see today.

**Rules:** one step at a time. Brittany pastes every secret into Vercel herself, never into chat. The two switches go on last, only after she says OK. Live database changes only after she says OK.

## Turning it on, in order

1. **Merge the pull request.** It deploys by itself. Nothing turns on.
2. **Test account (live database).** Brittany signs up in the app with an email address that has no founding claim. Claude then makes that account an admin, because the Flock is closed to everyone else:
   `insert into public.user_roles (user_id, role) select id, 'admin' from auth.users where email = '<test email>';`
   An admin can open the admin screens, so only Brittany should have the sign-in.
   Done Dec 24, 2026.
3. **Vercel, Production only** (pet-sitter → Settings → Environment Variables). Add new entries and leave the Preview ones alone. The keys come from the RevenueCat project **Kya & Co. (sandbox)**.
   - `REVENUECAT_IOS_KEY`: the `appl_…` public key
   - `REVENUECAT_SECRET_KEY`: the "Kya server" secret key. **Sensitive.**
   - `REVENUECAT_WEBHOOK_SECRET`: a new long random value from a password manager. **Sensitive.**
   - `IAP_TEST_ACCOUNT_ID`: the test account's user id, which Claude gives her. Not a secret.
   - Leave `REVENUECAT_ANDROID_KEY` out. This test is iPhone only.
   - Done Dec 24, 2026: the three RevenueCat entries were moved from Preview to Production instead of being typed again, so the old preview test no longer has them.
4. **RevenueCat webhook**, in **Kya & Co. (sandbox)** → Integrations → Webhooks → add one:
   - Name: `Production TestFlight test`
   - URL: `https://app.thekyaproject.com/api/public/revenuecat/webhook`
   - Authorization: the same value as `REVENUECAT_WEBHOOK_SECRET`
   - Environment: **Sandbox**
   - It answers 503 until the switches are on. That's expected.
   - Done Dec 24, 2026 by reusing **Kya sandbox preview**: renamed, pointed at the live app and set to Active, keeping its saved Authorization value. There's no separate preview webhook any more.
5. **Apple notifications: check, no change expected.** App Store Connect → Kya & Co. → App Information → App Store Server Notifications: the Sandbox URL should be RevenueCat's address for the sandbox project, Version 2.
6. **Stop. Brittany says OK.**
7. **Switches, Production only:** `IAP_ENABLED` = `true`, `BILLING_ENABLED` = `true`. Write down which deployment is live now; it's the one to roll back to.
8. **Deploy:** Vercel → Deployments → the live one → ⋯ → **Redeploy**. Settings only take effect in a new deployment.
   The phone keeps its old version until the app is fully closed and opened again: a redeploy of the same code looks like no new release.
9. **Check before buying:** send a test event from the RevenueCat webhook (it should answer 200). The founder account and an Android phone show Membership as before.

**Buy only in the TestFlight copy**, never the App Store copy: the site can't tell the two apart. Apple's sheet must say the purchase is a test and won't be charged. If it doesn't, close it.

Apple renews TestFlight subscriptions once a day, up to 6 times in a week, whatever their real length.

## Turning it off

- **In a hurry:** Vercel → Deployments → the deployment noted in step 7 → ⋯ → **Instant Rollback**. That version has the switches off. Then do the lasting way, because the switches are still saved in Vercel.
- **The lasting way:** delete `IAP_ENABLED` and `BILLING_ENABLED` from **Production** (leave Preview), then **Redeploy** the newest version. After an Instant Rollback, promote that new deployment to Production too, or later merges won't go live.
- **Check:** the test account's Membership in the TestFlight app shows no plans, and a RevenueCat test event answers 503.

Neither one cancels a subscription. Cancel it on the phone.

## Clearing up, in this order

1. **Cancel the test subscription** on the iPhone, while the switches are still on, so the cancellation gets tested too.
2. **Switches off**, as above.
3. **RevenueCat:** delete the `Production TestFlight test` webhook. Do this before step 5, or late events arrive for an account that's gone.
4. **Vercel, Production only:** delete `REVENUECAT_IOS_KEY`, `REVENUECAT_SECRET_KEY`, `REVENUECAT_WEBHOOK_SECRET` and `IAP_TEST_ACCOUNT_ID`, then Redeploy.
5. **Test account:** in the app, signed in as the test account, Settings → Delete account. That removes its membership rows and its admin role with it.
6. **Live database, after Brittany's OK:** Claude looks first, then removes the event log rows the test left. They hold ids only.
   - Look: `select id, event_type, object_id, received_at from public.billing_events where provider = 'apple' order by received_at;`
   - Remove, only if every row is from the test: `delete from public.billing_events where provider = 'apple';`
   - Confirm nothing is left: `select count(*) from public.entitlements where source = 'apple';` should be 0.
7. **RevenueCat:** Customers → the test account's user id → delete the customer.
8. **Vercel, Preview:** the `sandbox/store-billing` branch's leftover entries (`IAP_ENABLED`, `BILLING_ENABLED`, `REVENUECAT_ANDROID_KEY`) and the branch itself, which the preview test no longer needs.

If an existing account is used instead of a new one, **don't delete it**. Skip step 5 and, after Brittany's OK, run `delete from public.entitlements where source = 'apple' and user_id = '<test account id>';`. If it was made an admin only for this test, remove that too.
