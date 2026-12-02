import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useAuth } from '@/features/auth/AuthProvider';

import {
  addWalletTopup,
  buyPack,
  getPackOverview,
  setActivePack,
} from './pack-service';

export function usePackOverview() {
  const { client, session } = useAuth();
  const userId = session?.user.id;

  return useQuery({
    enabled: Boolean(userId),
    queryKey: ['pack-overview', userId],
    queryFn: () => {
      if (!userId) {
        throw new Error('Sign in to load your packs.');
      }
      return getPackOverview(client, userId);
    },
  });
}

export function useAddWalletTopup() {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      requestId,
      amount,
    }: {
      requestId: string;
      amount: number;
    }) => addWalletTopup(client, requestId, amount),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['pack-overview'] }),
        queryClient.invalidateQueries({ queryKey: ['statistics'] }),
      ]),
  });
}

export function useBuyPack() {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      requestId,
      brandId,
      amount,
    }: {
      requestId: string;
      brandId: string;
      amount: number;
    }) => buyPack(client, requestId, brandId, amount),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['pack-overview'] }),
        queryClient.invalidateQueries({ queryKey: ['statistics'] }),
      ]),
  });
}

export function useSetActivePack() {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (packId: string) => setActivePack(client, packId),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ['pack-overview'] }),
  });
}
