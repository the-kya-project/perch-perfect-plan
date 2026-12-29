-- Someone who has redeemed a gift can delete their account.
--
-- Deleting an account blanks gift_purchases.redeemed_by (the purchase stays, as a
-- payment record), but the table insisted that a redeemed gift always names its
-- redeemer, so the last step of the deletion failed. The day it was redeemed is
-- still required. A gift with no redeemer grants nothing (private.grant_gift) and
-- can't be redeemed again (its status stays 'redeemed'). Nobody had been affected:
-- production had no redeemed gifts on Dec 29, 2026.
alter table public.gift_purchases drop constraint if exists gift_purchases_redeemed;
alter table public.gift_purchases add constraint gift_purchases_redeemed
  check (status <> 'redeemed' or redeemed_at is not null);
