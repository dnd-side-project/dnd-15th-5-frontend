import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';

import { getMonthlyReport } from '@/features/report/apis/clients';
import { useMonthlyReportViewStore } from '@/features/report/stores/monthlyReportViewStore';

import { useMonthlyReportBanner } from './useMonthlyReportBanner';

import type { PropsWithChildren } from 'react';

jest.mock('@/features/report/apis/clients', () => ({ getMonthlyReport: jest.fn() }));
const mockedGetMonthlyReport = jest.mocked(getMonthlyReport);

const wrapper = () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: PropsWithChildren) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
};

beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date(2026, 9, 5, 12));
  localStorage.clear();
  useMonthlyReportViewStore.setState({ viewedReports: {} });
  mockedGetMonthlyReport
    .mockReset()
    .mockResolvedValue({ data: { reportId: 1, yearMonth: '2026-09' } });
});
afterEach(() => jest.useRealTimers());

it('생성된 지난달 리포트의 월과 링크를 표시하고 열람 후 하단으로 옮긴다', async () => {
  const { result, rerender } = renderHook(
    ({ userId }: { userId: number }) => useMonthlyReportBanner(userId),
    { wrapper: wrapper(), initialProps: { userId: 1 } }
  );
  await waitFor(() => expect(result.current?.placement).toBe('top'));
  expect(result.current).toMatchObject({
    monthLabel: '9월',
    to: '/report/monthly-report?yearMonth=2026-09',
  });
  act(() => useMonthlyReportViewStore.getState().markViewed(1, '2026-09'));
  expect(result.current?.placement).toBe('bottom');
  rerender({ userId: 2 });
  expect(result.current?.placement).toBe('top');
});

it('리포트가 생성되지 않았으면 배너를 표시하지 않는다', async () => {
  mockedGetMonthlyReport.mockResolvedValue({ data: { yearMonth: '2026-09' } });
  const { result } = renderHook(() => useMonthlyReportBanner(1), { wrapper: wrapper() });
  await waitFor(() => expect(mockedGetMonthlyReport).toHaveBeenCalled());
  expect(result.current).toBeUndefined();
});

it('화면을 열어둬도 최소 3일 유지 후 읽은 배너를 하단으로 옮긴다', async () => {
  jest.setSystemTime(new Date(2026, 9, 3, 23, 59, 59));
  useMonthlyReportViewStore.getState().markViewed(1, '2026-09');
  const { result } = renderHook(() => useMonthlyReportBanner(1), { wrapper: wrapper() });
  await waitFor(() => expect(result.current?.placement).toBe('top'));
  act(() => jest.advanceTimersByTime(1000));
  expect(result.current?.placement).toBe('bottom');
});

it('화면을 열어둬도 7일 경과 후 미열람 배너를 하단으로 옮긴다', async () => {
  jest.setSystemTime(new Date(2026, 9, 7, 23, 59, 59));
  const { result } = renderHook(() => useMonthlyReportBanner(1), { wrapper: wrapper() });
  await waitFor(() => expect(result.current?.placement).toBe('top'));
  act(() => jest.advanceTimersByTime(1000));
  expect(result.current?.placement).toBe('bottom');
});

it('월이 바뀌면 새 대상 월의 리포트를 조회한다', async () => {
  jest.setSystemTime(new Date(2026, 9, 31, 23, 59, 59));
  mockedGetMonthlyReport.mockImplementation(async ({ yearMonth }) => ({
    data: { reportId: 1, yearMonth },
  }));
  const { result } = renderHook(() => useMonthlyReportBanner(1), { wrapper: wrapper() });
  await waitFor(() => expect(result.current?.monthLabel).toBe('9월'));
  act(() => jest.advanceTimersByTime(1000));
  await waitFor(() => expect(result.current?.monthLabel).toBe('10월'));
  expect(result.current?.placement).toBe('top');
});
