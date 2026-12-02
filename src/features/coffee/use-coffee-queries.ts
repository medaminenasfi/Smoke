import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useAuth } from '@/features/auth/AuthProvider';

import {
  coffeeTimerAction,
  getCoffeeTimer,
  type CoffeeTimerAction,
} from './coffee-service';

export function useCoffeeTimer() {
  const { client, session } = useAuth();
  const userId = session?.user.id;

  return useQuery({
    enabled: Boolean(userId),
    queryKey: ['coffee-timer', userId],
    queryFn: () => {
      if (!userId) {
        throw new Error('Sign in to load your Coffee timer.');
      }
      return getCoffeeTimer(client, userId);
    },
  });
}

export function useCoffeeTimerAction() {
  const { client, session } = useAuth();
  const userId = session?.user.id;
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CoffeeTimerAction) => coffeeTimerAction(client, input),
    onSettled: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['coffee-timer', userId] }),
        queryClient.invalidateQueries({
          queryKey: ['dashboard-summary', userId],
        }),
      ]);
    },
  });
}
