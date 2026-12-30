-- The rescue cards for admins: an account with no name shows the member's
-- community name (never the "Member" placeholder) instead of "No name on this
-- account". Same columns and grants; only account_name's last fallback is new.
create or replace function private.admin_rescue_redemptions(p_status text)
returns table (redemption_id uuid, partner_id uuid, partner_name text, bird_name text, species text, adopted_on date, account_name text,
               status text, created_at timestamptz, reviewed_at timestamptz, has_founding boolean, account_email text, months integer, added_to text)
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform private.assert_flock_admin();
  if coalesce(p_status, '') not in ('pending', 'approved', 'declined') then
    raise exception 'pending, approved or declined' using errcode = '22023';
  end if;
  return query
    select r.id, p.id, p.name, r.bird_name, r.species, r.adopted_on,
           coalesce(nullif(btrim(pr.full_name), ''), nullif(btrim(pr.first_name), ''),
                    case when not private.flock_name_blank(fp.display_name) then btrim(fp.display_name) end),
           r.status, r.created_at, r.reviewed_at, private.rescue_has_founding(r.user_id),
           u.email::text, p.trial_months, case when r.status = 'approved' then coalesce(r.added_to, 'trial') else private.rescue_adds_to(r.user_id) end
    from public.rescue_redemptions r
    join public.rescue_partners p on p.id = r.partner_id
    join auth.users u on u.id = r.user_id
    left join public.profiles pr on pr.id = r.user_id
    left join public.flock_profiles fp on fp.user_id = r.user_id
    where r.status = p_status
    order by case when p_status = 'pending' then r.created_at end asc,
             r.reviewed_at desc nulls last, r.created_at desc
    limit 200;
end;
$$;
