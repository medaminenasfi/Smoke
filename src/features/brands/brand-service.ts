import type { SupabaseClient } from '@supabase/supabase-js';

import type { Database } from '@/types/database.types';

import { getBrandOperationMessage, type BrandDraft } from './brand-validation';

export type Brand = Database['public']['Tables']['brands']['Row'];
type BrandClient = SupabaseClient<Database>;

export async function listBrands(
  client: BrandClient,
  includeArchived: boolean,
): Promise<Brand[]> {
  let query = client
    .from('brands')
    .select(
      'id, name, cigarettes_per_pack, reference_price, is_active, created_at, updated_at',
    )
    .order('name', { ascending: true });

  if (!includeArchived) {
    query = query.eq('is_active', true);
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(getBrandOperationMessage(error, 'load brands'));
  }

  return data;
}

export async function saveBrand(
  client: BrandClient,
  draft: BrandDraft,
  brandId?: string,
): Promise<Brand> {
  const result = brandId
    ? await client
        .from('brands')
        .update(draft)
        .eq('id', brandId)
        .select(
          'id, name, cigarettes_per_pack, reference_price, is_active, created_at, updated_at',
        )
        .single()
    : await client
        .from('brands')
        .insert(draft)
        .select(
          'id, name, cigarettes_per_pack, reference_price, is_active, created_at, updated_at',
        )
        .single();

  if (result.error) {
    throw new Error(getBrandOperationMessage(result.error, 'save brand'));
  }

  return result.data;
}

export async function archiveBrand(
  client: BrandClient,
  brandId: string,
): Promise<void> {
  const { data, error } = await client
    .from('brands')
    .update({ is_active: false })
    .eq('id', brandId)
    .select('id')
    .maybeSingle();

  if (error) {
    throw new Error(getBrandOperationMessage(error, 'archive brand'));
  }
  if (!data) {
    throw new Error(
      'This brand is no longer available. Refresh the list and try again.',
    );
  }
}

export async function logFriendCigaretteWithBrand(
  client: BrandClient,
  brandId: string,
  requestId: string,
) {
  const { data, error } = await client.rpc('log_friend_cigarette', {
    p_request_id: requestId,
    p_brand_id: brandId,
  });

  if (error) {
    throw new Error(getBrandOperationMessage(error, 'log cigarette'));
  }

  return data;
}

export function createRequestId(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(
    /[xy]/g,
    (character) => {
      const randomNibble = Math.floor(Math.random() * 16);
      const value =
        character === 'x' ? randomNibble : (randomNibble & 0x3) | 0x8;
      return value.toString(16);
    },
  );
}
