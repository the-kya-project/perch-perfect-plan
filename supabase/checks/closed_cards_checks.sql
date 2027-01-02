-- Cards closed for good (20270101190000_closed_cards.sql): each account reads
-- and adds only its own, only the named cards exist, nothing can be changed or
-- taken back from the app, signed-out visitors get nothing, and deleting an
-- account removes its rows.
--
-- Self-contained: it raises at the end so the whole block rolls back.
--   "CLOSED CARDS CHECKS: n passed, 0 failed"          → all good
--   "CLOSED CARDS CHECKS: n passed, k failed: <names>" → which broke
do $$
declare
  a uuid := gen_random_uuid();
  b uuid := gen_random_uuid();
  passed int := 0; failed text[] := '{}';
  n int;
  q text;
  denied boolean;
begin
  insert into auth.users (instance_id, id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  values
    ('00000000-0000-0000-0000-000000000000', a, 'authenticated', 'authenticated', a || '@example.com', '{}', '{}', now(), now()),
    ('00000000-0000-0000-0000-000000000000', b, 'authenticated', 'authenticated', b || '@example.com', '{}', '{}', now(), now());

  -- 1) An account closes all three cards.
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  insert into public.closed_cards (user_id, card) values (a, 'home_flock'), (a, 'feed_add_bird'), (a, 'legal_2027');
  select count(*) into n from public.closed_cards;
  reset role;
  if n = 3 then passed := passed + 1; else failed := array_append(failed, 'close own'); end if;

  -- 2) Another account can't see that.
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.closed_cards;
  reset role;
  if n = 0 then passed := passed + 1; else failed := array_append(failed, 'read other'); end if;

  -- 3–6) Another account's row, a card that doesn't exist, a change, a delete.
  foreach q in array array[
    format('insert into public.closed_cards (user_id, card) values (%L, ''home_flock'')', a),
    format('insert into public.closed_cards (user_id, card) values (%L, ''anything'')', b),
    'update public.closed_cards set card = ''home_flock''',
    'delete from public.closed_cards']
  loop
    denied := false;
    set local role authenticated;
    begin
      execute q;
    exception when insufficient_privilege or check_violation then
      denied := true;
    end;
    reset role;
    if denied then passed := passed + 1; else failed := array_append(failed, q); end if;
  end loop;

  -- 7) Signed-out visitors can't read the table.
  denied := false;
  set local role anon;
  begin
    perform 1 from public.closed_cards;
  exception when insufficient_privilege then
    denied := true;
  end;
  reset role;
  if denied then passed := passed + 1; else failed := array_append(failed, 'anon read'); end if;

  -- 8) Deleting the account removes its rows.
  delete from auth.users where id = a;
  select count(*) into n from public.closed_cards where user_id = a;
  if n = 0 then passed := passed + 1; else failed := array_append(failed, 'account deletion'); end if;

  raise exception 'CLOSED CARDS CHECKS: % passed, % failed%', passed, coalesce(array_length(failed, 1), 0),
    case when array_length(failed, 1) > 0 then ': ' || array_to_string(failed, ', ') else '' end;
end $$;
