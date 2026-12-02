create or replace function public.get_statistics()
returns jsonb
language plpgsql
stable
security invoker
set search_path = pg_catalog, public
as $$
declare
  v_user_id uuid := auth.uid();
  v_timezone text;
  v_today date;
  v_week_start date;
  v_month_start date;
  v_month_chart_start date;
  v_result jsonb;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  select timezone
  into v_timezone
  from public.profiles
  where id = v_user_id;

  if not found then
    raise exception 'Profile not found';
  end if;

  v_today := (now() at time zone v_timezone)::date;
  v_week_start := date_trunc('week', v_today::timestamp)::date;
  v_month_start := date_trunc('month', v_today::timestamp)::date;
  v_month_chart_start :=
    date_trunc('month', (v_today - interval '11 months')::timestamp)::date;

  with smoke_summary as (
    select
      count(*) filter (
        where smoke_log.smoked_at >= (v_today::timestamp at time zone v_timezone)
      )::integer as today_count,
      count(*) filter (
        where smoke_log.smoked_at >= (v_week_start::timestamp at time zone v_timezone)
      )::integer as week_count,
      count(*) filter (
        where smoke_log.smoked_at >= (v_month_start::timestamp at time zone v_timezone)
      )::integer as month_count,
      count(*)::integer as all_time_count,
      min((smoke_log.smoked_at at time zone v_timezone)::date) as first_smoke_day
    from public.smoke_logs as smoke_log
    where smoke_log.user_id = v_user_id
      and smoke_log.smoked_at < ((v_today + 1)::timestamp at time zone v_timezone)
  ),
  purchase_records as (
    select
      (purchase.purchased_at at time zone v_timezone)::date as local_day,
      purchase.amount,
      pack.cigarettes_initial
    from public.purchases as purchase
    left join public.packs as pack
      on pack.id = purchase.pack_id
      and pack.user_id = purchase.user_id
    where purchase.user_id = v_user_id
      and purchase.purchased_at < ((v_today + 1)::timestamp at time zone v_timezone)
  ),
  purchase_summary as (
    select
      coalesce(sum(amount) filter (where local_day = v_today), 0)
        as today_spending,
      coalesce(sum(amount) filter (where local_day >= v_week_start), 0)
        as week_spending,
      coalesce(sum(amount) filter (where local_day >= v_month_start), 0)
        as month_spending,
      coalesce(sum(amount), 0) as all_time_spending,
      min(local_day) as first_purchase_day,
      coalesce(sum(amount) filter (
        where local_day = v_today and cigarettes_initial is not null
      ), 0) as today_known_spending,
      coalesce(sum(amount) filter (
        where local_day >= v_week_start and cigarettes_initial is not null
      ), 0) as week_known_spending,
      coalesce(sum(amount) filter (
        where local_day >= v_month_start and cigarettes_initial is not null
      ), 0) as month_known_spending,
      coalesce(sum(amount) filter (
        where cigarettes_initial is not null
      ), 0) as all_time_known_spending,
      coalesce(sum(cigarettes_initial) filter (
        where local_day = v_today
      ), 0) as today_purchased_cigarettes,
      coalesce(sum(cigarettes_initial) filter (
        where local_day >= v_week_start
      ), 0) as week_purchased_cigarettes,
      coalesce(sum(cigarettes_initial) filter (
        where local_day >= v_month_start
      ), 0) as month_purchased_cigarettes,
      coalesce(sum(cigarettes_initial), 0) as all_time_purchased_cigarettes
    from purchase_records
  ),
  wallet_summary as (
    select coalesce(
      sum(case when entry_type = 'top_up' then amount else -amount end),
      0
    ) as balance
    from public.wallet_entries
    where user_id = v_user_id
  ),
  daily_counts as (
    select
      (smoke_log.smoked_at at time zone v_timezone)::date as local_day,
      count(*)::integer as cigarette_count
    from public.smoke_logs as smoke_log
    where smoke_log.user_id = v_user_id
      and smoke_log.smoked_at >= ((v_today - 29)::timestamp at time zone v_timezone)
      and smoke_log.smoked_at < ((v_today + 1)::timestamp at time zone v_timezone)
    group by (smoke_log.smoked_at at time zone v_timezone)::date
  ),
  daily_chart as (
    select coalesce(
      jsonb_agg(
        jsonb_build_object(
          'date', to_char(day_bucket.day, 'YYYY-MM-DD'),
          'cigarettes', coalesce(daily_counts.cigarette_count, 0)
        )
        order by day_bucket.day
      ),
      '[]'::jsonb
    ) as values
    from generate_series(
      v_today::timestamp - interval '29 days',
      v_today::timestamp,
      interval '1 day'
    ) as day_bucket(day)
    left join daily_counts
      on daily_counts.local_day = day_bucket.day::date
  ),
  monthly_counts as (
    select
      date_trunc(
        'month',
        (smoke_log.smoked_at at time zone v_timezone)
      )::date as month,
      count(*)::integer as cigarette_count
    from public.smoke_logs as smoke_log
    where smoke_log.user_id = v_user_id
      and smoke_log.smoked_at >=
        (v_month_chart_start::timestamp at time zone v_timezone)
      and smoke_log.smoked_at < ((v_today + 1)::timestamp at time zone v_timezone)
    group by date_trunc(
      'month',
      (smoke_log.smoked_at at time zone v_timezone)
    )::date
  ),
  monthly_chart as (
    select coalesce(
      jsonb_agg(
        jsonb_build_object(
          'month', to_char(month_bucket.month, 'YYYY-MM'),
          'cigarettes', coalesce(monthly_counts.cigarette_count, 0)
        )
        order by month_bucket.month
      ),
      '[]'::jsonb
    ) as values
    from generate_series(
      v_month_chart_start::timestamp,
      v_month_start::timestamp,
      interval '1 month'
    ) as month_bucket(month)
    left join monthly_counts
      on monthly_counts.month = month_bucket.month::date
  ),
  hourly_counts as (
    select
      extract(hour from smoke_log.smoked_at at time zone v_timezone)::integer
        as hour,
      count(*)::integer as cigarette_count
    from public.smoke_logs as smoke_log
    where smoke_log.user_id = v_user_id
      and smoke_log.smoked_at >= ((v_today - 29)::timestamp at time zone v_timezone)
      and smoke_log.smoked_at < ((v_today + 1)::timestamp at time zone v_timezone)
    group by extract(hour from smoke_log.smoked_at at time zone v_timezone)::integer
  ),
  hourly_series as (
    select
      hour_bucket.hour,
      coalesce(hourly_counts.cigarette_count, 0)::integer as cigarette_count
    from generate_series(0, 23) as hour_bucket(hour)
    left join hourly_counts on hourly_counts.hour = hour_bucket.hour
  ),
  hourly_chart as (
    select coalesce(
      jsonb_agg(
        jsonb_build_object(
          'hour', hour,
          'cigarettes', cigarette_count
        )
        order by hour
      ),
      '[]'::jsonb
    ) as values
    from hourly_series
  )
  select jsonb_build_object(
    'timezone', v_timezone,
    'asOfDate', to_char(v_today, 'YYYY-MM-DD'),
    'walletBalance', wallet_summary.balance,
    'periods', jsonb_build_object(
      'today', jsonb_build_object(
        'cigarettes', smoke_summary.today_count,
        'spending', purchase_summary.today_spending,
        'cigaretteDaysIncluded', 1,
        'spendingDaysIncluded', 1,
        'averageCigarettesPerDay', smoke_summary.today_count::numeric,
        'averageSpendingPerDay', purchase_summary.today_spending,
        'estimatedCostPerCigarette',
          purchase_summary.today_known_spending
          / nullif(purchase_summary.today_purchased_cigarettes, 0)
      ),
      'week', jsonb_build_object(
        'cigarettes', smoke_summary.week_count,
        'spending', purchase_summary.week_spending,
        'cigaretteDaysIncluded', v_today - v_week_start + 1,
        'spendingDaysIncluded', v_today - v_week_start + 1,
        'averageCigarettesPerDay',
          round(smoke_summary.week_count::numeric / (v_today - v_week_start + 1), 2),
        'averageSpendingPerDay',
          round(purchase_summary.week_spending / (v_today - v_week_start + 1), 2),
        'estimatedCostPerCigarette',
          purchase_summary.week_known_spending
          / nullif(purchase_summary.week_purchased_cigarettes, 0)
      ),
      'month', jsonb_build_object(
        'cigarettes', smoke_summary.month_count,
        'spending', purchase_summary.month_spending,
        'cigaretteDaysIncluded', v_today - v_month_start + 1,
        'spendingDaysIncluded', v_today - v_month_start + 1,
        'averageCigarettesPerDay',
          round(smoke_summary.month_count::numeric / (v_today - v_month_start + 1), 2),
        'averageSpendingPerDay',
          round(purchase_summary.month_spending / (v_today - v_month_start + 1), 2),
        'estimatedCostPerCigarette',
          purchase_summary.month_known_spending
          / nullif(purchase_summary.month_purchased_cigarettes, 0)
      ),
      'allTime', jsonb_build_object(
        'cigarettes', smoke_summary.all_time_count,
        'spending', purchase_summary.all_time_spending,
        'cigaretteDaysIncluded',
          case
            when smoke_summary.first_smoke_day is null then 0
            else v_today - smoke_summary.first_smoke_day + 1
          end,
        'spendingDaysIncluded',
          case
            when purchase_summary.first_purchase_day is null then 0
            else v_today - purchase_summary.first_purchase_day + 1
          end,
        'averageCigarettesPerDay',
          case
            when smoke_summary.first_smoke_day is null then null
            else round(
              smoke_summary.all_time_count::numeric
              / (v_today - smoke_summary.first_smoke_day + 1),
              2
            )
          end,
        'averageSpendingPerDay',
          case
            when purchase_summary.first_purchase_day is null then null
            else round(
              purchase_summary.all_time_spending
              / (v_today - purchase_summary.first_purchase_day + 1),
              2
            )
          end,
        'estimatedCostPerCigarette',
          purchase_summary.all_time_known_spending
          / nullif(purchase_summary.all_time_purchased_cigarettes, 0)
      )
    ),
    'dailyTrend', daily_chart.values,
    'monthlyTrend', monthly_chart.values,
    'busiestHours', hourly_chart.values
  )
  into v_result
  from smoke_summary, purchase_summary, wallet_summary,
    daily_chart, monthly_chart, hourly_chart;

  return v_result;
end;
$$;
