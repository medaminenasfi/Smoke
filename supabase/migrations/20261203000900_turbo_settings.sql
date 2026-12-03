revoke update (
  turbo_limit,
  turbo_window_minutes,
  turbo_cooldown_minutes
) on public.profiles from public, anon, authenticated;

create function public.update_turbo_settings(
  p_turbo_limit integer,
  p_turbo_window_minutes integer,
  p_turbo_cooldown_minutes integer
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_user_id uuid := auth.uid();
  v_profile public.profiles%rowtype;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  if p_turbo_limit is null or p_turbo_limit < 1 or p_turbo_limit > 100
     or p_turbo_window_minutes is null
     or p_turbo_window_minutes < 1
     or p_turbo_window_minutes > 1440
     or p_turbo_cooldown_minutes is null
     or p_turbo_cooldown_minutes < 1
     or p_turbo_cooldown_minutes > 10080 then
    raise exception 'Invalid Turbo settings';
  end if;

  update public.profiles
  set turbo_limit = p_turbo_limit,
      turbo_window_minutes = p_turbo_window_minutes,
      turbo_cooldown_minutes = p_turbo_cooldown_minutes
  where id = v_user_id
  returning * into v_profile;

  if not found then
    raise exception 'Profile not found';
  end if;

  return jsonb_build_object(
    'turbo_limit', v_profile.turbo_limit,
    'turbo_window_minutes', v_profile.turbo_window_minutes,
    'turbo_cooldown_minutes', v_profile.turbo_cooldown_minutes
  );
end;
$$;

revoke all on function public.update_turbo_settings(integer, integer, integer)
  from public, anon;
grant execute on function public.update_turbo_settings(integer, integer, integer)
  to authenticated;
