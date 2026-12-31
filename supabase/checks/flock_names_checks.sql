-- Verification for 20261229173431_flock_names_never_from_email.
--
-- Self-contained and leaves nothing behind: raises at the end so everything
-- rolls back.
--   "FLOCK NAMES CHECKS: n passed, 0 failed"           → all good
--   "FLOCK NAMES CHECKS: n passed, k failed: <names>"  → which ones broke
-- Run by .github/workflows/db-checks.yml on every PR (scripts/db-checks.sh).
create function pg_temp.act(p_user uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$$;
do $$
declare
  fdr uuid := gen_random_uuid();  -- founder, no name
  old uuid := gen_random_uuid();  -- founder whose care name is the email's first part
  nam uuid := gen_random_uuid();  -- founder with a real name
  reg uuid := gen_random_uuid();  -- regular member, no name
  ana uuid := gen_random_uuid();  -- "Ana", ana…@
  lee uuid := gen_random_uuid();  -- a name from an email, stored before the fix
  tag text := substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);
  v text := private.flock_guidelines_version();
  passed int := 0; failed text[] := '{}';
  ok boolean; st text; n int;
begin
  insert into auth.users (instance_id, id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  select '00000000-0000-0000-0000-000000000000', x.id, 'authenticated', 'authenticated', x.who || tag || '@checks.invalid', '{}', '{}', now(), now()
  from (values (fdr, 'fdr'), (old, 'old'), (nam, 'nam'), (reg, 'reg'), (ana, 'ana'), (lee, 'lee')) as x(id, who);
  update public.profiles set display_name = 'old' || tag, first_name = 'old' || tag, full_name = 'old' || tag where id = old;
  update public.profiles set display_name = 'Nadia Moss', first_name = 'Nadia', full_name = 'Nadia Moss' where id = nam;
  insert into public.flock_guideline_agreements (user_id, version)
  select x, public.current_guidelines_version() from unnest(array[fdr, old, nam, reg, ana, lee]) as x on conflict do nothing;
  update public.flock_settings set ui_enabled = true, members_open = true, flock_opens_at = now() - interval '1 day',
    free_season_ends_at = now() + interval '90 days' where id;
  delete from public.founding_claims where spot_number > 45;  -- room for three; rolled back

  -- 1) Claiming never uses the email; a real name is still used.
  foreach st in array array[fdr::text, old::text, nam::text] loop
    perform pg_temp.act(st::uuid);
    set local role authenticated; perform public.claim_founding_spot('great-lakes', 'checks'); reset role;
  end loop;
  ok := (select array_agg(display_name order by array_position(array[fdr, old, nam], user_id)) from public.flock_profiles where user_id in (fdr, old, nam))
        = array['Founding member', 'Founding member', 'Nadia'];
  if ok then passed := passed + 1; else failed := array_append(failed, 'a founding claim never names someone from their email'); end if;

  -- 2) A founder with no name is asked, can't join without one, and joins with one.
  perform pg_temp.act(fdr);
  set local role authenticated;
  ok := public.flock_name_needed();
  foreach st in array array['', '   ', 'Member', 'Founding member', 'me@example.com'] loop
    begin perform public.flock_agree('texas', st, true, v, 'founding'); ok := false;
    exception when others then ok := ok and sqlerrm = 'name_required'; end;
  end loop;
  reset role;
  ok := ok and not exists (select 1 from public.flock_agreements where user_id = fdr);
  set local role authenticated;
  perform public.flock_agree('texas', '  Robin T. ', true, v, 'founding');
  ok := ok and not public.flock_name_needed();
  reset role;
  ok := ok and (select display_name = 'Robin T.' and region_slug = 'texas' and name_chosen_at is not null from public.flock_profiles where user_id = fdr);
  if ok then passed := passed + 1; else failed := array_append(failed, 'a founder without a name has to give one to join'); end if;

  -- 3) The same for a regular member.
  perform pg_temp.act(reg);
  set local role authenticated;
  ok := public.flock_name_needed();
  begin perform public.flock_agree('texas', null, true, v, 'care_app'); ok := false;
  exception when others then ok := ok and sqlerrm = 'name_required'; end;
  reset role;
  ok := ok and not exists (select 1 from public.flock_profiles where user_id = reg);
  set local role authenticated;
  perform public.flock_agree('texas', 'Reg P.', true, v, 'care_app');
  ok := ok and not public.flock_name_needed();
  reset role;
  ok := ok and (select display_name from public.flock_profiles where user_id = reg) = 'Reg P.';
  if ok then passed := passed + 1; else failed := array_append(failed, 'a regular member without a name has to give one to join'); end if;

  -- 4) A real name already there is kept, and nobody is asked again.
  perform pg_temp.act(nam);
  set local role authenticated;
  ok := not public.flock_name_needed();
  perform public.flock_agree('texas', '', true, v, 'founding');
  reset role;
  ok := ok and (select display_name = 'Nadia' and region_slug = 'texas' from public.flock_profiles where user_id = nam);
  if ok then passed := passed + 1; else failed := array_append(failed, 'a real name is kept'); end if;

  -- 5) Stored before the fix: asked once, unchanged until they answer, and
  --    choosing the same name on purpose keeps it. A capital makes it a name.
  insert into public.entitlements (user_id, plan, status, source, starts_at)
  select x, 'comp', 'active', 'manual', now() - interval '1 day' from unnest(array[lee, ana, fdr, old, nam]) as x;
  insert into public.flock_profiles (user_id, display_name, region_slug) values
    (lee, 'lee' || tag, 'texas'), (ana, 'Ana' || tag, 'texas');
  perform pg_temp.act(ana);
  set local role authenticated; ok := not public.flock_name_needed(); reset role;
  perform pg_temp.act(lee);
  set local role authenticated;
  ok := ok and public.flock_name_needed();
  begin perform public.flock_set_name(' '); ok := false; exception when others then ok := ok and sqlerrm = 'name_required'; end;
  reset role;
  ok := ok and (select display_name from public.flock_profiles where user_id = lee) = 'lee' || tag;
  set local role authenticated;
  perform public.flock_set_name('lee' || tag);
  ok := ok and not public.flock_name_needed();
  reset role;
  if ok then passed := passed + 1; else failed := array_append(failed, 'an older name from an email is asked about once, and kept if chosen'); end if;

  -- 6) Edit profile can't blank it or set a placeholder, and a change counts as chosen.
  perform pg_temp.act(ana);
  set local role authenticated;
  ok := true;
  begin update public.flock_profiles set display_name = 'Member' where user_id = ana; ok := false;
  exception when others then ok := ok and sqlerrm = 'name_required'; end;
  update public.flock_profiles set display_name = 'Ana B.' where user_id = ana;
  reset role;
  ok := ok and (select name_chosen_at is not null from public.flock_profiles where user_id = ana);
  -- Changed for them: not chosen, so they're asked.
  perform set_config('request.jwt.claims', '', true);
  update public.flock_profiles set display_name = 'Member' where user_id = ana;
  perform pg_temp.act(ana);
  set local role authenticated; ok := ok and public.flock_name_needed(); reset role;
  if ok then passed := passed + 1; else failed := array_append(failed, 'editing: never blank, and a change counts as chosen'); end if;

  -- 7) The founding members page: no name from an email, even a stored one.
  perform set_config('request.jwt.claims', '', true);
  update public.flock_profiles set display_name = 'old' || tag where user_id = old;
  update public.founding_claims set show_on_founders_page = true where user_id in (fdr, old, nam);
  perform pg_temp.act(reg);
  insert into public.entitlements (user_id, plan, status, source, starts_at) values (reg, 'comp', 'active', 'manual', now() - interval '1 day');
  set local role authenticated;
  ok := not exists (select 1 from public.flock_founders() where display_name = 'old' || tag);
  reset role;
  select count(*) into n from public.founding_claims c join private.flock_founders() f on f.spot_number = c.spot_number
    where (c.user_id = old and f.display_name = 'Founding member') or (c.user_id = fdr and f.display_name = 'Robin T.') or (c.user_id = nam and f.display_name = 'Nadia');
  ok := ok and n = 3;
  if ok then passed := passed + 1; else failed := array_append(failed, 'the founding members page never shows a name from an email'); end if;

  -- 8) The one-time cleanup, the statement in 20261229175113_founder_names_from_email_cleanup:
  --    only an unconfirmed founder's name from their email changes, and they're
  --    still asked. A real name, a confirmed match and a non-founder stay.
  perform set_config('request.jwt.claims', '', true);
  update public.flock_profiles set display_name = 'fdr' || tag, name_chosen_at = clock_timestamp() where user_id = fdr;
  update public.flock_profiles set display_name = 'reg' || tag where user_id = reg;
  update public.flock_profiles fp
  set display_name = 'Founding member'
  from public.founding_claims fc
  where fc.user_id = fp.user_id
    and fp.name_chosen_at is null
    and private.flock_name_from_email(fp.user_id, fp.display_name);
  ok := (select array_agg(display_name order by array_position(array[old, fdr, nam, reg], user_id)) from public.flock_profiles where user_id in (old, fdr, nam, reg))
        = array['Founding member', 'fdr' || tag, 'Nadia', 'reg' || tag]
    and private.flock_name_needed(old);
  if ok then passed := passed + 1; else failed := array_append(failed, 'the cleanup changes only unconfirmed founder names from an email'); end if;

  -- 9) Nobody can ask about someone else, and signed-out visitors can't call these.
  ok := not has_function_privilege('authenticated', 'private.flock_name_needed(uuid)', 'execute')
    and not has_function_privilege('authenticated', 'private.flock_name_from_email(uuid, text)', 'execute')
    and not has_function_privilege('authenticated', 'private.flock_care_name(uuid)', 'execute')
    and not has_function_privilege('anon', 'public.flock_name_needed()', 'execute')
    and not has_function_privilege('anon', 'public.flock_set_name(text)', 'execute');
  if ok then passed := passed + 1; else failed := array_append(failed, 'only about yourself, only signed in'); end if;

  raise exception 'FLOCK NAMES CHECKS: % passed, % failed%', passed, coalesce(array_length(failed, 1), 0),
    case when array_length(failed, 1) > 0 then ': ' || array_to_string(failed, '; ') else '' end;
end $$;
