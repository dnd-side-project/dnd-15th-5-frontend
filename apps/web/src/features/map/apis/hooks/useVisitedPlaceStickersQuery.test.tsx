import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';

import { useGetVisitedPlaceMarkers } from '@/features/map/apis/queries';
import { getGetVisitedPlaceMarkersQueryKey } from '@/features/map/apis/queryKeys';
import { updateCachedLikeState } from '@/features/map/apis/services/likeMutationCache';
import { trackVisitedPlaceMarkersFetch } from '@/features/map/apis/services/visitedPlaceMarkersFetch';

import { useVisitedPlaceStickersQuery } from './useVisitedPlaceStickersQuery';

import type { ReactNode } from 'react';

const createQueryClient = () => {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: 60_000 } } });
  client.getQueryCache().subscribe(trackVisitedPlaceMarkersFetch);
  return client;
};

const setup = (client = createQueryClient()) => {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return renderHook(useVisitedPlaceStickersQuery, { wrapper });
};

jest.mock('@/features/map/apis/queries', () => ({
  useGetVisitedPlaceMarkers: jest.fn(),
}));

const mockedUseGetVisitedPlaceMarkers = jest.mocked(useGetVisitedPlaceMarkers);

describe('useVisitedPlaceStickersQuery', () => {
  it('응답이 없는 로딩·오류 상태를 0곳으로 바꾸지 않는다', () => {
    mockedUseGetVisitedPlaceMarkers.mockReturnValue({
      data: undefined,
      refetch: jest.fn(),
    } as unknown as ReturnType<typeof useGetVisitedPlaceMarkers>);

    const { result } = setup();

    expect(result.current.monthlyPlaceCount).toBeUndefined();
  });

  it('성공 응답에서 월간 장소 수가 생략되면 빈 결과인 0곳으로 제공한다', () => {
    mockedUseGetVisitedPlaceMarkers.mockReturnValue({
      data: { data: { places: [] } },
      refetch: jest.fn(),
    } as unknown as ReturnType<typeof useGetVisitedPlaceMarkers>);

    const { result } = setup();

    expect(result.current.monthlyPlaceCount).toBe(0);
  });

  it('저장 후 홈 마운트에서 갱신한 데이터를 다시 요청하지 않는다', async () => {
    const client = createQueryClient();
    const queryKey = getGetVisitedPlaceMarkersQueryKey();
    const savedAt = Date.now();
    const queryFn = jest.fn().mockResolvedValue({ data: { places: [] } });
    await client.fetchQuery({ queryKey, queryFn });
    mockedUseGetVisitedPlaceMarkers.mockImplementation(
      () =>
        useQuery({ queryKey, queryFn }) as unknown as ReturnType<typeof useGetVisitedPlaceMarkers>
    );

    const { result } = setup(client);
    await expect(result.current.refetchStickers(savedAt)).resolves.toEqual([]);
    expect(queryFn).toHaveBeenCalledTimes(1);
  });

  it.each(['마운트 전', '조회 중'])(
    '좋아요가 %s 캐시를 바꿔도 저장 이후 조회의 방문 횟수를 반환한다',
    async (likeUpdateTiming) => {
      const client = createQueryClient();
      const queryKey = getGetVisitedPlaceMarkersQueryKey();
      const place = {
        placeId: 1,
        placeName: '기록 장소',
        latitude: 37.5,
        longitude: 127,
        visitCount: 1,
        liked: false,
      };
      const cachedResponse = { data: { places: [place] } };
      await client.fetchQuery({ queryKey, queryFn: async () => cachedResponse });
      const savedAt = Date.now();
      await client.invalidateQueries({ queryKey, refetchType: 'none' });

      let finish!: (value: typeof cachedResponse) => void;
      const queryFn = jest.fn(
        () => new Promise<typeof cachedResponse>((resolve) => (finish = resolve))
      );
      mockedUseGetVisitedPlaceMarkers.mockImplementation(
        () =>
          useQuery({ queryKey, queryFn }) as unknown as ReturnType<typeof useGetVisitedPlaceMarkers>
      );

      if (likeUpdateTiming === '마운트 전')
        updateCachedLikeState(client, place.placeId, () => true);
      const { result } = setup(client);
      if (likeUpdateTiming === '조회 중') {
        expect(queryFn).toHaveBeenCalledTimes(1);
        act(() => updateCachedLikeState(client, place.placeId, () => true));
      }

      const completion = result.current.refetchStickers(savedAt);
      expect(queryFn).toHaveBeenCalledTimes(1);
      await act(async () =>
        finish({ data: { places: [{ ...place, visitCount: 2, liked: true }] } })
      );
      await expect(completion).resolves.toMatchObject([{ visitCount: 2 }]);
      expect(queryFn).toHaveBeenCalledTimes(1);
    }
  );

  it('마커 갱신 실패를 호출자에게 전달한다', async () => {
    const refetch = jest.fn().mockRejectedValue(new Error('갱신 실패'));
    mockedUseGetVisitedPlaceMarkers.mockReturnValue({ refetch } as unknown as ReturnType<
      typeof useGetVisitedPlaceMarkers
    >);

    const { result } = setup();
    await expect(result.current.refetchStickers(10)).rejects.toThrow('갱신 실패');
    expect(refetch).toHaveBeenCalledWith({ cancelRefetch: false, throwOnError: true });
  });
});
