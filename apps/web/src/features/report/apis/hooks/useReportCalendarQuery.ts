import { useGetCalendar } from '@/features/report/apis/queries';
import { formatCalendarDate, mapReportCalendar } from '@/features/report/utils/reportCalendar';
import { formatYearMonth, getCurrentMonth } from '@/shared/utils/yearMonth';

/** 선택한 월 또는 기준일이 속한 주의 소비 기록을 조회합니다. */
export const useReportCalendarQuery = (cursor: Date, view: 'month' | 'week') => {
  const weekStart = new Date(
    cursor.getFullYear(),
    cursor.getMonth(),
    cursor.getDate() - cursor.getDay()
  );

  return useGetCalendar(
    {
      yearMonth: formatYearMonth(getCurrentMonth(view === 'week' ? weekStart : cursor)),
      ...(view === 'week' ? { weekAnchor: formatCalendarDate(weekStart) } : {}),
    },
    { query: { select: ({ data }) => mapReportCalendar(data) } }
  );
};
