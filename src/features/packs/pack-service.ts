import type { SupabaseClient } from '@supabase/supabase-js';

import type { Database } from '@/types/database.types';

import { getPackOperationMessage } from './pack-validation';

type PackClient = SupabaseClient<Database>;

export type PackOverview = {
  packs: {
    id: string;
    brand_id: string | null;
    brand_name: string | null;
    cigarettes_initial: number;
    cigarettes_remaining: number;
    created_at: string;
    custom_brand_name: string | null;
    finished_at: string | null;
    price_paid: number | null;
    purchase_date: string | null;
    status: string;
  }[];
  activePackId: string | null;
};

export type PackItem = PackOverview['packs'][number];

export async function getPackOverview(
  client: PackClient,
  userId: string,
): Promise<PackOverview> {
  const [packsResult, profileResult] = await Promise.all([
    client
      .from('packs')
      .select(
        'id, brand_id, cigarettes_initial, cigarettes_remaining, created_at, custom_brand_name, finished_at, price_paid, purchase_date, status, brands(name)',
      )
      .eq('user_id', userId)
      .order('created_at', { ascending: false }),
    client
      .from('profiles')
      .select('active_pack_id')
      .eq('id', userId)
      .single(),
  ]);

  const queryError = packsResult.error ?? profileResult.error;
  if (queryError) {
    throw new Error(getPackOperationMessage(queryError, 'load packs'));
  }
  if (!packsResult.data || !profileResult.data) {
    throw new Error('Could not load your packs. Please try again.');
  }

  return {
    packs: packsResult.data.map((pack) => ({
      id: pack.id,
      brand_id: pack.brand_id,
      brand_name: pack.brands?.name ?? null,
      cigarettes_initial: pack.cigarettes_initial,
      cigarettes_remaining: pack.cigarettes_remaining,
      created_at: pack.created_at,
      custom_brand_name: pack.custom_brand_name,
      finished_at: pack.finished_at,
      price_paid: pack.price_paid,
      purchase_date: pack.purchase_date,
      status: pack.status,
    })),
    activePackId: profileResult.data.active_pack_id,
  };
}

export async function buyPack(
  client: PackClient,
  requestId: string,
  brandId: string,
  amount: number,
): Promise<void> {
  const { error } = await client.rpc('buy_pack', {
    p_request_id: requestId,
    p_brand_id: brandId,
    p_amount: amount,
  });

  if (error) {
    throw new Error(getPackOperationMessage(error, 'buy pack'));
  }
}

export async function setActivePack(
  client: PackClient,
  packId: string,
): Promise<void> {
  const { error } = await client.rpc('set_active_pack', {
    p_pack_id: packId,
  });

  if (error) {
    throw new Error(getPackOperationMessage(error, 'switch pack'));
  }
}
