import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { StrictMode } from 'react';

import { getBanner, getMonthlyReport, markAsViewed } from '@/features/report/apis/clients';
import { getGetMonthlyReportQueryOptions } from '@/features/report/apis/queries';

import { useMonthlyReportBanner } from './useMonthlyReportBanner';
import { useRecordMonthlyReportView } from './useRecordMonthlyReportView';

import type { PropsWithChildren } from 'react';

jest.mock('@/features/report/apis/clients', () => ({
  getBanner: jest.fn(),
  getMonthlyReport: jest.fn(),
  markAsViewed: jest.fn(),
}));
const mockedGetBanner = jest.mocked(getBanner);
const mockedGetMonthlyReport = jest.mocked(getMonthlyReport);
const mockedMarkAsViewed = jest.mocked(markAsViewed);

const setup = () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: PropsWithChildren) => (
    <QueryClientProvider client={client}>
      <StrictMode>{children}</StrictMode>
    </QueryClientProvider>
  );
  return { client, wrapper };
};

beforeEach(() => {
  jest.resetAllMocks();
  mockedMarkAsViewed.mockResolvedValue({});
  mockedGetMonthlyReport.mockResolvedValue({ data: { reportId: 23, yearMonth: '2026-11' } });
});

it('미리 불러오기는 열람 처리하지 않고 실제 표시된 리포트만 서버에 전송한다', async () => {
  const { client, wrapper } = setup();
  await client.fetchQuery(getGetMonthlyReportQueryOptions({ yearMonth: '2026-11' }));
  const { result, rerender } = renderHook(
    ({ reportId }: { reportId?: number }) => useRecordMonthlyReportView(reportId),
    { wrapper, initialProps: { reportId: undefined } as { reportId?: number } }
  );
  expect(mockedMarkAsViewed).not.toHaveBeenCalled();
  rerender({ reportId: 23 });
  await waitFor(() => expect(result.current.isSuccess).toBe(true));
  expect(mockedMarkAsViewed).toHaveBeenCalledWith(23, undefined);
  rerender({ reportId: 23 });
  expect(mockedMarkAsViewed).toHaveBeenCalledTimes(1);
  rerender({ reportId: 24 });
  await waitFor(() => expect(mockedMarkAsViewed).toHaveBeenCalledWith(24, undefined));
});

it('열람 성공 시 배너를 다시 조회해 서버의 읽음 상태를 반영한다', async () => {
  let viewed = false;
  mockedMarkAsViewed.mockImplementation(async () => {
    viewed = true;
    return {};
  });
  mockedGetBanner.mockImplementation(async () => ({
    data: {
      previousMonthReport: {
        reportId: 23,
        yearMonth: '2026-11',
        generatedAt: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000).toISOString(),
        isViewed: viewed,
      },
    },
  }));
  const { result, rerender } = renderHook(
    ({ reportId }: { reportId?: number }) => {
      const banner = useMonthlyReportBanner();
      const mutation = useRecordMonthlyReportView(reportId);
      return { banner, mutation };
    },
    { ...setup(), initialProps: { reportId: undefined } as { reportId?: number } }
  );
  await waitFor(() => expect(result.current.banner?.placement).toBe('top'));
  rerender({ reportId: 23 });
  await waitFor(() => expect(result.current.banner?.placement).toBe('bottom'));
  expect(mockedGetBanner.mock.calls.length).toBeGreaterThan(1);
});

it('열람 요청이 일시적으로 실패하면 재시도한다', async () => {
  mockedMarkAsViewed.mockRejectedValueOnce(new Error('일시적 오류')).mockResolvedValue({});
  const { result } = renderHook(() => useRecordMonthlyReportView(23), setup());
  await waitFor(() => expect(result.current.isSuccess).toBe(true), { timeout: 3000 });
  expect(mockedMarkAsViewed).toHaveBeenCalledTimes(2);
});
