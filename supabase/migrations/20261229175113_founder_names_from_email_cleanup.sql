-- One-time cleanup (approved by Brittany, Dec 29, 2026): founders whose
-- community name is still exactly the first part of their email, put there by
-- the old founding claim (20261229173431 fixes the cause).
--
-- Only founders, only an exact match, and only a name they haven't confirmed.
-- They become "Founding member" and are asked for a name when they next come
-- in (name_chosen_at stays empty). Running it again changes nothing.
update public.flock_profiles fp
set display_name = 'Founding member'
from public.founding_claims fc
where fc.user_id = fp.user_id
  and fp.name_chosen_at is null
  and private.flock_name_from_email(fp.user_id, fp.display_name);
