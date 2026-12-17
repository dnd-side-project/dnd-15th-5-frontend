import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';

import {
  type GetVisitedPlaceMarkersQueryResult,
  useGetVisitedPlaceMarkers,
} from '@/features/map/apis/queries';
import { getGetVisitedPlaceMarkersQueryKey } from '@/features/map/apis/queryKeys';
import { toLikedPlaceRecommendations, toMapStickers } from '@/features/map/utils/placeAdapters';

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
      const key = getGetVisitedPlaceMarkersQueryKey();
      const cached = queryClient.getQueryState<GetVisitedPlaceMarkersQueryResult>(key);
      if (
        savedAt !== undefined &&
        cached?.data &&
        !cached.isInvalidated &&
        cached.dataUpdatedAt >= savedAt
      ) {
        return toMapStickers(cached.data.data?.places);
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
