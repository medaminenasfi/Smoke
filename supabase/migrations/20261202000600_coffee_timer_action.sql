create index coffee_timers_user_created_idx
  on public.coffee_timers (user_id, created_at desc, id desc);

create function public.coffee_timer_action(
  p_action text,
  p_timer_id uuid default null,
  p_name text default null,
  p_rule_type text default null,
  p_rule_value integer default null
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_user_id uuid := auth.uid();
  v_profile public.profiles%rowtype;
  v_timer public.coffee_timers%rowtype;
  v_smoke_count integer;
  v_remaining integer;
  v_name text;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  if p_action is null
     or p_action not in ('start', 'pause', 'resume', 'reset', 'stop') then
    raise exception 'Unsupported timer action';
  end if;

  select * into v_profile
  from public.profiles
  where id = v_user_id
  for update;
  if not found then
    raise exception 'Profile not found';
  end if;

  if p_action = 'start' then
    v_name := nullif(btrim(p_name), '');
    if p_timer_id is not null
       or p_rule_type is null
       or p_rule_type not in ('time', 'count')
       or p_rule_value is null
       or p_rule_value <= 0
       or (p_rule_type = 'time' and p_rule_value > 35791394)
       or length(v_name) > 80 then
      raise exception 'Start requires a valid rule, name, and no timer ID';
    end if;

    update public.coffee_timers
    set status = 'completed'
    where user_id = v_user_id
      and status = 'active'
      and rule_type = 'time'
      and ends_at <= now();

    if exists (
      select 1 from public.coffee_timers
      where user_id = v_user_id and status in ('active', 'paused')
    ) then
      raise exception 'An active or paused Coffee timer already exists';
    end if;

    select count(*) into v_smoke_count
    from public.smoke_logs
    where user_id = v_user_id;

    insert into public.coffee_timers (
      user_id,
      name,
      rule_type,
      rule_value,
      baseline_smoke_count,
      counted_before_pause,
      started_at,
      ends_at,
      status
    ) values (
      v_user_id,
      v_name,
      p_rule_type,
      p_rule_value,
      v_smoke_count,
      0,
      now(),
      case
        when p_rule_type = 'time'
          then now() + make_interval(mins => p_rule_value)
        else null
      end,
      'active'
    )
    returning * into v_timer;

    return jsonb_build_object('timer', to_jsonb(v_timer));
  end if;

  if p_timer_id is null then
    raise exception 'Timer ID is required for this action';
  end if;

  select * into v_timer
  from public.coffee_timers
  where id = p_timer_id
    and user_id = v_user_id
  for update;
  if not found then
    raise exception 'Timer not found';
  end if;

  if p_action = 'pause' then
    if v_timer.status <> 'active' then
      raise exception 'Only an active timer can be paused';
    end if;

    if v_timer.rule_type = 'time' then
      v_remaining := greatest(
        0,
        ceil(extract(epoch from (v_timer.ends_at - now())))::integer
      );
      if v_remaining = 0 then
        update public.coffee_timers
        set status = 'completed'
        where id = v_timer.id
        returning * into v_timer;
        return jsonb_build_object('timer', to_jsonb(v_timer));
      end if;

      update public.coffee_timers
      set status = 'paused',
          paused_at = now(),
          remaining_seconds = v_remaining,
          ends_at = null
      where id = v_timer.id
      returning * into v_timer;
    else
      select count(*) into v_smoke_count
      from public.smoke_logs
      where user_id = v_user_id;

      if v_smoke_count - v_timer.baseline_smoke_count >= v_timer.rule_value then
        update public.coffee_timers
        set status = 'completed'
        where id = v_timer.id
        returning * into v_timer;
        return jsonb_build_object('timer', to_jsonb(v_timer));
      end if;

      update public.coffee_timers
      set status = 'paused',
          paused_at = now(),
          counted_before_pause =
            greatest(0, v_smoke_count - v_timer.baseline_smoke_count)
      where id = v_timer.id
      returning * into v_timer;
    end if;

  elsif p_action = 'resume' then
    if v_timer.status <> 'paused' then
      raise exception 'Only a paused timer can be resumed';
    end if;

    if v_timer.rule_type = 'time' then
      if v_timer.remaining_seconds is null or v_timer.remaining_seconds <= 0 then
        update public.coffee_timers
        set status = 'completed',
            paused_at = null,
            remaining_seconds = null
        where id = v_timer.id
        returning * into v_timer;
        return jsonb_build_object('timer', to_jsonb(v_timer));
      end if;

      update public.coffee_timers
      set status = 'active',
          ends_at = now() + make_interval(
            secs => v_timer.remaining_seconds::double precision
          ),
          paused_at = null,
          remaining_seconds = null
      where id = v_timer.id
      returning * into v_timer;
    else
      select count(*) into v_smoke_count
      from public.smoke_logs
      where user_id = v_user_id;

      update public.coffee_timers
      set status = 'active',
          baseline_smoke_count =
            greatest(0, v_smoke_count - v_timer.counted_before_pause),
          counted_before_pause = 0,
          paused_at = null
      where id = v_timer.id
      returning * into v_timer;
    end if;

  elsif p_action = 'reset' then
    if v_timer.status not in ('active', 'paused') then
      raise exception 'Only an active or paused timer can be reset';
    end if;

    select count(*) into v_smoke_count
    from public.smoke_logs
    where user_id = v_user_id;

    update public.coffee_timers
    set status = 'active',
        started_at = now(),
        baseline_smoke_count = v_smoke_count,
        counted_before_pause = 0,
        remaining_seconds = null,
        paused_at = null,
        ends_at = case
          when rule_type = 'time'
            then now() + make_interval(mins => rule_value)
          else null
        end
    where id = v_timer.id
    returning * into v_timer;

  elsif p_action = 'stop' then
    if v_timer.status not in ('active', 'paused') then
      raise exception 'Only an active or paused timer can be stopped';
    end if;

    update public.coffee_timers
    set status = 'stopped',
        ends_at = null,
        remaining_seconds = null,
        paused_at = null,
        counted_before_pause = 0
    where id = v_timer.id
    returning * into v_timer;
  end if;

  return jsonb_build_object('timer', to_jsonb(v_timer));
end;
$$;

revoke all on function public.coffee_timer_action(text, uuid, text, text, integer)
  from public, anon;
grant execute on function public.coffee_timer_action(text, uuid, text, text, integer)
  to authenticated;
