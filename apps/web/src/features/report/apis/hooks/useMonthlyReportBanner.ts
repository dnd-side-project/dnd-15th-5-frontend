import { useEffect, useState } from 'react';

import { useGetBanner } from '@/features/report/apis/queries';
import {
  getNextMonthlyReportBannerUpdate,
  mapMonthlyReportBanner,
} from '@/features/report/utils/monthlyReportBanner';

/** 배너 전용 API의 생성 시각·열람 여부와 이전 리포트 유무를 화면에 반영합니다. */
export const useMonthlyReportBanner = () => {
  const [now, setNow] = useState(() => new Date());
  const { data, refetch } = useGetBanner({
    query: { staleTime: 60 * 1000, refetchOnWindowFocus: true },
  });
  const generatedAt = data?.data?.previousMonthReport?.generatedAt;

  useEffect(() => {
    const update = () => setNow(new Date());
    const timeout = window.setTimeout(
      () => {
        update();
        void refetch();
      },
      getNextMonthlyReportBannerUpdate(generatedAt, now)
    );
    window.addEventListener('focus', update);
    document.addEventListener('visibilitychange', update);
    return () => {
      window.clearTimeout(timeout);
      window.removeEventListener('focus', update);
      document.removeEventListener('visibilitychange', update);
    };
  }, [generatedAt, now, refetch]);

  return mapMonthlyReportBanner(data?.data, now);
};
