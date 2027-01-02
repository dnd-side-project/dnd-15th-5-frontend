import { useState } from 'react';

import type { ReportCalendarView } from '@/features/report/types';

/** 주·월 이동을 관리하며 마지막 허용 월의 남은 주까지 탐색할 수 있습니다. */
export const useReportCalendarNavigation = () => {
  const [today] = useState(() => new Date());
  const [cursor, setCursor] = useState(today);
  const [calendarMonth, setCalendarMonth] = useState(today);
  const [view, setViewState] = useState<ReportCalendarView>('month');
  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const endMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0);
  const getNavigationDate = (direction: number) => {
    if (view === 'month') return new Date(year, month + direction, 1);

    const candidate = new Date(year, month, cursor.getDate() + direction * 7);
    const weekStart = new Date(candidate);
    weekStart.setDate(candidate.getDate() - candidate.getDay());

    // 마지막 주에 허용 날짜가 남아 있으면 그 주의 마지막 허용 날짜로 이동한다.
    if (candidate > endMonth && weekStart <= endMonth) return endMonth;
    return candidate;
  };
  const updateCursor = (date: Date) => {
    if (date > endMonth) return;
    setCursor(date);
    const weekStart = new Date(year, month, cursor.getDate() - cursor.getDay());
    const nextWeekStart = new Date(
      weekStart.getFullYear(),
      weekStart.getMonth(),
      weekStart.getDate() + 7
    );
    if (view === 'month' || date < weekStart || date >= nextWeekStart) setCalendarMonth(date);
  };
  const handleMonthChange = (date: Date) => {
    setCalendarMonth(date);
    if (view === 'month') updateCursor(date);
  };
  const setView = (nextView: ReportCalendarView) => {
    setViewState(nextView);
    setCalendarMonth(cursor);
  };

  return {
    today,
    cursor,
    calendarMonth,
    view,
    setView,
    year,
    month,
    endMonth,
    getNavigationDate,
    updateCursor,
    handleMonthChange,
  };
};
