import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';

import { getBanner } from '@/features/report/apis/clients';

import { useMonthlyReportBanner } from './useMonthlyReportBanner';

import type { PropsWithChildren } from 'react';

jest.mock('@/features/report/apis/clients', () => ({ getBanner: jest.fn() }));
const mockedGetBanner = jest.mocked(getBanner);

const setup = () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: PropsWithChildren) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { client, wrapper };
};

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date('2026-12-08T15:00:00+09:00'));
  mockedGetBanner.mockReset().mockResolvedValue({
    data: {
      previousMonthReport: {
        reportId: 23,
        yearMonth: '2026-11',
        generatedAt: '2026-12-05T15:30:00+09:00',
        isViewed: true,
      },
      latestAvailableYearMonth: '2026-11',
    },
  });
});
afterEach(() => jest.useRealTimers());

it('서버의 실제 생성일을 사용해 읽은 리포트도 최소 72시간은 상단에 유지한다', async () => {
  const { result } = renderHook(() => useMonthlyReportBanner(), setup());
  await waitFor(() => expect(result.current?.placement).toBe('top'));
  expect(result.current).toMatchObject({
    monthLabel: '11월',
    to: '/report/monthly-report?yearMonth=2026-11',
  });
  act(() => jest.advanceTimersByTime(30 * 60 * 1000));
  expect(result.current?.placement).toBe('bottom');
});

it('미열람 리포트도 생성 후 168시간이 지나면 하단으로 옮긴다', async () => {
  jest.setSystemTime(new Date('2026-12-12T15:29:59+09:00'));
  mockedGetBanner.mockResolvedValue({
    data: {
      previousMonthReport: {
        reportId: 23,
        yearMonth: '2026-11',
        generatedAt: '2026-12-05T15:30:00+09:00',
        isViewed: false,
      },
    },
  });
  const { result } = renderHook(() => useMonthlyReportBanner(), setup());
  await waitFor(() => expect(result.current?.placement).toBe('top'));
  act(() => jest.advanceTimersByTime(1000));
  expect(result.current?.placement).toBe('bottom');
});

it('지난달이 없지만 이전 리포트가 있으면 하단에 진입점을 제공한다', async () => {
  mockedGetBanner.mockResolvedValue({
    data: { previousMonthReport: null, latestAvailableYearMonth: '2026-10' },
  } as never);
  const { result } = renderHook(() => useMonthlyReportBanner(), setup());
  await waitFor(() => expect(result.current?.monthLabel).toBe('10월'));
  expect(result.current?.placement).toBe('bottom');
  expect(result.current?.to).toContain('yearMonth=2026-10');
});

it('배너 조회 실패는 생성된 리포트가 있는 것으로 취급하지 않는다', async () => {
  mockedGetBanner.mockRejectedValue(new Error('조회 실패'));
  const { client, wrapper } = setup();
  const { result } = renderHook(() => useMonthlyReportBanner(), { wrapper });
  await waitFor(() => expect(client.getQueryState(['/v1/reports/banner'])?.status).toBe('error'));
  expect(result.current).toBeUndefined();
});

it('월이 바뀌면 배너를 다시 조회해 새로운 서버 응답을 반영한다', async () => {
  jest.setSystemTime(new Date(2026, 11, 31, 23, 59, 59));
  mockedGetBanner
    .mockResolvedValueOnce({ data: { latestAvailableYearMonth: '2026-11' } })
    .mockResolvedValue({ data: { latestAvailableYearMonth: '2026-12' } });
  const { result } = renderHook(() => useMonthlyReportBanner(), setup());
  await waitFor(() => expect(result.current?.monthLabel).toBe('11월'));
  act(() => jest.advanceTimersByTime(1000));
  await waitFor(() => expect(result.current?.monthLabel).toBe('12월'));
});
