import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useAuth } from '@/features/auth/AuthProvider';

import {
  getDeviceNotificationPermission,
  getDeviceNotificationsEnabled,
  setDeviceNotificationsEnabled,
} from './coffee-notifications';

export function useDeviceNotificationPreference() {
  const { session } = useAuth();
  const userId = session?.user.id;
  const queryClient = useQueryClient();
  const queryKey = ['device-notifications-enabled', userId];
  const permissionQueryKey = ['device-notification-permission', userId];

  const query = useQuery({
    enabled: Boolean(userId),
    queryKey,
    queryFn: () => {
      if (!userId) {
        throw new Error('Sign in to load device notification preferences.');
      }
      return getDeviceNotificationsEnabled(userId);
    },
  });

  const permissionQuery = useQuery({
    enabled: Boolean(userId),
    queryKey: permissionQueryKey,
    queryFn: getDeviceNotificationPermission,
    staleTime: 0,
  });

  const mutation = useMutation({
    mutationFn: async (enabled: boolean) => {
      if (!userId) {
        throw new Error('Sign in to update device notification preferences.');
      }
      await setDeviceNotificationsEnabled(userId, enabled);
      return enabled;
    },
    onSuccess: (enabled) => {
      queryClient.setQueryData(queryKey, enabled);
    },
  });

  return {
    enabled: query.data ?? false,
    isError: query.isError,
    isLoading: query.isPending || permissionQuery.isPending,
    isSaving: mutation.isPending,
    permission: permissionQuery.data,
    permissionError: permissionQuery.isError,
    refreshPermission: permissionQuery.refetch,
    update: mutation.mutateAsync,
    userId,
  };
}
