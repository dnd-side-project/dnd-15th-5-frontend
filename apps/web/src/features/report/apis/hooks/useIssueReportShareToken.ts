import { useCallback } from 'react';

import { useIssueShareLink } from '@/features/report/apis/mutations';
import type { YearMonth } from '@/shared/types/yearMonth';
import { formatYearMonth } from '@/shared/utils/yearMonth';

/** 대상 월의 공유 링크를 발급하고 공유 화면에서 사용하는 토큰을 반환합니다. */
export const useIssueReportShareToken = () => {
  const { mutateAsync } = useIssueShareLink();

  return useCallback(
    async (month: YearMonth) => {
      const { data } = await mutateAsync({ params: { yearMonth: formatYearMonth(month) } });
      if (!data?.shareToken) throw new Error('공유 링크를 발급하지 못했습니다');
      return data.shareToken;
    },
    [mutateAsync]
  );
};
