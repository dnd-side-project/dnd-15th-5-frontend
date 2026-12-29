import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';

import {
  type GetVisitedPlaceMarkersQueryResult,
  useGetVisitedPlaceMarkers,
} from '@/features/map/apis/queries';
import { getGetVisitedPlaceMarkersQueryKey } from '@/features/map/apis/queryKeys';
import { getVisitedPlaceMarkersFetchedAt } from '@/features/map/apis/services/visitedPlaceMarkersFetch';
import { toLikedPlaceRecommendations, toMapStickers } from '@/features/map/utils/placeAdapters';

const VISITED_PLACE_MARKERS_QUERY_KEY = getGetVisitedPlaceMarkersQueryKey();

/** 방문 장소 조회 결과를 지도 스티커 모델과 월간 장소 수로 제공합니다. */
export const useVisitedPlaceStickersQuery = () => {
  const queryClient = useQueryClient();
  const query = useGetVisitedPlaceMarkers();
  const places = query.data?.data?.places;
  const stickers = useMemo(() => toMapStickers(places), [places]);
  const likedRecommendations = useMemo(() => toLikedPlaceRecommendations(places), [places]);
  const refetch = query.refetch;
  const refetchStickers = useCallback(
    async (savedAt?: number) => {
      if (savedAt !== undefined) {
        const cached = queryClient.getQueryCache().find<GetVisitedPlaceMarkersQueryResult>({
          queryKey: VISITED_PLACE_MARKERS_QUERY_KEY,
        });
        const fetchedAt = cached && getVisitedPlaceMarkersFetchedAt(cached);
        if (
          fetchedAt !== undefined &&
          fetchedAt >= savedAt &&
          cached?.state.data &&
          !cached.state.isInvalidated &&
          cached.state.fetchStatus === 'idle'
        ) {
          return toMapStickers(cached.state.data.data?.places);
        }
      }
      const result = await refetch({ cancelRefetch: false, throwOnError: true });
      return toMapStickers(result.data?.data?.places);
    },
    [queryClient, refetch]
  );

  return {
    ...query,
    stickers,
    likedRecommendations,
    month: query.data?.data?.month,
    monthlyPlaceCount:
      query.data?.data === undefined ? undefined : (query.data.data.monthlyPlaceCount ?? 0),
    refetchStickers,
  };
};
