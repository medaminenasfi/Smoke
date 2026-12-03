update public.brands
set cigarettes_per_pack = 20
where cigarettes_per_pack <> 20;

alter table public.brands
  alter column cigarettes_per_pack set default 20,
  drop constraint if exists brands_cigarettes_per_pack_check,
  add constraint brands_cigarettes_per_pack_is_twenty
    check (cigarettes_per_pack = 20);

create or replace function public.buy_pack(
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

    return jsonb_build_object(
      'purchase', to_jsonb(v_purchase),
      'pack', case when v_pack.id is null then null else to_jsonb(v_pack) end,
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
    20,
    20,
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
    'active_pack_id', v_profile.active_pack_id,
    'duplicate', false
  );
end;
$$;

revoke all on function public.add_wallet_topup(uuid, numeric)
from public, anon, authenticated;
