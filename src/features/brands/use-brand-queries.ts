import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useAuth } from '@/features/auth/AuthProvider';

import {
  archiveBrand,
  listBrands,
  logCigaretteFromBrand,
  saveBrand,
} from './brand-service';
import type { BrandDraft } from './brand-validation';

export function useBrandList(includeArchived = false) {
  const { client } = useAuth();

  return useQuery({
    queryKey: ['brands', includeArchived ? 'all' : 'active'],
    queryFn: () => listBrands(client, includeArchived),
  });
}

export function useSaveBrand() {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ draft, brandId }: { draft: BrandDraft; brandId?: string }) =>
      saveBrand(client, draft, brandId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['brands'] }),
  });
}

export function useArchiveBrand() {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (brandId: string) => archiveBrand(client, brandId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['brands'] }),
  });
}

export function useLogCigaretteFromBrand() {
  const { client } = useAuth();

  return useMutation({
    mutationFn: ({
      brandId,
      requestId,
    }: {
      brandId: string;
      requestId: string;
    }) => logCigaretteFromBrand(client, brandId, requestId),
  });
}
