-- Nail trims stays hidden until an avian vet approves it (Brittany, Jan 2,
-- 2027), the same way as Diet conversion (20270102030000). It has its own new
-- switch, and it's off:
--
--   select public.admin_set_health_feature('nail_trims', 'admins');    -- admins see it
--   select public.admin_set_health_feature('nail_trims', 'everyone');  -- everyone does
--
-- Off, the skill isn't in any list a person can read (the skills to pick from,
-- "already knows", the suggestion for a skill you name yourself, a challenge's
-- journeys), and it can't be started. The other 12 are unchanged, and Diet
-- conversion keeps its own switch. Nobody has a Nail trims journey in
-- production, so nobody loses one; one that's already going keeps working if
-- the switch is ever turned back off.
--
-- Adds one settings row and one check, and narrows one read rule. No data is
-- changed or removed.

insert into public.health_features (feature, audience, description) values
  ('nail_trims', 'off', 'The Nail trims journey: whether it can be seen and started (hidden until an avian vet approves it)')
on conflict (feature) do nothing;

drop policy if exists "journey_templates read" on public.journey_templates;
create policy "journey_templates read" on public.journey_templates
  for select to authenticated
  using (
    private.can_use_journeys((select auth.uid()))
    and (slug <> 'diet-conversion' or private.health_feature_on_for('diet_conversion', (select auth.uid())))
    and (slug <> 'nail-trims' or private.health_feature_on_for('nail_trims', (select auth.uid())))
  );

create or replace function private.journeys_block_hidden_nails()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.journey_templates t where t.id = new.template_id and t.slug = 'nail-trims')
     and not private.health_feature_on_for('nail_trims', auth.uid()) then
    raise exception 'template not found' using errcode = 'P0002';
  end if;
  return new;
end;
$$;
revoke all on function private.journeys_block_hidden_nails() from public, anon, authenticated;

drop trigger if exists journeys_block_hidden_nails on public.journeys;
create trigger journeys_block_hidden_nails
  before insert on public.journeys
  for each row execute function private.journeys_block_hidden_nails();
