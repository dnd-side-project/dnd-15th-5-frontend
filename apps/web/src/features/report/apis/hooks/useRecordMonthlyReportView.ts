import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';

import { useMarkAsViewed } from '@/features/report/apis/mutations';
import { getGetBannerQueryKey } from '@/features/report/apis/queryKeys';

/** 실제 표시가 완료된 리포트만 서버에 열람 처리하고 배너 조회를 갱신합니다. */
export const useRecordMonthlyReportView = (reportId: number | undefined) => {
  const queryClient = useQueryClient();
  const lastRequestedReportId = useRef<number | undefined>(undefined);
  const mutation = useMarkAsViewed({
    mutation: {
      retry: 1,
      onSuccess: () =>
        queryClient.invalidateQueries({ queryKey: getGetBannerQueryKey(), exact: true }),
    },
  });
  const { mutate } = mutation;

  useEffect(() => {
    if (reportId === undefined || lastRequestedReportId.current === reportId) return;
    lastRequestedReportId.current = reportId;
    mutate({ reportId });
  }, [mutate, reportId]);

  return mutation;
};
