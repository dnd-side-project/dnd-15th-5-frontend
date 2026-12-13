import { renderHook } from '@testing-library/react';

import { useMonthlyReportQuery } from './useMonthlyReportQuery';

const mockUseGetMonthlyReport = jest.fn();

jest.mock('@/features/report/apis/queries', () => ({
  useGetMonthlyReport: (...arguments_: unknown[]) => mockUseGetMonthlyReport(...arguments_),
}));

describe('useMonthlyReportQuery', () => {
  it.each([
    [404, false],
    [500, true],
  ])('응답 상태가 %i일 때 화면 조회 오류는 %s이다', (status, hasReportError) => {
    mockUseGetMonthlyReport.mockReturnValue({
      isError: true,
      error: { isAxiosError: true, response: { status } },
    });

    const { result } = renderHook(() => useMonthlyReportQuery({ month: 7, year: 2026 }));

    expect(result.current.hasReportError).toBe(hasReportError);
  });
});
