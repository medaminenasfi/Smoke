import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { Alert } from 'react-native';

import { isCoffeeTimerCompleted } from '@/features/coffee/coffee-service';
import { scheduleTurboWarningNotification } from '@/features/coffee/coffee-notifications';
import { isTurboStarted } from '@/features/turbo/turbo-service';
import { useAuth } from '@/features/auth/AuthProvider';
import type { PackOverview } from '@/features/packs/pack-service';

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
    refetchInterval: 60_000,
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
  const { client, session } = useAuth();
  const userId = session?.user.id;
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
    onSuccess: (result, variables) => {
      if (isCoffeeTimerCompleted(result)) {
        Alert.alert(
          'Coffee timer complete',
          'You reached your cigarette-count goal.',
        );
      }
      if (isTurboStarted(result)) {
        const smokeLogId = getSmokeLogId(result);
        if (!userId || !smokeLogId) {
          showTurboWarning();
        } else {
          void scheduleTurboWarningNotification(userId, smokeLogId)
            .then((scheduled) => {
              if (!scheduled) showTurboWarning();
            })
            .catch(() => showTurboWarning());
        }
      }

      if (variables.source.type === 'pack' && userId) {
        const updatedPack = getPackInventoryFromSmokeResult(result);
        if (updatedPack?.id === variables.source.packId) {
          queryClient.setQueryData<PackOverview>(
            ['pack-overview', userId],
            (current) => {
              if (!current) {
                return current;
              }

              return {
                ...current,
                activePackId:
                  updatedPack.status === 'finished' &&
                  current.activePackId === updatedPack.id
                    ? null
                    : current.activePackId,
                packs: current.packs.map((pack) =>
                  pack.id === updatedPack.id
                    ? {
                        ...pack,
                        cigarettes_remaining: updatedPack.cigarettes_remaining,
                        finished_at: updatedPack.finished_at,
                        status: updatedPack.status,
                      }
                    : pack,
                ),
              };
            },
          );
        }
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

function getPackInventoryFromSmokeResult(value: unknown): {
  id: string;
  cigarettes_remaining: number;
  finished_at: string | null;
  status: string;
} | null {
  if (!isRecord(value) || !isRecord(value.pack)) {
    return null;
  }

  const pack = value.pack;
  if (
    typeof pack.id !== 'string' ||
    typeof pack.cigarettes_remaining !== 'number' ||
    !Number.isInteger(pack.cigarettes_remaining) ||
    (pack.finished_at !== null && typeof pack.finished_at !== 'string') ||
    typeof pack.status !== 'string'
  ) {
    return null;
  }

  return {
    id: pack.id,
    cigarettes_remaining: pack.cigarettes_remaining,
    finished_at: pack.finished_at,
    status: pack.status,
  };
}

function getSmokeLogId(value: unknown): string | null {
  if (!isRecord(value) || !isRecord(value.log)) return null;
  return typeof value.log.id === 'string' ? value.log.id : null;
}

function showTurboWarning() {
  Alert.alert(
    'Turbo Mode started',
    'Your recent cigarette count reached your selected threshold. You can keep logging as usual.',
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
