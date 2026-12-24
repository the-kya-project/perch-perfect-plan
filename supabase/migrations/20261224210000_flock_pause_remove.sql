-- Backlog 2.14: pausing and removing Flock members. Spec (approved by Brittany,
-- Dec 23-24, 2026): docs/flock/specs/removing-members.md.
--
-- Flock only. The care app, birds, records, household and sits are never read
-- or changed here, except that a removed person's own shared journeys turn to
-- "Just me".
--
-- What's new:
--   1. public.flock_standing: who is paused or removed right now (one row each).
--      private.flock_removed / flock_on_hold / flock_barred answer from it. A
--      pause ends by its own end time, so nothing has to run for it to end.
--   2. public.flock_standing_history: the private history. Append-only for every
--      role, service_role included; when an account is deleted the reason, note,
--      details and link to the person are erased and the rest stays. It never
--      holds the coded email: removal_id links one removal's rows.
--   3. private.flock_removed_emails: a one-way coded email per removal (HMAC,
--      key in the Vault, never in a file). It outlives the account, and goes when
--      the person is let back in.
--      private.flock_blocked_accounts: accounts found using such an address.
--   4. public.flock_journey_holds: a removed person's shared journeys, now
--      "Just me". While a hold exists, others' comments and reactions are hidden
--      from everyone; sharing the journey again removes the hold.
--   5. public.flock_membership_ends: the website membership to cancel, retried
--      until Stripe confirms, and the refunds for Brittany to send by hand.
--      public.flock_removal_alerts: each alert email once.
--
-- What changes in existing Flock functions (each patched from its live
-- definition with exact replacements, so a later rewrite must keep these lines):
--   * is_flock_member and can_use_flock say no for a removed person or a blocked
--     email address, whatever memberships they hold. Every Flock read and write
--     asks one of them.
--   * flock_blocked(a, b) is also true when either person is removed, which takes
--     a removed person out of every count, list and notification that already
--     leaves out blocked members.
--   * Places that didn't check the person at all: event counts and host names,
--     Today's idea tally, challenge counts.
--   * One "good standing" trigger on every table a member writes to.

-- 1) Who is paused or removed -----------------------------------------------------------

create table if not exists public.flock_standing (
  user_id uuid primary key references auth.users(id) on delete cascade,
  state text not null check (state in ('paused', 'removed')),
  since timestamptz not null default now(),
  ends_at timestamptz,
  reason text not null check (length(btrim(reason)) between 1 and 2000),
  note text check (note is null or length(note) <= 2000),
  acted_by uuid references auth.users(id) on delete set null,
  removal_id uuid,
  content_due_at timestamptz,
  content_deleted_at timestamptz,
  message_emailed_at timestamptz,
  constraint flock_standing_shape check (
    (state = 'paused' and ends_at is not null and removal_id is null)
    or (state = 'removed' and ends_at is null and removal_id is not null and content_due_at is not null))
);
create index if not exists flock_standing_acted_by_idx on public.flock_standing (acted_by);

create table if not exists public.flock_standing_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  removal_id uuid, -- links one removal's rows; never the coded email, which can't be deleted from here
  action text not null check (action in ('paused', 'pause_ended', 'removed', 'let_back_in', 'blocked_attempt',
                                         'membership_canceled', 'membership_unconfirmed', 'late_charge', 'store_charge',
                                         'content_deleted')),
  acted_by uuid references auth.users(id) on delete set null,
  reason text,
  note text,
  detail jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists flock_standing_history_user_idx on public.flock_standing_history (user_id, created_at desc);
create index if not exists flock_standing_history_created_idx on public.flock_standing_history (created_at desc);
create index if not exists flock_standing_history_acted_by_idx on public.flock_standing_history (acted_by);

-- The one-way codes. In private: no API role can reach the schema's tables.
create table if not exists private.flock_removed_emails (
  code text not null,
  removal_id uuid not null,
  user_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (code, removal_id)
);
create index if not exists flock_removed_emails_user_idx on private.flock_removed_emails (user_id);

