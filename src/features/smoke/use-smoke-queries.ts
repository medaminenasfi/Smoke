import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { Alert } from 'react-native';

import { isCoffeeTimerCompleted } from '@/features/coffee/coffee-service';
import { useAuth } from '@/features/auth/AuthProvider';

import {
  getDashboardSummary,
  listSmokeHistory,
  logCigarette,
  SMOKE_HISTORY_PAGE_SIZE,
  type SmokeHistoryCursor,
} from './smoke-service';

export function useDashboardSummary() {
  const { client, session } = useAuth();
  const userId = session?.user.id;

  return useQuery({
    enabled: Boolean(userId),
    queryKey: ['dashboard-summary', userId],
    queryFn: () => {
      if (!userId) {
        throw new Error('Sign in to load your dashboard.');
      }
      return getDashboardSummary(client, userId);
    },
  });
}

export function useSmokeHistory() {
  const { client, session } = useAuth();
  const userId = session?.user.id;

  return useInfiniteQuery({
    enabled: Boolean(userId),
    initialPageParam: null as SmokeHistoryCursor | null,
    queryKey: ['smoke-history', userId],
    queryFn: ({ pageParam }) => {
      if (!userId) {
        throw new Error('Sign in to load your smoke history.');
      }
      return listSmokeHistory(client, userId, pageParam);
    },
    getNextPageParam: (lastPage) => {
      if (lastPage.length < SMOKE_HISTORY_PAGE_SIZE) {
        return undefined;
      }
      const lastItem = lastPage[lastPage.length - 1];
      return { id: lastItem.id, smokedAt: lastItem.smokedAt };
    },
  });
}

export function useLogCigarette() {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      requestId,
      source,
    }: {
      requestId: string;
      source:
        | { type: 'pack'; packId: string }
        | { type: 'friend'; brandId: string | null };
    }) => logCigarette(client, requestId, source),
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
