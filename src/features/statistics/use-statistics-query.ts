import { useQuery } from '@tanstack/react-query';

import { useAuth } from '@/features/auth/AuthProvider';

import { getStatistics } from './statistics-service';

export function useStatistics() {
  const { client, session } = useAuth();
  const userId = session?.user.id;

  return useQuery({
    enabled: Boolean(userId),
    queryKey: ['statistics', userId],
    queryFn: () => {
      if (!userId) {
        throw new Error('Sign in to load your statistics.');
      }
      return getStatistics(client);
    },
  });
}
