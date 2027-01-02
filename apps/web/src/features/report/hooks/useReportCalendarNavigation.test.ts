import { act, renderHook } from '@testing-library/react';

import { useReportCalendarNavigation } from './useReportCalendarNavigation';

afterEach(() => jest.useRealTimers());

it('월말 다음 주에 허용 날짜가 남아 있으면 마지막 허용 날짜로 이동한다', () => {
  jest.useFakeTimers().setSystemTime(new Date(2026, 11, 26));
  const { result } = renderHook(() => useReportCalendarNavigation());
  act(() => result.current.setView('week'));

  const nextDate = result.current.getNavigationDate(1);
  expect(nextDate).toEqual(new Date(2026, 11, 31));
  act(() => result.current.updateCursor(nextDate));
  expect(result.current.cursor).toEqual(new Date(2026, 11, 31));
  expect(result.current.getNavigationDate(1) > result.current.endMonth).toBe(true);
});
