import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useAuth } from '@/features/auth/AuthProvider';

import { saveTurboSettings } from './turbo-service';

export function useTurboSettings() {
  const { client, session } = useAuth();
  const userId = session?.user.id;
  const queryClient = useQueryClient();
  const queryKey = ['turbo-settings', userId];

  const query = useQuery({
    enabled: Boolean(userId),
    queryKey,
    queryFn: async () => {
      if (!userId) throw new Error('Sign in to load Turbo settings.');
      const { data, error } = await client
        .from('profiles')
        .select('turbo_limit, turbo_window_minutes, turbo_cooldown_minutes')
        .eq('id', userId)
        .single();
      if (error)
        throw new Error('Could not load Turbo settings. Please retry.');
      return {
        limit: data.turbo_limit,
        windowMinutes: data.turbo_window_minutes,
        cooldownMinutes: data.turbo_cooldown_minutes,
      };
    },
  });

  const mutation = useMutation({
    mutationFn: async (settings: Parameters<typeof saveTurboSettings>[1]) => {
      if (!userId) throw new Error('Sign in to save Turbo settings.');
      return saveTurboSettings(client, settings);
    },
    onSuccess: async (settings) => {
      queryClient.setQueryData(queryKey, settings);
      await queryClient.invalidateQueries({
        queryKey: ['dashboard-summary', userId],
      });
    },
  });

  return { query, save: mutation.mutateAsync, isSaving: mutation.isPending };
}
