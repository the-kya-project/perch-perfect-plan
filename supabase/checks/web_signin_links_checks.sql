-- Verification for 20261228100000_web_signin_links (backlog 1.25: the one-time
-- link from the iPhone app to checkout). Leaves nothing behind: it raises at
-- the end so the whole block rolls back.
--   "WEB SIGNIN CHECKS: n passed, 0 failed"           → all good
--   "WEB SIGNIN CHECKS: n passed, k failed: <names>"  → which ones broke
-- Run by .github/workflows/db-checks.yml on every PR (scripts/db-checks.sh).
do $$
declare
  a uuid := gen_random_uuid();  -- an admin
  f uuid := gen_random_uuid();  -- a free user
  passed int := 0; failed text[] := '{}';
  h1 text := repeat('1', 64); h2 text := repeat('2', 64); h3 text := repeat('3', 64);
  p1 text := repeat('a', 64); p2 text := repeat('b', 64);
  n int; r record; ok boolean; fn text;
begin
  insert into auth.users (instance_id, id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  select '00000000-0000-0000-0000-000000000000', u, 'authenticated', 'authenticated', u::text || '@checks.invalid', '{}', '{}', now(), now()
  from unnest(array[a, f]) u;
  insert into public.user_roles (user_id, role) values (a, 'admin');
  update public.flock_settings set ui_enabled = true, members_open = false;

  -- 1) While the Flock is closed, only an admin gets a code.
  if public.web_signin_create(f, h3, 'flock', 'monthly') = 'off' and not exists (select 1 from public.web_signin_links where user_id = f)
     and public.web_signin_create(a, h1, 'crew', 'yearly') = 'ok'
  then passed := passed + 1; else failed := array_append(failed, 'admins only'); end if;

  -- 2) Five minutes.
  if (select expires_at - created_at = interval '5 minutes' and used_at is null from public.web_signin_links where code_hash = h1)
  then passed := passed + 1; else failed := array_append(failed, 'five minutes'); end if;

  -- 3) Tapping Join again cancels the earlier code.
  perform public.web_signin_create(a, h2, 'flock', 'monthly');
  select count(*) into n from public.web_signin_use(h1, p1);
  if n = 0 then passed := passed + 1; else failed := array_append(failed, 'newest code only'); end if;

  -- 4) The newest works, for the account and plan it was made for, up to an hour.
  select * into r from public.web_signin_use(h2, p1);
  if r.user_id = a and r.membership = 'flock' and r.period = 'monthly'
     and (select pass_expires_at - used_at = interval '1 hour' from public.web_signin_links where code_hash = h2)
  then passed := passed + 1; else failed := array_append(failed, 'code opens its own account'); end if;

  -- 5) Once only.
  select count(*) into n from public.web_signin_use(h2, p2);
  if n = 0 and (select pass_hash = p1 from public.web_signin_links where code_hash = h2)
  then passed := passed + 1; else failed := array_append(failed, 'works once'); end if;

  -- 6) An expired code does nothing.
  insert into public.web_signin_links (user_id, code_hash, membership, period, created_at, expires_at)
  values (a, h3, 'flock', 'yearly', now() - interval '6 minutes', now() - interval '1 minute');
  select count(*) into n from public.web_signin_use(h3, p2);
  if n = 0 then passed := passed + 1; else failed := array_append(failed, 'expired code'); end if;

  -- 7) The pass answers for its account, and nothing else does.
  if (select user_id from public.web_signin_pass(p1)) = a and not exists (select 1 from public.web_signin_pass(p2))
  then passed := passed + 1; else failed := array_append(failed, 'pass'); end if;

  -- 8) The Community's off switch ends it at once.
  update public.flock_settings set ui_enabled = false;
  ok := not exists (select 1 from public.web_signin_pass(p1)) and public.web_signin_create(a, repeat('9', 64), 'flock', 'yearly') = 'off';
  update public.flock_settings set ui_enabled = true;
  if ok then passed := passed + 1; else failed := array_append(failed, 'off switch'); end if;

  -- 9) An old pass, and one that was signed out, do nothing.
  update public.web_signin_links set pass_expires_at = now() - interval '1 second' where code_hash = h2;
  ok := not exists (select 1 from public.web_signin_pass(p1));
  update public.web_signin_links set pass_expires_at = now() + interval '30 minutes' where code_hash = h2;
  perform public.web_signin_end(p1);
  if ok and not exists (select 1 from public.web_signin_pass(p1))
  then passed := passed + 1; else failed := array_append(failed, 'pass ends'); end if;

  -- 10) Ten an hour.
  delete from public.web_signin_links where user_id = a;
  for n in 1..10 loop
    perform public.web_signin_create(a, lpad(to_hex(n), 64, '0'), 'flock', 'yearly');
  end loop;
  if (select count(*) from public.web_signin_links where user_id = a) = 10
     and (select count(*) from public.web_signin_links where user_id = a and expires_at > now()) = 1
     and public.web_signin_create(a, repeat('c', 64), 'flock', 'yearly') = 'rate_limited'
  then passed := passed + 1; else failed := array_append(failed, 'ten an hour'); end if;

  -- 11) Rows go after a day.
  update public.web_signin_links set created_at = now() - interval '25 hours' where code_hash = lpad('1', 64, '0');
  perform private.web_signin_tidy();
  if (select count(*) from public.web_signin_links where user_id = a) = 9
  then passed := passed + 1; else failed := array_append(failed, 'gone after a day'); end if;

  -- 12) App users and visitors can't read the table or call any of it.
  ok := not has_table_privilege('authenticated', 'public.web_signin_links', 'select, insert, update, delete')
    and not has_table_privilege('anon', 'public.web_signin_links', 'select, insert, update, delete')
    and (select relrowsecurity from pg_class where oid = 'public.web_signin_links'::regclass);
  foreach fn in array array['public.web_signin_create(uuid,text,text,text)', 'public.web_signin_use(text,text)', 'public.web_signin_pass(text)',
                            'public.web_signin_end(text)', 'private.flock_enabled_for(uuid)', 'private.web_signin_tidy()'] loop
    ok := ok and not has_function_privilege('authenticated', fn, 'execute') and not has_function_privilege('anon', fn, 'execute');
  end loop;
  if ok then passed := passed + 1; else failed := array_append(failed, 'server only'); end if;

  -- 13) Gone with the account.
  delete from auth.users where id = a;
  if not exists (select 1 from public.web_signin_links where user_id = a)
  then passed := passed + 1; else failed := array_append(failed, 'gone with the account'); end if;

  if array_length(failed, 1) is null then
    raise exception 'WEB SIGNIN CHECKS: % passed, 0 failed', passed;
  end if;
  raise exception 'WEB SIGNIN CHECKS: % passed, % failed: %', passed, array_length(failed, 1), array_to_string(failed, ', ');
end;
$$;
