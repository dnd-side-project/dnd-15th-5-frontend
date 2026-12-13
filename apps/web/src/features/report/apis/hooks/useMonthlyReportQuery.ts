import { keepPreviousData } from '@tanstack/react-query';
import { isAxiosError } from 'axios';

import { MONTHLY_REPORT_QUERY_CACHE_OPTIONS } from '@/features/report/apis/cacheOptions';
import { useGetMonthlyReport } from '@/features/report/apis/queries';
import { mapMonthlyReportResponse } from '@/features/report/utils/monthlyReport';
import type { YearMonth } from '@/shared/types/yearMonth';
import { formatYearMonth } from '@/shared/utils/yearMonth';

/** 선택한 연월의 월간 리포트를 조회하고 상세 화면 표시 모델로 변환합니다. */
export const useMonthlyReportQuery = (month: YearMonth) => {
  const { data, error, isError, isPending, isPlaceholderData, refetch } = useGetMonthlyReport(
    { yearMonth: formatYearMonth(month) },
    {
      query: {
        ...MONTHLY_REPORT_QUERY_CACHE_OPTIONS,
        placeholderData: keepPreviousData,
        select: ({ data }) => mapMonthlyReportResponse(data, month),
      },
    }
  );

  const isReportMissing = isAxiosError(error) && error.response?.status === 404;

  return {
    data,
    hasReportError: isError && !isReportMissing,
    isPending,
    isPlaceholderData,
    refetch,
  };
};
