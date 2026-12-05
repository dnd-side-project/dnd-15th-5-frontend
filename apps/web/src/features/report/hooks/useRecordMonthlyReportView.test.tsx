import { renderHook } from '@testing-library/react';

import { useMonthlyReportViewStore } from '@/features/report/stores/monthlyReportViewStore';
import type { YearMonth } from '@/shared/types/yearMonth';

import { useRecordMonthlyReportView } from './useRecordMonthlyReportView';

beforeEach(() => {
  localStorage.clear();
  useMonthlyReportViewStore.setState({ viewedReports: {} });
});

it('조회 중이거나 미생성인 월은 열람 처리하지 않고 정상 표시된 월만 저장한다', () => {
  const { rerender } = renderHook(
    ({ userId, month }: { userId?: number; month?: YearMonth }) =>
      useRecordMonthlyReportView(userId, month),
    { initialProps: { userId: 1, month: undefined } as { userId?: number; month?: YearMonth } }
  );
  expect(useMonthlyReportViewStore.getState().viewedReports).toEqual({});
  rerender({ userId: undefined, month: { year: 2026, month: 9 } });
  expect(useMonthlyReportViewStore.getState().viewedReports).toEqual({});
  rerender({ userId: 1, month: { year: 2026, month: 9 } });
  expect(useMonthlyReportViewStore.getState().viewedReports).toEqual({ '1:2026-09': true });
  rerender({ userId: 2, month: { year: 2026, month: 8 } });
  expect(useMonthlyReportViewStore.getState().viewedReports).toEqual({
    '1:2026-09': true,
    '2:2026-08': true,
  });
  const persisted = JSON.parse(localStorage.getItem('chapchap-monthly-report-views')!);
  expect(persisted.state.viewedReports).toEqual({ '1:2026-09': true, '2:2026-08': true });
});
