alter table public.smoke_logs
  drop constraint if exists smoke_logs_source_type_check,
  drop constraint if exists smoke_logs_source_choice;

alter table public.smoke_logs
  add constraint smoke_logs_source_type_check
    check (source_type in ('my_pack', 'admin_brand', 'friend')),
  add constraint smoke_logs_source_choice check (
    (source_type = 'my_pack' and pack_id is not null)
    or (source_type = 'admin_brand' and pack_id is null and brand_id is not null)
    or (source_type = 'friend' and pack_id is null)
  );

create or replace function public.log_cigarette(
  p_request_id uuid,
  p_pack_id uuid default null,
  p_brand_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_user_id uuid := auth.uid();
  v_pack public.packs%rowtype;
  v_profile public.profiles%rowtype;
  v_count integer;
  v_total_count integer;
  v_completed_timer_id uuid;
  v_turbo_active boolean := false;
  v_turbo_started boolean := false;
  v_cooldown_ends timestamptz;
  v_log public.smoke_logs%rowtype;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  if p_request_id is null or (p_pack_id is not null and p_brand_id is not null) then
    raise exception 'Provide a request ID and at most one smoke source';
  end if;

  select * into v_profile
  from public.profiles
  where id = v_user_id
  for update;
  if not found then
    raise exception 'Profile not found';
  end if;

  select * into v_log
  from public.smoke_logs
  where user_id = v_user_id and request_id = p_request_id;

  if found then
    if v_log.pack_id is distinct from p_pack_id
       or (p_pack_id is null and v_log.brand_id is distinct from p_brand_id) then
      raise exception 'Request ID was already used for a different smoke source';
    end if;
    return jsonb_build_object('log', to_jsonb(v_log), 'duplicate', true);
  end if;

  if p_pack_id is not null then
    select * into v_pack
    from public.packs
    where id = p_pack_id and user_id = v_user_id
    for update;

    if not found then
      raise exception 'Pack not found';
    end if;
    if v_pack.status <> 'active' or v_pack.cigarettes_remaining <= 0 then
      raise exception 'Pack is finished';
    end if;
  elsif p_brand_id is not null and not exists (
    select 1 from public.brands where id = p_brand_id and is_active
  ) then
    raise exception 'Brand not found';
  end if;

  if p_pack_id is not null then
    update public.packs
    set cigarettes_remaining = cigarettes_remaining - 1,
        status = case when cigarettes_remaining - 1 = 0 then 'finished' else status end,
        finished_at = case when cigarettes_remaining - 1 = 0 then now() else finished_at end
    where id = v_pack.id
    returning * into v_pack;
  end if;

  insert into public.smoke_logs (
    user_id, pack_id, brand_id, source_type, request_id
  )
  values (
    v_user_id,
    p_pack_id,
    case when p_pack_id is not null then v_pack.brand_id else p_brand_id end,
    case
      when p_pack_id is not null then 'my_pack'
      when p_brand_id is not null then 'admin_brand'
      else 'friend'
    end,
    p_request_id
  )
  returning * into v_log;

  select count(*) into v_total_count
  from public.smoke_logs
  where user_id = v_user_id;

  update public.coffee_timers
  set status = 'completed'
  where user_id = v_user_id
    and status = 'active'
    and rule_type = 'count'
    and v_total_count - baseline_smoke_count >= rule_value
  returning id into v_completed_timer_id;

  select count(*) into v_count
  from public.smoke_logs
  where user_id = v_user_id
    and smoked_at >= now() - make_interval(mins => v_profile.turbo_window_minutes);

  select exists (
    select 1 from public.turbo_events
    where user_id = v_user_id and cooldown_ends_at > now()
  ) into v_turbo_active;

  if v_count >= v_profile.turbo_limit and not v_turbo_active then
    v_turbo_started := true;
    v_turbo_active := true;
    v_cooldown_ends :=
      now() + make_interval(mins => v_profile.turbo_cooldown_minutes);

    insert into public.turbo_events (
      user_id,
      started_at,
      cooldown_ends_at,
      cigarette_count
    ) values (
      v_user_id,
      now(),
      v_cooldown_ends,
      v_count
    );
  end if;

  update public.smoke_logs
  set is_turbo = v_turbo_active
  where id = v_log.id
  returning * into v_log;

  if v_turbo_active and v_cooldown_ends is null then
    select max(cooldown_ends_at) into v_cooldown_ends
    from public.turbo_events
    where user_id = v_user_id and cooldown_ends_at > now();
  end if;

  return jsonb_build_object(
    'log', to_jsonb(v_log),
    'pack', case when p_pack_id is not null then to_jsonb(v_pack) else null end,
    'turbo_started', v_turbo_started,
    'turbo_active', v_turbo_active,
    'cooldown_ends_at', v_cooldown_ends,
    'window_count', v_count,
    'coffee_timer_completed', v_completed_timer_id is not null,
    'duplicate', false
  );
end;
$$;

create function public.log_friend_cigarette(
  p_request_id uuid,
  p_brand_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_user_id uuid := auth.uid();
  v_existing public.smoke_logs%rowtype;
  v_log public.smoke_logs%rowtype;
  v_response jsonb;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;
  if p_request_id is null then
    raise exception 'A request ID is required';
  end if;

  select * into v_existing
  from public.smoke_logs
  where user_id = v_user_id and request_id = p_request_id;

  if found and (
    v_existing.source_type <> 'friend'
    or v_existing.pack_id is not null
    or v_existing.brand_id is distinct from p_brand_id
  ) then
    raise exception 'Request ID was already used for a different smoke source';
  end if;

  v_response := public.log_cigarette(p_request_id, null, p_brand_id);
  if coalesce((v_response ->> 'duplicate')::boolean, false)
     and v_response -> 'log' ->> 'source_type' is distinct from 'friend' then
    raise exception 'Request ID was already used for a different smoke source';
  end if;

  update public.smoke_logs
  set source_type = 'friend'
  where user_id = v_user_id and request_id = p_request_id
  returning * into v_log;

  return jsonb_set(v_response, '{log}', to_jsonb(v_log), true);
end;
$$;

revoke all on function public.log_cigarette(uuid, uuid, uuid) from public, anon;
grant execute on function public.log_cigarette(uuid, uuid, uuid) to authenticated;
revoke all on function public.log_friend_cigarette(uuid, uuid) from public, anon;
grant execute on function public.log_friend_cigarette(uuid, uuid) to authenticated;
