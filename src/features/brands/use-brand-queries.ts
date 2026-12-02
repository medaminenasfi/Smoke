import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert } from 'react-native';

import { isCoffeeTimerCompleted } from '@/features/coffee/coffee-service';
import { useAuth } from '@/features/auth/AuthProvider';

import {
  archiveBrand,
  listBrands,
  logFriendCigaretteWithBrand,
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

export function useLogFriendCigaretteWithBrand() {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      brandId,
      requestId,
    }: {
      brandId: string;
      requestId: string;
    }) => logFriendCigaretteWithBrand(client, brandId, requestId),
    onSuccess: (result) => {
      if (isCoffeeTimerCompleted(result)) {
        Alert.alert(
          'Coffee timer complete',
          'You reached your cigarette-count goal.',
        );
      }

      return Promise.all([
        queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] }),
        queryClient.invalidateQueries({ queryKey: ['smoke-history'] }),
        queryClient.invalidateQueries({ queryKey: ['pack-overview'] }),
        queryClient.invalidateQueries({ queryKey: ['statistics'] }),
        queryClient.invalidateQueries({ queryKey: ['coffee-timer'] }),
      ]);
    },
  });
}
