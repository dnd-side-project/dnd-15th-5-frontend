import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';

import { getCalendar } from '@/features/report/apis/clients';

import { useReportCalendarQuery } from './useReportCalendarQuery';

import type { PropsWithChildren } from 'react';

jest.mock('@/features/report/apis/clients', () => ({ getCalendar: jest.fn() }));
const mockedGetCalendar = jest.mocked(getCalendar);

const setup = () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: PropsWithChildren) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
};

describe('useReportCalendarQuery', () => {
  beforeEach(() => mockedGetCalendar.mockReset());

  it('월·주 전환과 다른 월 이동 시 조회 범위를 바꾼다', async () => {
    mockedGetCalendar.mockResolvedValue({
      data: {
        days: [{ date: '2026-08-31', records: [{ consumptionId: 1, placeName: '실제 가게' }] }],
      },
    });
    const { result, rerender } = renderHook(
      ({ cursor, view }: { cursor: Date; view: 'month' | 'week' }) =>
        useReportCalendarQuery(cursor, view),
      {
        wrapper: setup(),
        initialProps: { cursor: new Date(2026, 7, 31), view: 'month' },
      }
    );
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(mockedGetCalendar).toHaveBeenLastCalledWith(
      { yearMonth: '2026-08' },
      undefined,
      expect.any(AbortSignal)
    );
    expect(result.current.data?.get('2026-08-31')?.[0].shopName).toBe('실제 가게');
    rerender({ cursor: new Date(2026, 7, 31), view: 'week' });
    await waitFor(() =>
      expect(mockedGetCalendar).toHaveBeenLastCalledWith(
        { yearMonth: '2026-08', weekAnchor: '2026-08-30' },
        undefined,
        expect.any(AbortSignal)
      )
    );
    rerender({ cursor: new Date(2026, 8, 1), view: 'week' });
    expect(mockedGetCalendar).toHaveBeenCalledTimes(2);
    expect(result.current.isSuccess).toBe(true);
    rerender({ cursor: new Date(2026, 8, 7), view: 'week' });
    await waitFor(() =>
      expect(mockedGetCalendar).toHaveBeenLastCalledWith(
        { yearMonth: '2026-09', weekAnchor: '2026-09-06' },
        undefined,
        expect.any(AbortSignal)
      )
    );
  });

  it('빈 응답을 빈 날짜 목록으로 처리한다', async () => {
    mockedGetCalendar.mockResolvedValue({ data: {} });
    const { result } = renderHook(() => useReportCalendarQuery(new Date(2026, 7, 1), 'month'), {
      wrapper: setup(),
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.size).toBe(0);
  });

  it('조회 실패 후 다시 요청할 수 있다', async () => {
    mockedGetCalendar
      .mockRejectedValueOnce(new Error('조회 실패'))
      .mockResolvedValue({ data: { days: [] } });
    const { result } = renderHook(() => useReportCalendarQuery(new Date(2026, 7, 1), 'month'), {
      wrapper: setup(),
    });
    await waitFor(() => expect(result.current.isError).toBe(true));
    await result.current.refetch();
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
  });
});
