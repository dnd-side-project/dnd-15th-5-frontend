import { NATIVE_ANALYTICS_VISIBILITY_EVENT } from '@chapchap/shared/analytics';
import { useEffect, useRef, useState } from 'react';

import { useGetPastRecordsStatus } from '@/features/record/apis/queries';
import { getGetPastRecordsStatusQueryKey } from '@/features/record/apis/queryKeys';
import { ANALYTICS_EVENTS, trackEvent } from '@/shared/lib/analytics';
import { isAnalyticsCollectionEnabled } from '@/shared/lib/analytics/core/collectionPolicy';
import { useAuthStore } from '@/shared/stores/authStore';

const KOREA_OFFSET_MS = 9 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const getKoreanDate = () => new Date(Date.now() + KOREA_OFFSET_MS).toISOString().slice(0, 10);

type AnalyticsRecordEligibilityProps = { userId: number; enabled?: boolean };

/** 식별 완료된 방문자의 과거 기록 보유 여부를 확인한다. 이 이벤트 자체는 활성 행동으로 세지 않는다. */
export default function AnalyticsRecordEligibility({
  userId,
  enabled: accountReady = true,
}: AnalyticsRecordEligibilityProps) {
  const [date, setDate] = useState(getKoreanDate);
  const [visible, setVisible] = useState(() => document.visibilityState !== 'hidden');
  const sent = useRef<string | null>(null);
  const nativeVisible = useRef(true);
  const token = useAuthStore((state) => state.accessToken);
  const enabled = accountReady && isAnalyticsCollectionEnabled() && visible;
  const query = useGetPastRecordsStatus({
    query: {
      queryKey: [...getGetPastRecordsStatusQueryKey(), userId, date],
      enabled,
      staleTime: 0,
      retry: 1,
      refetchOnWindowFocus: 'always',
    },
  });

  useEffect(() => {
    const synchronize = () => {
      setDate(getKoreanDate());
      setVisible(nativeVisible.current && document.visibilityState !== 'hidden');
    };
    const onNativeVisibility = (event: Event) => {
      if (!(event instanceof CustomEvent) || typeof event.detail !== 'boolean') return;
      nativeVisible.current = event.detail;
      synchronize();
    };
    // NOTE: 당일 기록도 다음 날에는 과거 기록이 되므로 열린 화면에서도 한국 시간 자정에 재조회한다.
    const nextMidnight = DAY_MS - ((Date.now() + KOREA_OFFSET_MS) % DAY_MS);
    const timer = window.setTimeout(synchronize, nextMidnight + 1);
    window.addEventListener('focus', synchronize);
    document.addEventListener('visibilitychange', synchronize);
    window.addEventListener(NATIVE_ANALYTICS_VISIBILITY_EVENT, onNativeVisibility);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('focus', synchronize);
      document.removeEventListener('visibilitychange', synchronize);
      window.removeEventListener(NATIVE_ANALYTICS_VISIBILITY_EVENT, onNativeVisibility);
    };
  }, [date]);

  useEffect(() => {
    const auth = useAuthStore.getState();
    const hasPastRecord = query.data?.data?.hasPastRecords;
    if (
      !enabled ||
      !auth.isAuthenticated ||
      auth.accessToken !== token ||
      !query.isSuccess ||
      query.isFetching ||
      date !== getKoreanDate() ||
      typeof hasPastRecord !== 'boolean'
    )
      return;
    const key = `${date}:${hasPastRecord}`;
    if (sent.current === key) return;
    trackEvent(ANALYTICS_EVENTS.recordEligibilityChecked, {
      eligibility_date: date,
      has_past_record: hasPastRecord,
    });
    sent.current = key;
  }, [date, enabled, query.data, query.isFetching, query.isSuccess, token]);

  return null;
}
