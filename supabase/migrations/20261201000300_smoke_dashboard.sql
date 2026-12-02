create view public.daily_smoke_stats
with (security_invoker = true)
as
select
  smoke_log.user_id,
  (smoke_log.smoked_at at time zone profile.timezone)::date as day,
  count(*)::integer as cigarette_count
from public.smoke_logs as smoke_log
join public.profiles as profile
  on profile.id = smoke_log.user_id
group by
  smoke_log.user_id,
  (smoke_log.smoked_at at time zone profile.timezone)::date;

revoke all on public.daily_smoke_stats from public, anon, authenticated;
grant select on public.daily_smoke_stats to authenticated;
