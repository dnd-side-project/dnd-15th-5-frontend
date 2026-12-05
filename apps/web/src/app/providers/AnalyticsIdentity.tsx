import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';

import { useGetMyAccount } from '@/features/my-page/apis/queries';
import { getGetMyAccountQueryKey } from '@/features/my-page/apis/queryKeys';
import { getGetPastRecordsStatusQueryKey } from '@/features/record/apis/queryKeys';
import { getGetMonthlyReportQueryKey } from '@/features/report/apis/queryKeys';
import {
  ANALYTICS_EVENTS,
  identifyUser,
  resetUser,
  setUserProperties,
  trackEvent,
} from '@/shared/lib/analytics';
import { recordAnalytics } from '@/shared/lib/analytics/record/recordAnalytics';
import { useAuthStore } from '@/shared/stores/authStore';

import AnalyticsRecordEligibility from './AnalyticsRecordEligibility';

/** 서버 계정을 식별한 뒤 인증 이벤트와 확인된 사용자 속성을 연결한다. */
export default function AnalyticsIdentity() {
  const queryClient = useQueryClient();
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const authentication = useAuthStore((state) => state.analyticsAuthentication);
  const lastIdentityRef = useRef<number | null>(null);
  const hasReportRef = useRef(false);
  const [identifiedUserId, setIdentifiedUserId] = useState<number | null>(null);
  const accountQuery = useGetMyAccount({ query: { enabled: isAuthenticated } });
  const userId = accountQuery.data?.data?.userId;
  const validUserId = typeof userId === 'number' && Number.isSafeInteger(userId) && userId > 0;

  useEffect(() => {
    // NOTE: React가 로그아웃→로그인을 한 번에 렌더링해도 이전 계정의 식별자를 즉시 지운다.
    const clearIdentity = () => {
      recordAnalytics({ operation: 'abandon' });
      resetUser();
      lastIdentityRef.current = null;
      setIdentifiedUserId(null);
      hasReportRef.current = false;
      queryClient.removeQueries({ queryKey: getGetMyAccountQueryKey() });
      queryClient.removeQueries({ queryKey: getGetMonthlyReportQueryKey() });
      queryClient.removeQueries({ queryKey: getGetPastRecordsStatusQueryKey() });
    };
    if (!useAuthStore.getState().isAuthenticated) {
      queryClient.removeQueries({ queryKey: getGetPastRecordsStatusQueryKey() });
      queryClient.removeQueries({ queryKey: getGetMyAccountQueryKey() });
      queryClient.removeQueries({ queryKey: getGetMonthlyReportQueryKey() });
    }
    return useAuthStore.subscribe((state, previous) => {
      if (previous.isAuthenticated && !state.isAuthenticated) clearIdentity();
    });
  }, [queryClient]);

  useEffect(() => {
    if (!isAuthenticated || accountQuery.isFetching || accountQuery.isError || !validUserId) return;
    if (lastIdentityRef.current !== userId) {
      if (lastIdentityRef.current !== null) {
        recordAnalytics({ operation: 'abandon' });
        resetUser();
        lastIdentityRef.current = null;
        hasReportRef.current = false;
        queryClient.removeQueries({ queryKey: getGetMonthlyReportQueryKey() });
        queryClient.removeQueries({ queryKey: getGetPastRecordsStatusQueryKey() });
      }
      identifyUser(userId);
      // NOTE: 자식의 조회·전송은 identify 호출을 마친 다음 렌더부터 시작한다.
      setIdentifiedUserId(userId);
      lastIdentityRef.current = userId;
      hasReportRef.current = false;
    }
    if (authentication) {
      // NOTE: 인증 복원·토큰 갱신에서는 이벤트를 만들지 않는다.
      useAuthStore.getState().setAnalyticsAuthentication(null);
      if (authentication.type === 'signup') {
        setUserProperties({
          has_report: false,
          ...(authentication.signupDate ? { signup_date: authentication.signupDate } : {}),
        });
        trackEvent(ANALYTICS_EVENTS.signupCompleted);
      } else trackEvent(ANALYTICS_EVENTS.login);
    }
  }, [
    accountQuery.isFetching,
    accountQuery.isError,
    authentication,
    isAuthenticated,
    queryClient,
    userId,
    validUserId,
  ]);

  useEffect(() => {
    if (!isAuthenticated || accountQuery.isFetching || accountQuery.isError || !validUserId) return;
    const cache = queryClient.getQueryCache();
    const synchronizeReport = () => {
      if (hasReportRef.current || lastIdentityRef.current !== userId) return;
      const hasReport = cache.findAll({ queryKey: getGetMonthlyReportQueryKey() }).some((query) => {
        const response = query.state.data as { data?: { reportId?: unknown } } | undefined;
        const reportId = response?.data?.reportId;
        return typeof reportId === 'number' && Number.isSafeInteger(reportId) && reportId > 0;
      });
      if (hasReport) {
        setUserProperties({ has_report: true });
        hasReportRef.current = true;
      }
    };
    synchronizeReport();
    return cache.subscribe(synchronizeReport);
  }, [
    accountQuery.isFetching,
    accountQuery.isError,
    isAuthenticated,
    queryClient,
    userId,
    validUserId,
  ]);
  // NOTE: 같은 계정의 재조회·일시 오류 중에는 sent ref를 보존하고 조회·전송만 중지한다.
  return isAuthenticated && validUserId && identifiedUserId === userId ? (
    <AnalyticsRecordEligibility
      key={userId}
      userId={userId}
      enabled={!accountQuery.isFetching && !accountQuery.isError}
    />
  ) : null;
}
