import { useGetSharedPersonaCard } from '@/features/report/apis/queries';
import { mapSharedPersonaCard } from '@/features/report/utils/sharedPersona';

export const useSharedPersonaCardQuery = (shareToken: string) =>
  useGetSharedPersonaCard(shareToken, {
    query: {
      enabled: Boolean(shareToken),
      select: ({ data }) => (data ? mapSharedPersonaCard(data) : undefined),
      retry: 1,
    },
  });
