import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { renderHook } from '@testing-library/react';

import { useGetVisitedPlaceMarkers } from '@/features/map/apis/queries';
import { getGetVisitedPlaceMarkersQueryKey } from '@/features/map/apis/queryKeys';

import { useVisitedPlaceStickersQuery } from './useVisitedPlaceStickersQuery';

import type { ReactNode } from 'react';

const setup = (client = new QueryClient()) => {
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
    const client = new QueryClient();
    const refetch = jest.fn();
    client.setQueryData(
      getGetVisitedPlaceMarkersQueryKey(),
      { data: { places: [] } },
      { updatedAt: 11 }
    );
    mockedUseGetVisitedPlaceMarkers.mockReturnValue({ refetch } as unknown as ReturnType<
      typeof useGetVisitedPlaceMarkers
    >);

    const { result } = setup(client);
    await expect(result.current.refetchStickers(10)).resolves.toEqual([]);
    expect(refetch).not.toHaveBeenCalled();
  });

  it('홈 마운트에서 진행 중인 마커 조회를 저장 완료 처리와 공유한다', async () => {
    const client = new QueryClient();
    const queryKey = getGetVisitedPlaceMarkersQueryKey();
    const payload = { data: { places: [] } };
    client.setQueryData(queryKey, payload, { updatedAt: 1 });
    let finish!: (value: typeof payload) => void;
    const queryFn = jest.fn(
      () =>
        new Promise<typeof payload>((resolve) => {
          finish = resolve;
        })
    );
    mockedUseGetVisitedPlaceMarkers.mockImplementation(
      () =>
        useQuery({ queryKey, queryFn }) as unknown as ReturnType<typeof useGetVisitedPlaceMarkers>
    );

    const { result } = setup(client);
    const completion = result.current.refetchStickers(2);
    expect(queryFn).toHaveBeenCalledTimes(1);
    finish(payload);
    await expect(completion).resolves.toEqual([]);
    expect(queryFn).toHaveBeenCalledTimes(1);
  });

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
