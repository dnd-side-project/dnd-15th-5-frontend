import { createRecordSessionId } from '@chapchap/shared/analytics';
import { useEffect, useRef } from 'react';

import {
  recordAnalytics,
  setRecordAnalyticsActive,
  startRecordAnalytics,
} from '@/shared/lib/analytics/record/recordAnalytics';

/** 생성 페이지의 중첩 검색과 StrictMode 재실행에서도 동일 기록 세션을 유지한다. */
export const useRecordAnalyticsSession = () => {
  const id = useRef(createRecordSessionId());
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    const sessionId = id.current;
    const updateActivity = () => setRecordAnalyticsActive(document.visibilityState !== 'hidden');
    updateActivity();
    startRecordAnalytics(sessionId);
    document.addEventListener('visibilitychange', updateActivity);
    return () => {
      mounted.current = false;
      document.removeEventListener('visibilitychange', updateActivity);
      // NOTE: 경로 이탈·강제 종료는 직접 취소로 집계하지 않는다.
      queueMicrotask(() => {
        if (!mounted.current) recordAnalytics({ operation: 'abandon' }, sessionId);
      });
    };
  }, []);
};
