import { useEffect, useState } from 'react';

import { useGetMonthlyReport } from '@/features/report/apis/queries';
import {
  getMonthlyReportViewKey,
  useMonthlyReportViewStore,
} from '@/features/report/stores/monthlyReportViewStore';
import {
  getMonthlyReportBannerPlacement,
  getNextMonthlyReportBannerUpdate,
} from '@/features/report/utils/monthlyReportBanner';
import { ROUTE_PATHS } from '@/shared/constants/routePaths';
import { YEAR_MONTH_SEARCH_PARAM } from '@/shared/constants/searchParams';
import { addMonth, formatYearMonth, getCurrentMonth } from '@/shared/utils/yearMonth';

/** 지난달 리포트의 생성 여부를 확인하고 배너 위치와 링크를 반환합니다. */
export const useMonthlyReportBanner = (userId: number | undefined) => {
  const [now, setNow] = useState(() => new Date());
  const month = addMonth(getCurrentMonth(now), -1);
  const yearMonth = formatYearMonth(month);
  const hasViewed = useMonthlyReportViewStore(
    (state) =>
      userId !== undefined &&
      Boolean(state.viewedReports[getMonthlyReportViewKey(userId, yearMonth)])
  );
  const { data, isError } = useGetMonthlyReport(
    { yearMonth },
    { query: { enabled: userId !== undefined, staleTime: 60 * 1000 } }
  );

  useEffect(() => {
    const update = () => setNow(new Date());
    const timeout = window.setTimeout(update, getNextMonthlyReportBannerUpdate(now));
    window.addEventListener('focus', update);
    document.addEventListener('visibilitychange', update);
    return () => {
      window.clearTimeout(timeout);
      window.removeEventListener('focus', update);
      document.removeEventListener('visibilitychange', update);
    };
  }, [now]);

  if (userId === undefined || data?.data?.reportId == null || (isError && !data)) return undefined;
  return {
    monthLabel: `${month.month}월`,
    placement: getMonthlyReportBannerPlacement(month, hasViewed, now),
    to: `${ROUTE_PATHS.monthlyReport}?${YEAR_MONTH_SEARCH_PARAM}=${yearMonth}`,
  };
};
