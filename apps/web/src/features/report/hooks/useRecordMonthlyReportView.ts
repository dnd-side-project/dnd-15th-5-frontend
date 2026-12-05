import { useEffect } from 'react';

import { useMonthlyReportViewStore } from '@/features/report/stores/monthlyReportViewStore';
import type { YearMonth } from '@/shared/types/yearMonth';
import { formatYearMonth } from '@/shared/utils/yearMonth';

/** 상세 내용이 정상적으로 준비된 월만 열람 처리합니다. */
export const useRecordMonthlyReportView = (
  userId: number | undefined,
  month: YearMonth | undefined
) => {
  const markViewed = useMonthlyReportViewStore((state) => state.markViewed);
  const yearMonth = month ? formatYearMonth(month) : undefined;
  useEffect(() => {
    if (userId !== undefined && yearMonth) markViewed(userId, yearMonth);
  }, [markViewed, userId, yearMonth]);
};
