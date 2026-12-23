-- Refunds that leave a membership in place: one alert to Brittany per refund
-- (src/lib/billingWebhook.ts, charge.refunded). Same shape and access as
-- billing_founding_alerts (20261130150000). New table only; nothing existing
-- changes, and nothing writes to it while billing is switched off.
create table if not exists public.billing_refund_alerts (
  refund_id       text primary key,
  user_id         uuid references auth.users (id) on delete set null,
  subscription_id text,
  charge_id       text,
  created_at      timestamptz not null default now(),
  emailed_at      timestamptz
);
create index if not exists billing_refund_alerts_user_idx on public.billing_refund_alerts (user_id);
alter table public.billing_refund_alerts enable row level security;
revoke all on public.billing_refund_alerts from anon, authenticated;
grant select on public.billing_refund_alerts to authenticated;
grant select, insert, update, delete on public.billing_refund_alerts to service_role;
drop policy if exists "refund alerts admin read" on public.billing_refund_alerts;
create policy "refund alerts admin read" on public.billing_refund_alerts
  for select to authenticated using (private.is_admin((select auth.uid())));
