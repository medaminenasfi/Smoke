import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useAuth } from '@/features/auth/AuthProvider';

import {
  getCoffeeNotificationsEnabled,
  setCoffeeNotificationsEnabled,
} from './coffee-notifications';

export function useCoffeeNotificationPreference() {
  const { session } = useAuth();
  const userId = session?.user.id;
  const queryClient = useQueryClient();
  const queryKey = ['coffee-notifications-enabled', userId];

  const query = useQuery({
    enabled: Boolean(userId),
    queryKey,
    queryFn: () => {
      if (!userId) {
        throw new Error('Sign in to load notification preferences.');
      }
      return getCoffeeNotificationsEnabled(userId);
    },
  });

  const mutation = useMutation({
    mutationFn: async (enabled: boolean) => {
      if (!userId) {
        throw new Error('Sign in to update notification preferences.');
      }
      await setCoffeeNotificationsEnabled(userId, enabled);
      return enabled;
    },
    onSuccess: (enabled) => {
      queryClient.setQueryData(queryKey, enabled);
    },
  });

  return {
    enabled: query.data ?? false,
    isError: query.isError,
    isLoading: query.isPending,
    isSaving: mutation.isPending,
    update: mutation.mutateAsync,
    userId,
  };
}