create table if not exists private.flock_blocked_accounts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  code text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.flock_journey_holds (
  journey_id uuid primary key references public.journeys(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists flock_journey_holds_user_idx on public.flock_journey_holds (user_id);

create table if not exists public.flock_membership_ends (
  user_id uuid primary key references auth.users(id) on delete cascade,
  removed_at timestamptz not null,
  status text not null default 'pending' check (status in ('pending', 'confirmed')),
  was_trial boolean not null default false,
  had_membership boolean not null default false,
  -- [{invoice_id, charge_id, subscription_id, plan, amount_cents, paid_cents,
  --   refunded_cents, currency, paid_at, why: part|full|late, days_left, days_total}]
  refunds jsonb not null default '[]'::jsonb,
  attempts integer not null default 0,
  last_error text,
  last_tried_at timestamptz,
  confirmed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists flock_membership_ends_pending_idx on public.flock_membership_ends (status) where status = 'pending';

create table if not exists public.flock_removal_alerts (
  key text primary key check (length(key) <= 300),
  user_id uuid references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  emailed_at timestamptz
);
create index if not exists flock_removal_alerts_user_idx on public.flock_removal_alerts (user_id);

do $$
declare t text;
begin
  foreach t in array array['flock_standing', 'flock_standing_history', 'flock_journey_holds', 'flock_membership_ends', 'flock_removal_alerts'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from public, anon, authenticated', t);
    execute format('grant select, insert, update, delete on table public.%I to service_role', t);
    execute format('drop policy if exists "%s no direct access" on public.%I', t, t);
    execute format('create policy "%s no direct access" on public.%I for select to authenticated using (false)', t, t);
  end loop;
end $$;
revoke all on table private.flock_removed_emails, private.flock_blocked_accounts from public, anon, authenticated;

-- History can't be edited or deleted by anyone. The one change allowed is
-- forgetting a person: their link goes (account deletion), and with it the
-- reason, the note and the details. An admin's own link may go the same way.
create or replace function private.flock_history_append_only()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'the history can''t be deleted' using errcode = '42501';
  end if;
  if new.id is distinct from old.id or new.action is distinct from old.action or new.created_at is distinct from old.created_at
     or new.removal_id is distinct from old.removal_id
     or (new.user_id is distinct from old.user_id and new.user_id is not null)
     or (new.acted_by is distinct from old.acted_by and new.acted_by is not null)
     or (new.user_id is not distinct from old.user_id
         and (new.reason is distinct from old.reason or new.note is distinct from old.note or new.detail is distinct from old.detail)) then
    raise exception 'the history can''t be edited' using errcode = '42501';
  end if;
  if new.user_id is null and old.user_id is not null then
    new.reason := null; new.note := null; new.detail := '{}'::jsonb;
  elsif new.user_id is null and (new.reason is not null or new.note is not null or new.detail <> '{}'::jsonb) then
    raise exception 'the history can''t be edited' using errcode = '42501';
  end if;
  return new;
end;
$$;
drop trigger if exists flock_standing_history_append_only on public.flock_standing_history;
create trigger flock_standing_history_append_only before update or delete on public.flock_standing_history
  for each row execute function private.flock_history_append_only();

-- 2) The coded email ----------------------------------------------------------------------

-- The key: made here, kept only in the Vault, never rotated (a new key would
-- make every stored code useless).
do $$
begin
  if not exists (select 1 from vault.secrets where name = 'flock_removed_email_key') then
    perform vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'flock_removed_email_key',
      'HMAC key for the coded emails of removed Flock members (private.flock_removed_emails). Never rotate: the stored codes can''t be remade.');
  end if;
end $$;

create or replace function private.flock_email_code(p_email text)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_key text;
  v_email text := lower(btrim(coalesce(p_email, '')));
begin
  if v_email = '' then return null; end if;
  select s.decrypted_secret into v_key from vault.decrypted_secrets s where s.name = 'flock_removed_email_key';
  if v_key is null then raise exception 'flock_removed_email_key is missing from the Vault'; end if;
  return encode(extensions.hmac(v_email, v_key, 'sha256'), 'hex');
end;
$$;

-- 3) The questions every other function asks ------------------------------------------------

create or replace function private.flock_removed(p_user_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.flock_standing s where s.user_id = p_user_id and s.state = 'removed'); $$;

-- Paused right now.
create or replace function private.flock_on_hold(p_user_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.flock_standing s where s.user_id = p_user_id and s.state = 'paused' and s.ends_at > now()); $$;

-- Removed, or an account using a removed person's email address.
create or replace function private.flock_barred(p_user_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select 1 from public.flock_standing s where s.user_id = p_user_id and s.state = 'removed')
      or exists (select 1 from private.flock_blocked_accounts b where b.user_id = p_user_id);
$$;

-- Checks the account's email address now, and keeps flock_blocked_accounts in
-- step. Returns null, 'removed' or 'email_blocked'. Called at every door.
create or replace function private.flock_check_door(p_user_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_code text;
begin
  if p_user_id is null then return null; end if;
  if private.flock_removed(p_user_id) then return 'removed'; end if;
  if exists (select 1 from private.flock_removed_emails) then
    select private.flock_email_code(u.email) into v_code from auth.users u where u.id = p_user_id;
    if v_code is not null and exists (select 1 from private.flock_removed_emails e where e.code = v_code) then
      insert into private.flock_blocked_accounts (user_id, code) values (p_user_id, v_code)
      on conflict (user_id) do update set code = excluded.code where private.flock_blocked_accounts.code <> excluded.code;
      return 'email_blocked';
    end if;
  end if;
  delete from private.flock_blocked_accounts b where b.user_id = p_user_id;
  return null;
end;
$$;

create or replace function private.flock_assert_door(p_user_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
declare v text := private.flock_check_door(p_user_id);
begin
  if v is not null then raise exception '%', 'flock_' || v using errcode = '42501'; end if;
end;
$$;

-- A membership row written for an account with a blocked address (a store
-- purchase, a grant by hand, a payment that raced the check) marks the account,
-- so the row gives it no access. The write itself is never refused.
create or replace function private.flock_entitlement_check_email()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  perform private.flock_check_door(new.user_id);
  return null;
end;
$$;
drop trigger if exists entitlements_check_removed_email on public.entitlements;
create trigger entitlements_check_removed_email after insert on public.entitlements
  for each row execute function private.flock_entitlement_check_email();

create or replace function private.flock_history_add(p_user_id uuid, p_action text, p_acted_by uuid, p_reason text, p_note text, p_detail jsonb)
returns void language sql security definer set search_path = ''
as $$
  insert into public.flock_standing_history (user_id, removal_id, action, acted_by, reason, note, detail)
  select p_user_id, s.removal_id, p_action, p_acted_by, p_reason, p_note, coalesce(p_detail, '{}'::jsonb)
  from (select 1) one left join public.flock_standing s on s.user_id = p_user_id;
$$;

-- A stopped attempt to join, pay or redeem: once per door per day per account.
create or replace function private.flock_log_attempt(p_user_id uuid, p_door text)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_why text := private.flock_check_door(p_user_id);
begin
  if v_why is null or p_door is null or p_door not in ('join', 'trial', 'checkout', 'add_card', 'promo', 'gift', 'founding', 'rescue', 'store') then return; end if;
  if exists (select 1 from public.flock_standing_history h
             where h.user_id = p_user_id and h.action = 'blocked_attempt' and h.detail ->> 'door' = p_door
               and h.created_at > now() - interval '1 day') then return; end if;
  perform private.flock_history_add(p_user_id, 'blocked_attempt', null, null, null, jsonb_build_object('door', p_door, 'why', v_why));
end;
$$;

-- Others' comments and reactions on this journey are hidden from everyone.
create or replace function private.flock_journey_held(p_journey_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.flock_journey_holds h where h.journey_id = p_journey_id); $$;

-- 4) The existing functions, patched from their live definitions --------------------------------

create or replace function private.flock_standing_patch(p_sig text, p_pairs text[])
returns void language plpgsql set search_path = ''
as $$
declare
  v_def text := pg_get_functiondef(p_sig::regprocedure);
  i integer;
begin
  for i in 1 .. array_length(p_pairs, 1) by 2 loop
    if position(p_pairs[i + 1] in v_def) > 0 then continue; end if; -- already patched
    if position(p_pairs[i] in v_def) = 0 then
      raise exception 'flock_standing_patch(%): anchor not found: %', p_sig, p_pairs[i];
    end if;
    v_def := replace(v_def, p_pairs[i], p_pairs[i + 1]);
  end loop;
  execute v_def;
end;
$$;

select private.flock_standing_patch('private.is_flock_member(uuid)', array[
  'select exists (
    select 1 from public.entitlements e',
  'select not private.flock_barred(p_user_id) and exists (
    select 1 from public.entitlements e']);
select private.flock_standing_patch('private.can_use_flock(uuid)', array[
  'p_user_id is not null and (',
  'p_user_id is not null and not private.flock_barred(p_user_id) and (']);

-- A removed person keeps their own household's journeys ("Open my journeys"):
-- the free level, which has no sharing and no community content.
select private.flock_standing_patch('private.can_use_journeys(uuid)', array[
  'private.journeys_on_for(p_user_id));',
  'private.journeys_on_for(p_user_id) or private.flock_removed(p_user_id));']);

-- Blocks between two people, and nothing else (the old flock_blocked).
create or replace function private.flock_blocks_between(p_a uuid, p_b uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select p_a is not null and p_b is not null and p_a <> p_b
     and coalesce(current_setting('kya.flock_ignore_blocks', true), '') <> 'on'
     and exists (
       select 1 from public.flock_blocks b
       where (b.blocker_id = p_a and b.blocked_id = p_b)
          or (b.blocker_id = p_b and b.blocked_id = p_a)
     );
$$;
create or replace function private.flock_blocked(p_a uuid, p_b uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select p_a is not null and p_b is not null and p_a <> p_b
     and (private.flock_removed(p_a) or private.flock_removed(p_b) or private.flock_blocks_between(p_a, p_b));
$$;

-- A journey someone else shared stays in the Flock when its bird's owner is removed.
select private.flock_standing_patch('private.journey_viewable(uuid, uuid)', array[
  'private.flock_blocked(p_user_id, (select bo.owner_id',
  'private.flock_blocks_between(p_user_id, (select bo.owner_id']);

-- Held journeys: comments and reactions hidden, the household included. A
-- removed co-carer reads no Flock comments through someone else's journey.
select private.flock_standing_patch('private.flock_household_reads(uuid, text, uuid)', array[
  'if p_user_id is null or p_id is null then',
  'if p_user_id is null or p_id is null or private.flock_removed(p_user_id) then',
  'return v_journey is not null
     and private.has_bird_access',
  'return v_journey is not null
     and not private.flock_journey_held(v_journey)
     and private.has_bird_access']);
select private.flock_standing_patch('private.flock_subject_visible(uuid, text, uuid)', array[
  'return v_journey is not null and private.journey_viewable(p_user_id, v_journey)
       and (not',
  'return v_journey is not null and not private.flock_journey_held(v_journey) and private.journey_viewable(p_user_id, v_journey)
       and (not',
  'return v_journey is not null and private.journey_viewable(p_user_id, v_journey);',
  'return v_journey is not null and not private.flock_journey_held(v_journey) and private.journey_viewable(p_user_id, v_journey);']);
select private.flock_standing_patch('private.journey_react(text, uuid, text, boolean)', array[
  'if v_journey is null or not private.journey_viewable',
  'if v_journey is null or private.flock_journey_held(v_journey) or not private.journey_viewable']);
select private.flock_standing_patch('private.journey_view_updates(uuid)', array[
  'and not private.flock_blocked(auth.uid(), r.user_id) and r.kind',
  'and not private.flock_blocked(auth.uid(), r.user_id) and not private.flock_journey_held(u.journey_id) and r.kind']);
select private.flock_standing_patch('private.journey_moment_cards(integer)', array[
  'and not private.flock_blocked(v_me, r.user_id) and r.kind',
  'and not private.flock_blocked(v_me, r.user_id) and not private.flock_journey_held(u.journey_id) and r.kind']);
select private.flock_standing_patch('private.journey_milestone_cards(integer)', array[
  'and not private.flock_blocked(auth.uid(), r.user_id) and r.kind',
  'and not private.flock_blocked(auth.uid(), r.user_id) and not private.flock_journey_held(m.journey_id) and r.kind']);
select private.flock_standing_patch('private.journey_card_rows(uuid)', array[
  'and not private.flock_blocked(p_user_id, f.user_id)',
  'and not private.flock_journey_held(j.id) and not private.flock_blocked(p_user_id, f.user_id)']);

-- A removed co-carer's updates don't make, or count in, a member skill.
select private.flock_standing_patch('private.journey_is_member_skill(uuid)', array[
  'and not private.flock_is_hidden(''journey_update'', u.id)',
  'and not private.flock_is_hidden(''journey_update'', u.id) and not private.flock_removed(u.author_id)']);
select private.flock_standing_patch('private.journey_member_skills(text, integer)', array[
  'and not private.flock_is_hidden(''journey_update'', u.id)',
  'and not private.flock_is_hidden(''journey_update'', u.id) and not private.flock_removed(u.author_id)']);

-- A reply under a removed person's comment isn't shown, so it isn't counted.
select private.flock_standing_patch('private.flock_comment_counts(text, uuid[])', array[
  'and not private.flock_blocked(auth.uid(), c.author_id))',
  'and not private.flock_blocked(auth.uid(), c.author_id)
                    and not exists (select 1 from public.flock_comments pc where pc.id = c.parent_id and private.flock_removed(pc.author_id)))']);
select private.flock_standing_patch('private.flock_post_rows(uuid)', array[
  'and not private.flock_blocked(p_user_id, c.author_id))',
  'and not private.flock_blocked(p_user_id, c.author_id)
            and not exists (select 1 from public.flock_comments pc where pc.id = c.parent_id and private.flock_removed(pc.author_id)))']);

-- Events: counts, and the host's name.
select private.flock_standing_patch('private.flock_event(uuid)', array[
  'r.answer = ''going''),
           (select',
  'r.answer = ''going'' and not private.flock_removed(r.user_id)),
           (select',
  'r.answer = ''maybe''),',
  'r.answer = ''maybe'' and not private.flock_removed(r.user_id)),',
  'hp.user_id = e.host_id',
  'hp.user_id = e.host_id and not private.flock_removed(e.host_id)',
  'e.host_id, hp.display_name',
  'case when not private.flock_removed(e.host_id) then e.host_id end, hp.display_name']);
select private.flock_standing_patch('private.flock_chapter_events(text)', array[
  'r.answer = ''going''),',
  'r.answer = ''going'' and not private.flock_removed(r.user_id)),',
  'r.answer = ''maybe''),',
  'r.answer = ''maybe'' and not private.flock_removed(r.user_id)),']);

select private.flock_standing_patch('private.flock_todays_idea()', array[
  't.idea_id = v_id;',
  't.idea_id = v_id and not private.flock_removed(t.user_id);',
  't.outcome = ''loved'') / v_tried',
  't.outcome = ''loved'' and not private.flock_removed(t.user_id)) / v_tried',
  't.outcome = ''loved'' and coalesce(',
  't.outcome = ''loved'' and not private.flock_removed(t.user_id) and coalesce(']);
select private.flock_standing_patch('private.flock_challenge_rows(uuid)', array[
  'where m.challenge_id = c.id),',
  'where m.challenge_id = c.id and not private.flock_removed(m.user_id)),']);

-- Chapter lead and reviewer work stops while paused or removed. Their badge
-- doesn't change: other members aren't told.
select private.flock_standing_patch('private.can_review(uuid)', array[
  'or exists (select 1 from public.flock_reviewers r where r.user_id = p_user_id)',
  'or (not private.flock_on_hold(p_user_id) and not private.flock_barred(p_user_id)
        and exists (select 1 from public.flock_reviewers r where r.user_id = p_user_id))']);
select private.flock_standing_patch('private.can_manage_chapter(uuid, text)', array[
  'or (p_region is not null and',
  'or (p_region is not null and not private.flock_on_hold(p_user_id) and not private.flock_barred(p_user_id) and']);

-- The hourly pods job never places a paused person, or anyone for them.
select private.flock_standing_patch('private.flock_pod_place(uuid)', array[
  'v_chapter := case when w.region_slug',
  'if private.flock_on_hold(w.user_id) or private.flock_barred(w.user_id) then
    return null;
  end if;
  v_chapter := case when w.region_slug',
  'continue when c.user_id = any (v_users);',
  'continue when c.user_id = any (v_users);
      continue when private.flock_on_hold(c.user_id) or private.flock_barred(c.user_id);']);

-- The doors.
select private.flock_standing_patch('private.flock_agree(text, text, boolean, text, text)', array[
  'if p_adult is distinct from true then',
  'perform private.flock_assert_door(v_user);
  if p_adult is distinct from true then']);
select private.flock_standing_patch('private.join_flock()', array[
  'if not private.flock_agreed(v_user) then',
  'perform private.flock_assert_door(v_user);
  if not private.flock_agreed(v_user) then']);
select private.flock_standing_patch('private.claim_founding_spot(text, text)', array[
  'if not exists (select 1 from public.regions where slug = p_region_slug) then',
  'perform private.flock_assert_door(v_user_id);

  if not exists (select 1 from public.regions where slug = p_region_slug) then']);
select private.flock_standing_patch('private.founding_set_show(boolean)', array[
  'update public.founding_claims',
  'perform private.flock_assert_door(v_me);
  update public.founding_claims']);
select private.flock_standing_patch('private.redeem_gift(text)', array[
  '  if (select count(*) from private.gift_redeem_attempts a',
  '  -- Before the code is looked at, so it''s never used up.
  if private.flock_check_door(v_user) is not null then
    perform private.flock_log_attempt(v_user, ''gift'');
    return query select false, null::text, private.flock_check_door(v_user);
    return;
  end if;

  if (select count(*) from private.gift_redeem_attempts a']);
select private.flock_standing_patch('private.rescue_find_code(uuid, text, boolean)', array[
  'if private.rescue_has_founding(p_user) then',
  'if private.flock_check_door(p_user) is not null then
    perform private.flock_log_attempt(p_user, ''rescue'');
    reason := private.flock_check_door(p_user); return;
  end if;
  if private.rescue_has_founding(p_user) then']);
select private.flock_standing_patch('private.admin_rescue_review(uuid, text)', array[
  'if private.rescue_has_founding(r.user_id) then',
  'if private.flock_check_door(r.user_id) is not null then
    raise exception ''flock_removed'' using errcode = ''P0001'';
  end if;
  if private.rescue_has_founding(r.user_id) then']);

-- Agreeing to the guidelines is part of joining.
create or replace function private.flock_agreement_door()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is not null then perform private.flock_assert_door(new.user_id); end if;
  return new;
end;
$$;
drop trigger if exists flock_guideline_agreements_door on public.flock_guideline_agreements;
create trigger flock_guideline_agreements_door before insert on public.flock_guideline_agreements
  for each row execute function private.flock_agreement_door();

-- The founding price: unusable while removed, held for 180 days. Canceling
-- because of the removal doesn't forfeit it; a cancellation at any other time
-- still does, once, when it happens.
select private.flock_standing_patch('private.billing_founding_price_open(uuid)', array[
  'select exists (',
  'select not private.flock_barred(p_user_id) and exists (']);
select private.flock_standing_patch('public.billing_record_stripe_subscription(uuid, text, text, text, text, text, timestamptz, boolean, boolean, boolean, timestamptz)', array[
  'v_exists boolean;',
  'v_exists boolean;
  v_was    text;',
  'v_exists := v_owner is not null;',
  'v_exists := v_owner is not null;
  select e.status into v_was from public.entitlements e where e.source = ''stripe'' and e.external_ref = p_subscription_id;',
  'if not private.billing_founding_price_open(p_user_id) then',
  'if not private.billing_founding_price_open(p_user_id) and not private.flock_barred(p_user_id) then',
  'if p_plan = ''founding'' and p_status = ''canceled'' then',
  'if p_plan = ''founding'' and p_status = ''canceled'' and v_was is distinct from ''canceled''
     and not private.flock_removed(p_user_id) then']);

-- 5) Good standing: nothing new from a paused or removed person ----------------------------------

-- One rule on every table a member writes to, judged on who is signed in, so it
-- holds for every function and app version. With nobody signed in (jobs, the
-- server, the SQL editor) it does nothing.
create or replace function private.require_good_standing()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  v_me uuid := auth.uid();
  v_state text;
  n jsonb := to_jsonb(new);
  o jsonb := case when tg_op = 'UPDATE' then to_jsonb(old) end;
begin
  if v_me is null then return new; end if;

  -- Sharing a journey: nobody can share one a removed person started, and
  -- sharing again brings its comments and reactions back.
  if tg_table_name = 'journeys' then
    if n ->> 'visibility' is distinct from 'community' or (o is not null and o ->> 'visibility' = 'community') then return new; end if;
    if private.flock_removed((n ->> 'created_by')::uuid) and (n ->> 'created_by')::uuid <> v_me then
      raise exception 'flock_journey_not_shareable' using errcode = '42501';
    end if;
  end if;

  v_state := case when private.flock_barred(v_me) then case when private.flock_removed(v_me) then 'flock_removed' else 'flock_email_blocked' end
                  when private.flock_on_hold(v_me) then 'flock_paused' end;
  if v_state is null then return new; end if;

  -- Undoing, and care, are always allowed.
  case tg_table_name
    when 'journey_updates' then
      if not exists (select 1 from public.journeys j where j.id = (n ->> 'journey_id')::uuid and j.visibility = 'community') then return new; end if;
      -- A removed co-carer still helps with the bird: it saves for the
      -- household and never shows in the Flock.
      if v_state <> 'flock_paused' then return new; end if;
    -- An upsert is judged on the change it makes: its insert step passes when the
    -- row is already there, and the update step comes back through here.
    when 'flock_profiles' then
      if o is null and (exists (select 1 from public.flock_profiles p where p.user_id = (n ->> 'user_id')::uuid)
                        or (n -> 'bio' = 'null'::jsonb and n -> 'photo_path' = 'null'::jsonb)) then return new; end if;
      if o is not null and n ->> 'display_name' = o ->> 'display_name'
         and (n -> 'bio' = 'null'::jsonb or n -> 'bio' = o -> 'bio')
         and (n -> 'photo_path' = 'null'::jsonb or n -> 'photo_path' = o -> 'photo_path') then return new; end if;
    when 'flock_shown_birds' then
      if o is null and exists (select 1 from public.flock_shown_birds b where b.bird_id = (n ->> 'bird_id')::uuid) then return new; end if;
      if not (n ->> 'shown')::boolean or (o is not null and (o ->> 'shown')::boolean) then return new; end if;
    when 'flock_pod_members' then
      if o is not null and (n -> 'left_at' <> 'null'::jsonb or n -> 'left_at' = o -> 'left_at' and n -> 'journey_id' = o -> 'journey_id') then return new; end if;
    when 'flock_challenge_members' then
      if o is not null and not (n ->> 'feature_ok')::boolean then return new; end if;
    else null;
  end case;
  raise exception '%', v_state using errcode = '42501';
end;
$$;

do $$
declare t text;
begin
  foreach t in array array['flock_posts', 'flock_comments', 'flock_reactions', 'flock_event_rsvps', 'flock_events', 'flock_vote_ballots',
    'flock_idea_tries', 'flock_places', 'flock_challenge_members', 'flock_pod_waitlist', 'flock_pod_members', 'journey_updates', 'journeys',
    'journey_finisher_tips', 'flock_profiles', 'flock_shown_birds'] loop
    execute format('drop trigger if exists %I on public.%I', 'a_' || t || '_good_standing', t);
    execute format('create trigger %I before insert or update on public.%I for each row execute function private.require_good_standing()', 'a_' || t || '_good_standing', t);
  end loop;
end $$;

-- Sharing a held journey again: its comments and reactions come back.
create or replace function private.flock_journey_shared_again()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  delete from public.flock_journey_holds h where h.journey_id = new.id;
  return null;
end;
$$;
drop trigger if exists journeys_shared_again on public.journeys;
create trigger journeys_shared_again after update of visibility on public.journeys
  for each row when (new.visibility = 'community' and old.visibility is distinct from 'community')
  execute function private.flock_journey_shared_again();

-- Photos: nothing new uploaded, or replaced, while paused or removed.
drop policy if exists "flock-posts own insert" on storage.objects;
create policy "flock-posts own insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'flock-posts' and (storage.foldername(name))[1] = auth.uid()::text
              and private.can_use_flock(auth.uid()) and not private.flock_on_hold(auth.uid()));
drop policy if exists "flock-avatars own insert" on storage.objects;
create policy "flock-avatars own insert" on storage.objects for insert to authenticated
  with check (bucket_id = 'flock-avatars' and (storage.foldername(name))[1] = auth.uid()::text
              and private.can_use_flock(auth.uid()) and not private.flock_on_hold(auth.uid()));
drop policy if exists "flock-avatars own update" on storage.objects;
create policy "flock-avatars own update" on storage.objects for update to authenticated
  using (bucket_id = 'flock-avatars' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'flock-avatars' and (storage.foldername(name))[1] = auth.uid()::text
              and private.can_use_flock(auth.uid()) and not private.flock_on_hold(auth.uid()));

-- 6) What the member sees ---------------------------------------------------------------------

create or replace function private.flock_membership_line(p_user_id uuid)
returns jsonb language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'web', (select case when not m.had_membership and jsonb_array_length(m.refunds) = 0 then null else jsonb_build_object(
              'status', m.status, 'was_trial', m.was_trial, 'refunds', m.refunds) end
            from public.flock_membership_ends m where m.user_id = p_user_id),
    'store', (select e.source from public.entitlements e
              where e.user_id = p_user_id and e.source in ('apple', 'google')
                and e.status in ('active', 'trialing', 'past_due') and coalesce(e.will_renew, true)
                and (e.current_period_end is null or e.current_period_end > now())
              order by e.current_period_end desc nulls first limit 1));
$$;

-- Everything the paused banner, the removed screen and the blocked-address
-- screen need, about yourself only. state: ok | paused | removed | email_blocked.
create or replace function private.flock_my_standing()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := auth.uid();
  v_door text;
  s public.flock_standing;
begin
  if v_me is null then raise exception 'sign in first' using errcode = '42501'; end if;
  v_door := private.flock_check_door(v_me);
  select * into s from public.flock_standing x where x.user_id = v_me;
  if v_door = 'email_blocked' then
    return jsonb_build_object('state', 'email_blocked', 'store', private.flock_membership_line(v_me) -> 'store');
  elsif s.user_id is null or (s.state = 'paused' and s.ends_at <= now()) then
    return jsonb_build_object('state', 'ok');
  elsif s.state = 'paused' then
    return jsonb_build_object('state', 'paused', 'reason', s.reason, 'ends_at', s.ends_at);
  end if;
  return jsonb_build_object('state', 'removed', 'reason', s.reason, 'since', s.since, 'content_due_at', s.content_due_at,
    'content_deleted', s.content_deleted_at is not null) || private.flock_person_facts(v_me) || private.flock_membership_line(v_me);
end;
$$;

create or replace function private.flock_person_facts(p_user_id uuid)
returns jsonb language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'birds', (select count(*) from public.bird_members m join public.birds b on b.id = m.bird_id where m.user_id = p_user_id and b.passed_at is null),
    'has_journeys', exists (select 1 from public.bird_members m join public.journeys j on j.bird_id = m.bird_id where m.user_id = p_user_id));
$$;

-- Journeys the caller may share again: their own, held since they were removed.
create or replace function private.flock_journeys_to_share_again()
returns table (journey_id uuid, bird_name text, skill text)
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform private.assert_can_use_flock();
  return query
    select j.id, b.name::text, coalesce(t.name, j.custom_name)::text
    from public.flock_journey_holds h
    join public.journeys j on j.id = h.journey_id
    join public.birds b on b.id = j.bird_id
    left join public.journey_templates t on t.id = j.template_id
    where h.user_id = auth.uid() and private.has_bird_access(j.bird_id, auth.uid()) is not null
    order by h.created_at, j.id;
end;
$$;

-- Whether a journey's comments and reactions are hidden (for its own page).
create or replace function private.flock_journey_is_held(p_journey_id uuid)
returns boolean language plpgsql stable security definer set search_path = ''
as $$
begin
  perform private.assert_can_use_journeys();
  return private.journey_viewable(auth.uid(), p_journey_id) and (private.flock_journey_held(p_journey_id)
    or exists (select 1 from public.journeys j where j.id = p_journey_id and private.flock_removed(j.created_by)));
end;
$$;

-- The app reports that it showed a "can't join" screen, for the private history.
create or replace function private.flock_note_attempt(p_door text)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is null then return; end if;
  perform private.flock_log_attempt(auth.uid(), p_door);
end;
$$;

-- 7) Admins: pause, end early, remove, let back in -------------------------------------------------

create or replace function private.flock_standing_target(p_user_id uuid, p_reason text)
returns void language plpgsql stable security definer set search_path = ''
as $$
begin
  perform private.assert_flock_admin();
  if p_user_id is null or not exists (select 1 from auth.users u where u.id = p_user_id) then
    raise exception 'not found' using errcode = 'P0002';
  end if;
  if p_user_id = auth.uid() then raise exception 'standing_self' using errcode = '42501'; end if;
  if private.is_admin(p_user_id) then raise exception 'standing_admin' using errcode = '42501'; end if;
  if length(btrim(coalesce(p_reason, ''))) = 0 then raise exception 'reason_required' using errcode = '22023'; end if;
  if length(p_reason) > 2000 then raise exception 'reason_too_long' using errcode = '22023'; end if;
end;
$$;

create or replace function private.admin_flock_pause(p_user_id uuid, p_reason text, p_note text)
returns timestamptz language plpgsql security definer set search_path = ''
as $$
declare
  v_ends timestamptz := now() + interval '30 days';
  v_reason text := btrim(coalesce(p_reason, ''));
  v_note text := nullif(left(btrim(coalesce(p_note, '')), 2000), '');
begin
  perform private.flock_standing_target(p_user_id, p_reason);
  perform pg_advisory_xact_lock(hashtextextended('flock_standing:' || p_user_id::text, 0));
  if private.flock_removed(p_user_id) then raise exception 'already_removed' using errcode = 'P0001'; end if;
  if private.flock_on_hold(p_user_id) then raise exception 'already_paused' using errcode = 'P0001'; end if;
  insert into public.flock_standing (user_id, state, since, ends_at, reason, note, acted_by)
  values (p_user_id, 'paused', now(), v_ends, v_reason, v_note, auth.uid())
  on conflict (user_id) do update set state = 'paused', since = now(), ends_at = excluded.ends_at, reason = excluded.reason, note = excluded.note,
    acted_by = excluded.acted_by, removal_id = null, content_due_at = null, content_deleted_at = null, message_emailed_at = null;
  perform private.flock_history_add(p_user_id, 'paused', auth.uid(), v_reason, v_note, jsonb_build_object('ends_at', v_ends));
  return v_ends;
end;
$$;

create or replace function private.admin_flock_end_pause(p_user_id uuid, p_note text)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  perform private.assert_flock_admin();
  perform pg_advisory_xact_lock(hashtextextended('flock_standing:' || p_user_id::text, 0));
  if not private.flock_on_hold(p_user_id) then raise exception 'not_paused' using errcode = 'P0001'; end if;
  perform private.flock_history_add(p_user_id, 'pause_ended', auth.uid(), null, nullif(left(btrim(coalesce(p_note, '')), 2000), ''), null);
  delete from public.flock_standing s where s.user_id = p_user_id;
end;
$$;

create or replace function private.admin_flock_remove(p_user_id uuid, p_reason text, p_note text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v_me uuid := auth.uid();
  v_reason text := btrim(coalesce(p_reason, ''));
  v_note text := nullif(left(btrim(coalesce(p_note, '')), 2000), '');
  v_removal uuid := gen_random_uuid();
  v_due timestamptz := now() + private.flock_removed_hold();
  v_web boolean;
  v_trial boolean;
  r record;
  f record;
begin
  perform private.flock_standing_target(p_user_id, p_reason);
  perform pg_advisory_xact_lock(hashtextextended('flock_standing:' || p_user_id::text, 0));
  if private.flock_removed(p_user_id) then raise exception 'already_removed' using errcode = 'P0001'; end if;

  -- Their address, one way. Kept when the account goes.
  insert into private.flock_removed_emails (code, removal_id, user_id)
  select private.flock_email_code(u.email), v_removal, u.id from auth.users u
  where u.id = p_user_id and coalesce(btrim(u.email), '') <> '';

  -- Their upcoming events, with the usual notice to people going (no reason).
  for r in select e.id from public.flock_events e
           where e.host_id = p_user_id and e.status = 'live' and coalesce(e.ends_at, e.starts_at + interval '3 hours') > now() loop
    update public.flock_events e set status = 'cancelled', cancelled_at = now() where e.id = r.id;
    for f in select v.user_id from public.flock_event_rsvps v where v.event_id = r.id and v.user_id <> p_user_id loop
      perform private.flock_notify(f.user_id, 'event', v_me, 'event', r.id, 'cancelled', null);
    end loop;
  end loop;
  -- Suggestions still waiting.
  update public.flock_events e set status = 'declined', reviewed_by = v_me, reviewed_at = now()
  where e.created_by = p_user_id and e.status in ('pending', 'changes_requested');
  delete from public.flock_places p where p.created_by = p_user_id and p.status = 'pending';
  update public.rescue_redemptions x set status = 'declined', reviewed_by = v_me, reviewed_at = now()
  where x.user_id = p_user_id and x.status = 'pending';
  -- Their places at others' upcoming events are free again.
  delete from public.flock_event_rsvps v using public.flock_events e
  where v.user_id = p_user_id and e.id = v.event_id and e.starts_at > now();

  -- Challenges: unpinned and unfeatured.
  update public.flock_challenges c set pinned_post_id = null
  where exists (select 1 from public.flock_posts p where p.id = c.pinned_post_id and p.author_id = p_user_id);
  update public.flock_challenges c set featured_post_ids = coalesce((
      select array_agg(x.id order by x.ord) from unnest(c.featured_post_ids) with ordinality x(id, ord)
      where not exists (select 1 from public.flock_posts p where p.id = x.id and p.author_id = p_user_id)), '{}')
  where exists (select 1 from public.flock_posts p where p.id = any (c.featured_post_ids) and p.author_id = p_user_id);

  -- Roles end and don't come back by themselves.
  delete from public.flock_chapter_leads l where l.user_id = p_user_id;
  delete from public.entitlements e where e.user_id = p_user_id and e.source = 'chapter_lead';
  delete from public.flock_reviewers v where v.user_id = p_user_id;

  -- Journeys they shared: "Just me" from now on, with the Flock's side held.
  insert into public.flock_journey_holds (journey_id, user_id)
  select j.id, p_user_id from public.journeys j where j.created_by = p_user_id and j.visibility = 'community'
  on conflict (journey_id) do nothing;
  update public.journeys j set visibility = 'private' where j.created_by = p_user_id and j.visibility = 'community';

  insert into public.flock_standing (user_id, state, since, reason, note, acted_by, removal_id, content_due_at)
  values (p_user_id, 'removed', now(), v_reason, v_note, v_me, v_removal, v_due)
  on conflict (user_id) do update set state = 'removed', since = now(), ends_at = null, reason = excluded.reason, note = excluded.note,
    acted_by = excluded.acted_by, removal_id = excluded.removal_id, content_due_at = excluded.content_due_at,
    content_deleted_at = null, message_emailed_at = null;

  -- Pods: out of every open one; its usual rules decide the rest.
  delete from public.flock_pod_waitlist w where w.user_id = p_user_id;
  for r in update public.flock_pod_members m set left_at = now()
           where m.user_id = p_user_id and m.left_at is null returning m.pod_id loop
    perform private.flock_pod_check_done(r.pod_id);
  end loop;

  -- A Stripe customer means there may be something to cancel. Saved with the
  -- removal, so it's retried until Stripe confirms, whatever happens next.
  if exists (select 1 from public.billing_customers c where c.user_id = p_user_id) then
    select coalesce(bool_or(e.status <> 'canceled'), false),
           coalesce(bool_and(e.status in ('trialing', 'paused')) filter (where e.status <> 'canceled'), false)
      into v_web, v_trial
    from public.entitlements e where e.user_id = p_user_id and e.source = 'stripe';
    insert into public.flock_membership_ends (user_id, removed_at, had_membership, was_trial)
    values (p_user_id, now(), v_web, v_trial)
    on conflict (user_id) do update set removed_at = excluded.removed_at, had_membership = excluded.had_membership, was_trial = excluded.was_trial,
      status = 'pending', refunds = '[]'::jsonb, attempts = 0, last_error = null, last_tried_at = null, confirmed_at = null;
  end if;

  perform private.flock_history_add(p_user_id, 'removed', v_me, v_reason, v_note, jsonb_build_object('content_due_at', v_due));
  return jsonb_build_object('removal_id', v_removal, 'content_due_at', v_due);
end;
$$;

create or replace function private.flock_forget_removal(p_removal_id uuid)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  delete from private.flock_blocked_accounts b
  where b.code in (select e.code from private.flock_removed_emails e where e.removal_id = p_removal_id)
    and not exists (select 1 from private.flock_removed_emails o where o.code = b.code and o.removal_id <> p_removal_id);
  delete from private.flock_removed_emails e where e.removal_id = p_removal_id;
end;
$$;

-- Lets back in every removal of a deleted account that used one of these codes.
-- One removal can hold two (the address changed), so what it adds is followed too.
create or replace function private.flock_forget_deleted(p_codes text[])
returns void language plpgsql security definer set search_path = ''
as $$
declare
  v_codes text[] := p_codes;
  v_removal uuid;
begin
  loop
    select e.removal_id into v_removal from private.flock_removed_emails e where e.user_id is null and e.code = any(v_codes) limit 1;
    exit when v_removal is null;
    v_codes := v_codes || array(select e.code from private.flock_removed_emails e where e.removal_id = v_removal);
    insert into public.flock_standing_history (removal_id, action, acted_by) values (v_removal, 'let_back_in', auth.uid());
    perform private.flock_forget_removal(v_removal);
  end loop;
end;
$$;

create or replace function private.admin_flock_let_back_in(p_user_id uuid, p_note text)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  s public.flock_standing;
  v_codes text[];
begin
  perform private.assert_flock_admin();
  perform pg_advisory_xact_lock(hashtextextended('flock_standing:' || p_user_id::text, 0));
  select * into s from public.flock_standing x where x.user_id = p_user_id and x.state = 'removed';
  if s.user_id is null then raise exception 'not_removed' using errcode = 'P0001'; end if;
  perform private.flock_history_add(p_user_id, 'let_back_in', auth.uid(), null, nullif(left(btrim(coalesce(p_note, '')), 2000), ''), null);
  delete from public.flock_standing x where x.user_id = p_user_id;
  delete from public.flock_membership_ends m where m.user_id = p_user_id and m.status = 'confirmed';
  -- One Stripe never confirmed is still canceled: the retry finishes it.
  -- An earlier account of theirs, removed and then deleted, would still block the address.
  v_codes := array(select e.code from private.flock_removed_emails e where e.removal_id = s.removal_id)
             || array(select private.flock_email_code(u.email) from auth.users u where u.id = p_user_id);
  perform private.flock_forget_removal(s.removal_id);
  perform private.flock_forget_deleted(v_codes);
end;
$$;

-- Someone who deleted their account has no profile: look them up by address.
create or replace function private.admin_flock_find_email(p_email text)
returns table (removal_id uuid, user_id uuid, removed_at timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform private.assert_flock_admin();
  return query select e.removal_id, e.user_id, e.created_at from private.flock_removed_emails e
    where e.code = private.flock_email_code(p_email) order by e.created_at desc;
end;
$$;

create or replace function private.admin_flock_let_back_in_email(p_email text, p_note text)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  v_code text := private.flock_email_code(p_email);
begin
  perform private.assert_flock_admin();
  if not exists (select 1 from private.flock_removed_emails e where e.code = v_code) then raise exception 'not_removed' using errcode = 'P0001'; end if;
  if exists (select 1 from private.flock_removed_emails e where e.code = v_code and e.user_id is not null) then
    raise exception 'account_exists' using errcode = 'P0001';
  end if;
  perform private.flock_forget_deleted(array[v_code]);
end;
$$;

-- What the pause and remove forms show.
create or replace function private.admin_flock_person(p_user_id uuid)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
begin
  perform private.assert_flock_admin();
  if not exists (select 1 from auth.users u where u.id = p_user_id) then raise exception 'not found' using errcode = 'P0002'; end if;
  return jsonb_build_object(
    'user_id', p_user_id,
    'name', private.flock_person_name(p_user_id),
    'can_act', p_user_id <> auth.uid() and not private.is_admin(p_user_id),
    'standing', (select case when s.state = 'paused' and s.ends_at <= now() then null
                   else jsonb_build_object('state', s.state, 'since', s.since, 'ends_at', s.ends_at) end
                 from public.flock_standing s where s.user_id = p_user_id),
    'shared_journeys', (select count(*) from public.journeys j where j.created_by = p_user_id and j.visibility = 'community'),
    'events', coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'title', e.title, 'starts_at', e.starts_at,
                 'going', (select count(*) from public.flock_event_rsvps v where v.event_id = e.id and v.answer = 'going' and v.user_id <> p_user_id)) order by e.starts_at)
               from public.flock_events e where e.host_id = p_user_id and e.status = 'live'
                 and coalesce(e.ends_at, e.starts_at + interval '3 hours') > now()), '[]'::jsonb),
    'web', exists (select 1 from public.entitlements e where e.user_id = p_user_id and e.source = 'stripe' and e.status <> 'canceled'),
    'store', private.flock_store_membership(p_user_id),
    'gift_until', private.flock_gift_until(p_user_id),
    'is_founder', exists (select 1 from public.founding_claims c where c.user_id = p_user_id and c.forfeited_at is null));
end;
$$;

create or replace function private.flock_person_name(p_user_id uuid)
returns text language sql stable security definer set search_path = ''
as $$
  select coalesce(nullif(btrim((select fp.display_name from public.flock_profiles fp where fp.user_id = p_user_id)), ''),
                  nullif(btrim((select coalesce(p.display_name, p.first_name, p.full_name) from public.profiles p where p.id = p_user_id)), ''));
$$;

create or replace function private.flock_store_membership(p_user_id uuid)
returns jsonb language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object('source', e.source, 'plan', e.plan, 'renews_at', e.current_period_end, 'will_renew', coalesce(e.will_renew, true), 'ref', e.external_ref)
  from public.entitlements e
  where e.user_id = p_user_id and e.source in ('apple', 'google') and e.status in ('active', 'trialing', 'past_due')
    and (e.current_period_end is null or e.current_period_end > now())
  order by e.current_period_end desc nulls first limit 1;
$$;

create or replace function private.flock_gift_until(p_user_id uuid)
returns timestamptz language sql stable security definer set search_path = ''
as $$
  select max(e.current_period_end) from public.entitlements e
  where e.user_id = p_user_id and e.source = 'gift' and e.status = 'active' and e.current_period_end > now();
$$;

create or replace function private.admin_flock_standing_list()
returns table (user_id uuid, name text, state text, since timestamptz, ends_at timestamptz, reason text, note text, acted_by_name text,
               content_due_at timestamptz, content_deleted_at timestamptz, membership jsonb, store jsonb, message_emailed boolean)
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform private.assert_flock_admin();
  return query
    select s.user_id, private.flock_person_name(s.user_id), s.state, s.since, s.ends_at, s.reason, s.note, private.flock_person_name(s.acted_by),
           s.content_due_at, s.content_deleted_at,
           (select jsonb_build_object('status', m.status, 'refunds', m.refunds, 'was_trial', m.was_trial, 'had_membership', m.had_membership,
                                      'last_tried_at', m.last_tried_at, 'customer_id', c.stripe_customer_id)
            from public.flock_membership_ends m left join public.billing_customers c on c.user_id = m.user_id where m.user_id = s.user_id),
           private.flock_store_membership(s.user_id), s.message_emailed_at is not null
    from public.flock_standing s
    where s.state = 'removed' or s.ends_at > now()
    order by s.since desc;
end;
$$;

create or replace function private.admin_flock_standing_history(p_before timestamptz, p_limit integer)
returns table (id uuid, user_id uuid, name text, action text, acted_by_name text, reason text, note text, detail jsonb, created_at timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
begin
  perform private.assert_flock_admin();
  return query
    select h.id, h.user_id, private.flock_person_name(h.user_id), h.action, private.flock_person_name(h.acted_by), h.reason, h.note, h.detail, h.created_at
    from public.flock_standing_history h
    where p_before is null or h.created_at < p_before
    order by h.created_at desc, h.id
    limit least(greatest(coalesce(p_limit, 50), 1), 200);
end;
$$;

-- 8) The server's own calls (service role only) ------------------------------------------------------

-- Before Stripe is touched, and by the webhooks after a payment.
create or replace function public.flock_door(p_user_id uuid, p_attempt text default null)
returns text language plpgsql security definer set search_path = ''
as $$
begin
  if p_attempt is not null then perform private.flock_log_attempt(p_user_id, p_attempt); end if;
  return private.flock_check_door(p_user_id);
end;
$$;

-- What the emails need.
create or replace function public.flock_removal_facts(p_user_id uuid)
returns jsonb language sql volatile security definer set search_path = ''
as $$
  select jsonb_build_object('name', private.flock_person_name(p_user_id), 'state', s.state, 'since', s.since, 'ends_at', s.ends_at, 'reason', s.reason,
           'content_due_at', s.content_due_at, 'acted_by', private.flock_person_name(s.acted_by), 'message_emailed_at', s.message_emailed_at,
           'barred', private.flock_check_door(p_user_id),
           'ends_removed_at', (select m.removed_at from public.flock_membership_ends m where m.user_id = p_user_id),
           'store_membership', private.flock_store_membership(p_user_id), 'gift_until', private.flock_gift_until(p_user_id),
           'locale', (select p.locale from public.profiles p where p.id = p_user_id),
           'first_name', (select p.first_name from public.profiles p where p.id = p_user_id))
         || private.flock_person_facts(p_user_id) || private.flock_membership_line(p_user_id)
  from (select 1) one left join public.flock_standing s on s.user_id = p_user_id;
$$;

-- Saves the outcome of canceling in Stripe. Refunds already written down are
-- never changed (Brittany may have sent them); only new invoices are added.
create or replace function public.flock_membership_end_result(p_user_id uuid, p_ok boolean, p_error text, p_refunds jsonb, p_canceled integer)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  m public.flock_membership_ends;
  v_new jsonb;
begin
  select * into m from public.flock_membership_ends x where x.user_id = p_user_id for update;
  if m.user_id is null then
    insert into public.flock_membership_ends (user_id, removed_at, had_membership)
    values (p_user_id, coalesce((select s.since from public.flock_standing s where s.user_id = p_user_id), now()), false)
    returning * into m;
  end if;
  select coalesce(jsonb_agg(r), '[]'::jsonb) into v_new from jsonb_array_elements(coalesce(p_refunds, '[]'::jsonb)) r
  where not exists (select 1 from jsonb_array_elements(m.refunds) o where o ->> 'invoice_id' = r ->> 'invoice_id');
  update public.flock_membership_ends x set
    status = case when p_ok then 'confirmed' else 'pending' end,
    refunds = m.refunds || v_new,
    had_membership = m.had_membership or coalesce(p_canceled, 0) > 0 or jsonb_array_length(v_new) > 0,
    was_trial = m.was_trial and jsonb_array_length(m.refunds || v_new) = 0,
    attempts = m.attempts + 1, last_tried_at = now(),
    last_error = case when p_ok then null else left(p_error, 300) end,
    confirmed_at = case when p_ok then coalesce(m.confirmed_at, now()) end
  where x.user_id = p_user_id;
  if p_ok and (m.status = 'pending' or jsonb_array_length(v_new) > 0) and (m.had_membership or coalesce(p_canceled, 0) > 0 or jsonb_array_length(v_new) > 0) then
    perform private.flock_history_add(p_user_id, case when m.confirmed_at is null then 'membership_canceled' else 'late_charge' end, null, null, null, jsonb_build_object('refunds', v_new));
  elsif not p_ok and m.attempts = 0 then
    perform private.flock_history_add(p_user_id, 'membership_unconfirmed', null, null, null, null);
  end if;
  return v_new;
end;
$$;

create or replace function public.flock_membership_ends_pending()
returns table (user_id uuid, removed_at timestamptz) language sql stable security definer set search_path = ''
as $$ select m.user_id, m.removed_at from public.flock_membership_ends m where m.status = 'pending' order by m.last_tried_at nulls first limit 50; $$;

-- Everyone an alert could be due for: removed members, and accounts stopped by
-- their address that paid anyway.
create or replace function public.flock_barred_accounts()
returns table (user_id uuid) language sql stable security definer set search_path = ''
as $$
  select s.user_id from public.flock_standing s where s.state = 'removed'
  union
  select b.user_id from private.flock_blocked_accounts b
  where exists (select 1 from public.entitlements e where e.user_id = b.user_id and e.source in ('stripe', 'apple', 'google'))
  union
  select m.user_id from public.flock_membership_ends m where m.status = 'pending';
$$;

-- One sender at a time per alert: true for a new key, or one whose email didn't
-- go in ten minutes.
create or replace function public.flock_removal_alert_claim(p_user_id uuid, p_key text)
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.flock_removal_alerts as a (key, user_id) values (p_key, p_user_id)
  on conflict (key) do update set created_at = now() where a.emailed_at is null and a.created_at < now() - interval '10 minutes';
  return found;
end;
$$;
create or replace function public.flock_removal_alert_sent(p_key text)
returns void language sql security definer set search_path = ''
as $$ update public.flock_removal_alerts a set emailed_at = now() where a.key = p_key; $$;

-- Member messages whose email hasn't gone (a removal or pause in the last two days).
create or replace function public.flock_standing_unsent()
returns table (user_id uuid) language sql stable security definer set search_path = ''
as $$
  select s.user_id from public.flock_standing s
  where s.message_emailed_at is null and s.since > now() - interval '2 days' and s.since < now() - interval '5 minutes'
    and (s.state = 'removed' or s.ends_at > now()) limit 50;
$$;
create or replace function public.flock_standing_emailed(p_user_id uuid)
returns void language sql security definer set search_path = ''
as $$ update public.flock_standing s set message_emailed_at = now() where s.user_id = p_user_id; $$;

create or replace function public.flock_note_store_charge(p_user_id uuid, p_detail jsonb)
returns void language sql security definer set search_path = ''
as $$ select private.flock_history_add(p_user_id, 'store_charge', null, null, null, p_detail); $$;

-- 9) After 180 days ---------------------------------------------------------------------------------

-- People still removed whose 180 days are over, with the profile photo to delete first.
create or replace function public.flock_removed_members_due()
returns table (user_id uuid, avatar_path text) language sql stable security definer set search_path = ''
as $$
  select s.user_id, fp.photo_path from public.flock_standing s
  left join public.flock_profiles fp on fp.user_id = s.user_id
  where s.state = 'removed' and s.content_due_at <= now() and s.content_deleted_at is null
  order by s.content_due_at limit 50;
$$;

alter table public.flock_deleted_items drop constraint if exists flock_deleted_items_kind_check;
alter table public.flock_deleted_items add constraint flock_deleted_items_kind_check check (kind in ('post', 'comment', 'idea_try'));

-- Moves everything they added to the Flock into flock_deleted_items, already
-- due, so the same daily run deletes the photos and then the rows. Journeys,
-- updates and clips stay with the bird.
create or replace function public.flock_removed_member_purge(p_user_id uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  p public.flock_posts;
  c public.flock_comments;
  v_held uuid;
  n_posts integer := 0;
  n_comments integer := 0;
begin
  if not exists (select 1 from public.flock_standing s where s.user_id = p_user_id and s.state = 'removed'
                   and s.content_due_at <= now() and s.content_deleted_at is null for update) then
    return null;
  end if;
  for p in select * from public.flock_posts x where x.author_id = p_user_id loop
    n_posts := n_posts + 1;
    insert into public.flock_deleted_items (kind, original_id, author_id, row_data, photo_paths, purge_after)
    values ('post', p.id, p.author_id, to_jsonb(p), p.photo_paths, now()) returning id into v_held;
    insert into public.flock_deleted_items (kind, original_id, author_id, held_with, row_data, photo_paths, purge_after)
    select 'comment', x.id, x.author_id, v_held, to_jsonb(x), case when x.photo_path is null then '{}'::text[] else array[x.photo_path] end, now()
    from public.flock_comments x where x.subject_type = 'post' and x.subject_id = p.id;
    delete from public.flock_posts x where x.id = p.id;
  end loop;
  -- Their comments anywhere, with replies; and every comment on their held journeys.
  for c in
    select x.* from public.flock_comments x
    where x.author_id = p_user_id
       or (x.subject_type = 'journey_update' and x.subject_id in (
             select u.id from public.journey_updates u join public.flock_journey_holds h on h.journey_id = u.journey_id where h.user_id = p_user_id))
       or (x.subject_type = 'journey_milestone' and x.subject_id in (
             select m.id from public.journey_milestones m join public.flock_journey_holds h on h.journey_id = m.journey_id where h.user_id = p_user_id))
    order by x.parent_id nulls first, x.created_at
  loop
    continue when not exists (select 1 from public.flock_comments x where x.id = c.id); -- went with its thread
    n_comments := n_comments + 1;
    insert into public.flock_deleted_items (kind, original_id, author_id, row_data, photo_paths, purge_after)
    values ('comment', c.id, c.author_id, to_jsonb(c), case when c.photo_path is null then '{}'::text[] else array[c.photo_path] end, now()) returning id into v_held;
    insert into public.flock_deleted_items (kind, original_id, author_id, held_with, row_data, photo_paths, purge_after)
    select 'comment', x.id, x.author_id, v_held, to_jsonb(x), case when x.photo_path is null then '{}'::text[] else array[x.photo_path] end, now()
    from public.flock_comments x where x.parent_id = c.id;
    delete from public.flock_comments x where x.id = c.id;
  end loop;
  insert into public.flock_deleted_items (kind, original_id, author_id, row_data, photo_paths, purge_after)
  select 'idea_try', t.id, t.user_id, to_jsonb(t), case when t.photo_path is null then '{}'::text[] else array[t.photo_path] end, now()
  from public.flock_idea_tries t where t.user_id = p_user_id;
  delete from public.flock_idea_tries t where t.user_id = p_user_id;
  delete from public.flock_reactions r where r.user_id = p_user_id
     or (r.subject_type = 'journey_update' and r.subject_id in (
           select u.id from public.journey_updates u join public.flock_journey_holds h on h.journey_id = u.journey_id where h.user_id = p_user_id))
     or (r.subject_type = 'journey_milestone' and r.subject_id in (
           select m.id from public.journey_milestones m join public.flock_journey_holds h on h.journey_id = m.journey_id where h.user_id = p_user_id));
  delete from public.journey_follows f where f.user_id = p_user_id
     or f.journey_id in (select h.journey_id from public.flock_journey_holds h where h.user_id = p_user_id);
  delete from public.journey_finisher_tips t where t.author_id = p_user_id;
  delete from public.flock_event_rsvps v where v.user_id = p_user_id;
  delete from public.flock_challenge_members m where m.user_id = p_user_id;
  delete from public.flock_pod_members m where m.user_id = p_user_id;
  delete from public.flock_shown_birds b where b.user_id = p_user_id;
  delete from public.flock_notifications n where n.user_id = p_user_id or n.actor_id = p_user_id;
  update public.flock_profiles fp set bio = null, photo_path = null where fp.user_id = p_user_id;
  delete from public.flock_journey_holds h where h.user_id = p_user_id;
  -- The founding price was held this long.
  update public.founding_claims fc set forfeited_at = coalesce(fc.forfeited_at, now()), show_on_founders_page = false where fc.user_id = p_user_id;
  update public.flock_standing s set content_deleted_at = now() where s.user_id = p_user_id;
  perform private.flock_history_add(p_user_id, 'content_deleted', null, null, null, jsonb_build_object('posts', n_posts, 'comments', n_comments));
  return jsonb_build_object('posts', n_posts, 'comments', n_comments);
end;
$$;

-- 10) Deleting an account -------------------------------------------------------------------------------

-- Whatever way the account is deleted: the address they had on that day is
-- coded too, and the history forgets who they were. Never stops a deletion.
create or replace function private.flock_on_account_delete()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  begin
    insert into private.flock_removed_emails (code, removal_id, user_id)
    select private.flock_email_code(old.email), s.removal_id, old.id
    from public.flock_standing s where s.user_id = old.id and s.state = 'removed' and coalesce(btrim(old.email), '') <> ''
    on conflict do nothing;
  exception when others then
    raise warning 'flock_on_account_delete: %', sqlerrm;
  end;
  return old;
end;
$$;
drop trigger if exists flock_on_account_delete on auth.users;
create trigger flock_on_account_delete before delete on auth.users
  for each row execute function private.flock_on_account_delete();

-- 11) The guidelines' new words need everyone to agree again ------------------------------------------------

-- Goes up together with GUIDELINES_VERSION in src/flock/guidelines/version.ts.
create or replace function public.current_guidelines_version()
returns integer language sql immutable set search_path = ''
as $$ select 2; $$;

-- 12) Wrappers, grants, the job --------------------------------------------------------------------------

create or replace function public.flock_my_standing() returns jsonb language sql set search_path = '' as $$ select private.flock_my_standing(); $$;
create or replace function public.flock_journeys_to_share_again() returns table (journey_id uuid, bird_name text, skill text)
  language sql stable set search_path = '' as $$ select * from private.flock_journeys_to_share_again(); $$;
create or replace function public.flock_journey_is_held(p_journey_id uuid) returns boolean language sql stable set search_path = '' as $$ select private.flock_journey_is_held(p_journey_id); $$;
create or replace function public.flock_note_attempt(p_door text) returns void language sql set search_path = '' as $$ select private.flock_note_attempt(p_door); $$;
create or replace function public.admin_flock_pause(p_user_id uuid, p_reason text, p_note text default null) returns timestamptz language sql set search_path = '' as $$ select private.admin_flock_pause(p_user_id, p_reason, p_note); $$;
create or replace function public.admin_flock_end_pause(p_user_id uuid, p_note text default null) returns void language sql set search_path = '' as $$ select private.admin_flock_end_pause(p_user_id, p_note); $$;
create or replace function public.admin_flock_remove(p_user_id uuid, p_reason text, p_note text default null) returns jsonb language sql set search_path = '' as $$ select private.admin_flock_remove(p_user_id, p_reason, p_note); $$;
create or replace function public.admin_flock_let_back_in(p_user_id uuid, p_note text default null) returns void language sql set search_path = '' as $$ select private.admin_flock_let_back_in(p_user_id, p_note); $$;
create or replace function public.admin_flock_find_email(p_email text) returns table (removal_id uuid, user_id uuid, removed_at timestamptz)
  language sql stable set search_path = '' as $$ select * from private.admin_flock_find_email(p_email); $$;
create or replace function public.admin_flock_let_back_in_email(p_email text, p_note text default null) returns void language sql set search_path = '' as $$ select private.admin_flock_let_back_in_email(p_email, p_note); $$;
create or replace function public.admin_flock_person(p_user_id uuid) returns jsonb language sql stable set search_path = '' as $$ select private.admin_flock_person(p_user_id); $$;
create or replace function public.admin_flock_standing_list()
  returns table (user_id uuid, name text, state text, since timestamptz, ends_at timestamptz, reason text, note text, acted_by_name text,
                 content_due_at timestamptz, content_deleted_at timestamptz, membership jsonb, store jsonb, message_emailed boolean)
  language sql stable set search_path = '' as $$ select * from private.admin_flock_standing_list(); $$;
create or replace function public.admin_flock_standing_history(p_before timestamptz default null, p_limit integer default 50)
  returns table (id uuid, user_id uuid, name text, action text, acted_by_name text, reason text, note text, detail jsonb, created_at timestamptz)
  language sql stable set search_path = '' as $$ select * from private.admin_flock_standing_history(p_before, p_limit); $$;

do $$
declare
  f regprocedure;
begin
  -- Members and admins: through an invoker wrapper to a private function that checks.
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname in ('public', 'private') and p.proname in ('flock_my_standing', 'flock_journeys_to_share_again', 'flock_journey_is_held',
      'flock_note_attempt', 'admin_flock_pause', 'admin_flock_end_pause', 'admin_flock_remove', 'admin_flock_let_back_in', 'admin_flock_find_email',
      'admin_flock_let_back_in_email', 'admin_flock_person', 'admin_flock_standing_list', 'admin_flock_standing_history') loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated, service_role', f);
  end loop;
  -- Asked by policies and invoker functions while running as the member.
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'private' and p.proname in ('flock_on_hold', 'flock_removed', 'flock_blocks_between', 'flock_blocked', 'flock_barred') loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated, service_role', f);
  end loop;
  -- Internal, and never callable by an app user.
  for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where (n.nspname = 'private' and p.proname in ('flock_history_append_only', 'flock_email_code', 'flock_check_door', 'flock_assert_door',
        'flock_entitlement_check_email', 'flock_history_add', 'flock_log_attempt', 'flock_journey_held', 'flock_agreement_door', 'require_good_standing',
        'flock_journey_shared_again', 'flock_membership_line', 'flock_person_facts', 'flock_standing_target', 'flock_forget_removal', 'flock_forget_deleted', 'flock_person_name',
        'flock_store_membership', 'flock_gift_until', 'flock_on_account_delete'))
       or (n.nspname = 'public' and p.proname in ('flock_door', 'flock_removal_facts', 'flock_membership_end_result', 'flock_membership_ends_pending', 'flock_barred_accounts', 'flock_removal_alert_claim', 'flock_removal_alert_sent',
        'flock_standing_unsent', 'flock_standing_emailed', 'flock_note_store_charge', 'flock_removed_members_due', 'flock_removed_member_purge')) loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;

drop function private.flock_standing_patch(text, text[]);

-- Every 15 minutes: cancellations Stripe hasn't confirmed, and member messages
-- whose email didn't go. Usually finds nothing and stops there. Production only,
-- like the daily purge: other databases have no jobs.
do $$
begin
  if to_regclass('cron.job') is null then
    raise notice 'pg_cron not installed; flock-removals-15min not scheduled';
    return;
  end if;
  if not exists (select 1 from cron.job where jobname = 'onboarding-emails-daily') then
    raise notice 'not production; flock-removals-15min not scheduled';
    return;
  end if;
  if not exists (select 1 from cron.job where jobname = 'flock-removals-15min') then
    perform cron.schedule('flock-removals-15min', '4,19,34,49 * * * *',
      $cmd$select private.call_cron_hook('/api/public/hooks/flock-removals', '{}'::jsonb)$cmd$);
  end if;
end;
$$;
