-- Diet conversion stays hidden until an avian vet approves it (Brittany, Jan 2,
-- 2027). Its switch has existed since 20261122203000 and nothing read it. Now
-- it does, and it's off:
--
--   select public.admin_set_health_feature('diet_conversion', 'admins');    -- admins see it
--   select public.admin_set_health_feature('diet_conversion', 'everyone');  -- everyone does
--
-- Off, the skill isn't in any list a person can read (the skills to pick from,
-- "already knows", the suggestion for a skill you name yourself), and it can't
-- be started. The other 13 are unchanged. Nobody has a Diet conversion journey
-- in production, so nobody loses one; one that's already going keeps working,
-- weight safeguard included, if the switch is ever turned back off.
--
-- Changes one settings value and one read rule. No data is removed.

insert into public.health_features (feature, audience, description) values
  ('diet_conversion', 'off', 'The Diet conversion journey: whether it can be seen and started (hidden until an avian vet approves it)')
on conflict (feature) do update set audience = excluded.audience, description = excluded.description, updated_at = now();

drop policy if exists "journey_templates read" on public.journey_templates;
create policy "journey_templates read" on public.journey_templates
  for select to authenticated
  using (
    private.can_use_journeys((select auth.uid()))
    and (slug <> 'diet-conversion' or private.health_feature_on_for('diet_conversion', (select auth.uid())))
  );

create or replace function private.journeys_block_hidden_diet()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from public.journey_templates t where t.id = new.template_id and t.slug = 'diet-conversion')
     and not private.health_feature_on_for('diet_conversion', auth.uid()) then
    raise exception 'template not found' using errcode = 'P0002';
  end if;
  return new;
end;
$$;
revoke all on function private.journeys_block_hidden_diet() from public, anon, authenticated;

drop trigger if exists journeys_block_hidden_diet on public.journeys;
create trigger journeys_block_hidden_diet
  before insert on public.journeys
  for each row execute function private.journeys_block_hidden_diet();
