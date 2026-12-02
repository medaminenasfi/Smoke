alter table public.profiles
  add column active_pack_id uuid,
  add constraint profiles_active_pack_fk
    foreign key (id, active_pack_id)
    references public.packs (user_id, id)
    on delete set null (active_pack_id);

create view public.wallet_balances
with (security_invoker = true)
as
select
  user_id,
  coalesce(
    sum(case when entry_type = 'top_up' then amount else -amount end),
    0
  ) as balance
from public.wallet_entries
group by user_id;

revoke all on public.wallet_balances from public, anon, authenticated;
grant select on public.wallet_balances to authenticated;

create function public.clear_finished_active_pack()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
begin
  update public.profiles
  set active_pack_id = null
  where id = new.user_id
    and active_pack_id = new.id;
  return new;
end;
$$;

create trigger packs_clear_finished_active_pack
after update of status on public.packs
for each row
when (old.status is distinct from new.status and new.status = 'finished')
execute function public.clear_finished_active_pack();

revoke all on function public.clear_finished_active_pack()
from public, anon, authenticated;

create function public.set_active_pack(p_pack_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;
  if p_pack_id is null then
    raise exception 'Pack is required';
  end if;

  perform 1
  from public.profiles
  where id = v_user_id
  for update;
  if not found then
    raise exception 'Profile not found';
  end if;

  if not exists (
    select 1
    from public.packs
    where id = p_pack_id
      and user_id = v_user_id
      and status = 'active'
  ) then
    raise exception 'Active pack not found';
  end if;

  update public.profiles
  set active_pack_id = p_pack_id
  where id = v_user_id;

  return jsonb_build_object('active_pack_id', p_pack_id);
end;
$$;

create function public.add_wallet_topup(
  p_request_id uuid,
  p_amount numeric
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_user_id uuid := auth.uid();
  v_profile public.profiles%rowtype;
  v_entry public.wallet_entries%rowtype;
  v_balance numeric;
  v_duplicate boolean := false;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;
  if p_request_id is null
     or p_amount is null
     or p_amount <= 0
     or p_amount > 99999999.99
     or p_amount <> round(p_amount, 2) then
    raise exception 'Request ID and a positive amount with at most two decimals are required';
  end if;

  select * into v_profile
  from public.profiles
  where id = v_user_id
  for update;
  if not found then
    raise exception 'Profile not found';
  end if;

  select * into v_entry
  from public.wallet_entries
  where user_id = v_user_id
    and entry_type = 'top_up'
    and request_id = p_request_id;

  if found then
    if v_entry.amount is distinct from p_amount then
      raise exception 'Request ID was already used for a different top-up';
    end if;
    v_duplicate := true;
  else
    insert into public.wallet_entries (
      user_id, entry_type, amount, request_id
    ) values (
      v_user_id, 'top_up', p_amount, p_request_id
    ) returning * into v_entry;
  end if;

  select coalesce(
    sum(case when entry_type = 'top_up' then amount else -amount end),
    0
  ) into v_balance
  from public.wallet_entries
  where user_id = v_user_id;

  return jsonb_build_object(
    'entry', to_jsonb(v_entry),
    'balance', v_balance,
    'duplicate', v_duplicate
  );
end;
$$;

create function public.buy_pack(
  p_request_id uuid,
  p_brand_id uuid,
  p_amount numeric
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  v_user_id uuid := auth.uid();
  v_profile public.profiles%rowtype;
  v_brand public.brands%rowtype;
  v_pack public.packs%rowtype;
  v_purchase public.purchases%rowtype;
  v_balance numeric;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;
  if p_request_id is null
     or p_brand_id is null
     or p_amount is null
     or p_amount <= 0
     or p_amount > 99999999.99
     or p_amount <> round(p_amount, 2) then
    raise exception 'Request ID, brand, and a positive amount with at most two decimals are required';
  end if;

  select * into v_profile
  from public.profiles
  where id = v_user_id
  for update;
  if not found then
    raise exception 'Profile not found';
  end if;

  select * into v_purchase
  from public.purchases
  where user_id = v_user_id
    and request_id = p_request_id;

  if found then
    if v_purchase.brand_id is distinct from p_brand_id
       or v_purchase.amount is distinct from p_amount then
      raise exception 'Request ID was already used for a different purchase';
    end if;

    select * into v_pack
    from public.packs
    where id = v_purchase.pack_id
      and user_id = v_user_id;

    select coalesce(
      sum(case when entry_type = 'top_up' then amount else -amount end),
      0
    ) into v_balance
    from public.wallet_entries
    where user_id = v_user_id;

    return jsonb_build_object(
      'purchase', to_jsonb(v_purchase),
      'pack', case when v_pack.id is null then null else to_jsonb(v_pack) end,
      'balance', v_balance,
      'active_pack_id', v_profile.active_pack_id,
      'duplicate', true
    );
  end if;

  select * into v_brand
  from public.brands
  where id = p_brand_id
    and is_active;
  if not found then
    raise exception 'Active brand not found';
  end if;

  select coalesce(
    sum(case when entry_type = 'top_up' then amount else -amount end),
    0
  ) into v_balance
  from public.wallet_entries
  where user_id = v_user_id;
  if v_balance < p_amount then
    raise exception 'Insufficient wallet balance';
  end if;

  insert into public.packs (
    user_id,
    brand_id,
    cigarettes_initial,
    cigarettes_remaining,
    price_paid,
    purchase_date
  ) values (
    v_user_id,
    v_brand.id,
    v_brand.cigarettes_per_pack,
    v_brand.cigarettes_per_pack,
    p_amount,
    (now() at time zone v_profile.timezone)::date
  )
  returning * into v_pack;

  insert into public.purchases (
    user_id,
    brand_id,
    pack_id,
    amount,
    request_id
  ) values (
    v_user_id,
    v_brand.id,
    v_pack.id,
    p_amount,
    p_request_id
  )
  returning * into v_purchase;

  insert into public.wallet_entries (
    user_id,
    entry_type,
    amount,
    purchase_id
  ) values (
    v_user_id,
    'purchase',
    p_amount,
    v_purchase.id
  );

  if v_profile.active_pack_id is null or not exists (
    select 1
    from public.packs
    where id = v_profile.active_pack_id
      and user_id = v_user_id
      and status = 'active'
      and cigarettes_remaining > 0
  ) then
    update public.profiles
    set active_pack_id = v_pack.id
    where id = v_user_id;
    v_profile.active_pack_id := v_pack.id;
  end if;

  return jsonb_build_object(
    'purchase', to_jsonb(v_purchase),
    'pack', to_jsonb(v_pack),
    'balance', v_balance - p_amount,
    'active_pack_id', v_profile.active_pack_id,
    'duplicate', false
  );
end;
$$;

revoke all on function public.set_active_pack(uuid)
from public, anon, authenticated;
revoke all on function public.add_wallet_topup(uuid, numeric)
from public, anon, authenticated;
revoke all on function public.buy_pack(uuid, uuid, numeric)
from public, anon, authenticated;

grant execute on function public.set_active_pack(uuid) to authenticated;
grant execute on function public.add_wallet_topup(uuid, numeric) to authenticated;
grant execute on function public.buy_pack(uuid, uuid, numeric) to authenticated;
