import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, waitFor } from '@testing-library/react';

import { useGetMyAccount } from '@/features/my-page/apis/queries';
import { getGetMyAccountQueryKey } from '@/features/my-page/apis/queryKeys';
import { getPastRecordsStatus } from '@/features/record/apis/clients';
import { getGetPastRecordsStatusQueryKey } from '@/features/record/apis/queryKeys';
import { getGetMonthlyReportQueryKey } from '@/features/report/apis/queryKeys';
import {
  ANALYTICS_EVENTS,
  identifyUser,
  resetUser,
  setUserProperties,
  trackEvent,
} from '@/shared/lib/analytics';
import { isAnalyticsCollectionEnabled } from '@/shared/lib/analytics/core/collectionPolicy';
import { useAuthStore } from '@/shared/stores/authStore';

import AnalyticsIdentity from './AnalyticsIdentity';

jest.mock('@/features/my-page/apis/queries', () => ({ useGetMyAccount: jest.fn() }));
jest.mock('@/features/record/apis/clients', () => ({ getPastRecordsStatus: jest.fn() }));
jest.mock('@/shared/lib/analytics/core/collectionPolicy');
jest.mock('@/shared/lib/analytics', () => ({
  ...jest.requireActual('@/shared/lib/analytics'),
  trackEvent: jest.fn(),
  setUserProperties: jest.fn(),
  identifyUser: jest.fn(),
  resetUser: jest.fn(),
}));

const mockUseGetMyAccount = jest.mocked(useGetMyAccount);
const mockIdentifyAnalyticsUser = jest.mocked(identifyUser);
const mockResetAnalyticsUser = jest.mocked(resetUser);

describe('<AnalyticsIdentity />', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(isAnalyticsCollectionEnabled).mockReturnValue(false);
    jest.mocked(getPastRecordsStatus).mockResolvedValue({ data: { hasPastRecords: true } });
    useAuthStore.setState({
      analyticsAuthentication: null,
      accessToken: 'access-token',
      isAuthenticated: true,
      isInitialized: true,
    });
    mockUseGetMyAccount.mockReturnValue({
      data: { data: { userId: 123 } },
      isFetching: false,
    } as ReturnType<typeof useGetMyAccount>);
  });

  it('같은 계정 재조회와 일시 오류 후에도 보유 확인 이벤트를 중복 전송하지 않는다', async () => {
    jest.mocked(isAnalyticsCollectionEnabled).mockReturnValue(true);
    const client = new QueryClient({ defaultOptions: { queries: { gcTime: 0 } } });
    const tree = () => (
      <QueryClientProvider client={client}>
        <AnalyticsIdentity />
      </QueryClientProvider>
    );
    const { rerender } = render(tree());
    await waitFor(() => expect(trackEvent).toHaveBeenCalledTimes(1));
    const account = (isFetching: boolean, isError = false) =>
      ({
        data: { data: { userId: 123 } },
        isFetching,
        isError,
      }) as ReturnType<typeof useGetMyAccount>;

    for (const state of [account(true), account(false, true), account(false)]) {
      mockUseGetMyAccount.mockReturnValue(state);
      rerender(tree());
    }
    await waitFor(() => expect(client.isFetching()).toBe(0));
    expect(trackEvent).toHaveBeenCalledTimes(1);
    expect(trackEvent).toHaveBeenCalledWith(
      ANALYTICS_EVENTS.recordEligibilityChecked,
      expect.objectContaining({ has_past_record: true })
    );

    // NOTE: 중복 방지 값은 계정이 달라졌을 때는 초기화되어야 한다.
    mockUseGetMyAccount.mockReturnValue({
      ...account(false),
      data: { data: { userId: 456 } },
    } as ReturnType<typeof useGetMyAccount>);
    rerender(tree());
    await waitFor(() => expect(trackEvent).toHaveBeenCalledTimes(2));
    expect(identifyUser).toHaveBeenLastCalledWith(456);
  });

  it('복원된 세션에는 로그인 이벤트를 보내지 않고 확인된 리포트 속성만 보낸다', () => {
    const client = new QueryClient();
    render(
      <QueryClientProvider client={client}>
        <AnalyticsIdentity />
      </QueryClientProvider>
    );
    expect(trackEvent).not.toHaveBeenCalled();
    expect(setUserProperties).not.toHaveBeenCalled();
    act(() =>
      client.setQueryData(getGetMonthlyReportQueryKey({ yearMonth: '2026-10' }), {
        data: { reportId: 10 },
      })
    );
    expect(setUserProperties).toHaveBeenCalledWith({ has_report: true });
  });
  it.each(['login', 'signup'] as const)('%s 성공은 사용자 식별 뒤 한 번 전송한다', (type) => {
    useAuthStore.getState().setAnalyticsAuthentication({ type, signupDate: '2026-11-27' });
    const { rerender } = render(
      <QueryClientProvider client={new QueryClient()}>
        <AnalyticsIdentity />
      </QueryClientProvider>
    );
    rerender(
      <QueryClientProvider client={new QueryClient()}>
        <AnalyticsIdentity />
      </QueryClientProvider>
    );
    expect(trackEvent).toHaveBeenCalledTimes(1);
    expect(trackEvent).toHaveBeenCalledWith(
      type === 'signup' ? ANALYTICS_EVENTS.signupCompleted : ANALYTICS_EVENTS.login
    );
    expect(jest.mocked(identifyUser).mock.invocationCallOrder[0]).toBeLessThan(
      jest.mocked(trackEvent).mock.invocationCallOrder[0]
    );
    expect(useAuthStore.getState().analyticsAuthentication).toBeNull();
    if (type === 'signup')
      expect(setUserProperties).toHaveBeenCalledWith({
        signup_date: '2026-11-27',
        has_report: false,
      });
  });
  it('같은 React 배치에서 계정을 바꿔도 이전 식별자를 초기화한다', () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <AnalyticsIdentity />
      </QueryClientProvider>
    );
    act(() => {
      useAuthStore.getState().clearAuth();
      useAuthStore.getState().setAccessToken('other-token');
    });
    expect(resetUser).toHaveBeenCalledTimes(1);
  });

  it('내 정보의 userId로 로그인 사용자를 식별한다', async () => {
    const queryClient = new QueryClient();

    render(
      <QueryClientProvider client={queryClient}>
        <AnalyticsIdentity />
      </QueryClientProvider>
    );

    await waitFor(() => expect(mockIdentifyAnalyticsUser).toHaveBeenCalledWith(123));
  });

  it('초기 익명 마운트에서는 Mixpanel 식별자를 초기화하지 않는다', async () => {
    useAuthStore.setState({ accessToken: null, isAuthenticated: false });
    mockUseGetMyAccount.mockReturnValue({
      data: undefined,
      isFetching: false,
    } as ReturnType<typeof useGetMyAccount>);
    const queryClient = new QueryClient();

    render(
      <QueryClientProvider client={queryClient}>
        <AnalyticsIdentity />
      </QueryClientProvider>
    );

    await waitFor(() => expect(mockUseGetMyAccount).toHaveBeenCalled());
    expect(mockResetAnalyticsUser).not.toHaveBeenCalled();
  });

  it('로그아웃하면 Mixpanel 식별자와 이전 계정 조회 캐시를 초기화한다', async () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(getGetMyAccountQueryKey(), { data: { userId: 123 } });
    const eligibilityKey = [...getGetPastRecordsStatusQueryKey(), 123, '2026-12-03'];
    queryClient.setQueryData(eligibilityKey, { data: { hasPastRecords: true } });

    render(
      <QueryClientProvider client={queryClient}>
        <AnalyticsIdentity />
      </QueryClientProvider>
    );
    await waitFor(() => expect(mockIdentifyAnalyticsUser).toHaveBeenCalledWith(123));

    act(() => {
      useAuthStore.setState({ accessToken: null, isAuthenticated: false });
    });

    await waitFor(() => expect(mockResetAnalyticsUser).toHaveBeenCalledTimes(1));
    expect(queryClient.getQueryData(getGetMyAccountQueryKey())).toBeUndefined();
    expect(queryClient.getQueryData(eligibilityKey)).toBeUndefined();
  });
  it('서버 사용자 ID를 확인하기 전에는 성공 이벤트를 보류한다', () => {
    useAuthStore.getState().setAnalyticsAuthentication({ type: 'login' });
    mockUseGetMyAccount.mockReturnValue({ data: undefined, isFetching: true } as ReturnType<
      typeof useGetMyAccount
    >);
    const client = new QueryClient();
    const { rerender } = render(
      <QueryClientProvider client={client}>
        <AnalyticsIdentity />
      </QueryClientProvider>
    );
    expect(trackEvent).not.toHaveBeenCalled();
    mockUseGetMyAccount.mockReturnValue({
      data: { data: { userId: 456 } },
      isFetching: false,
    } as ReturnType<typeof useGetMyAccount>);
    rerender(
      <QueryClientProvider client={client}>
        <AnalyticsIdentity />
      </QueryClientProvider>
    );
    expect(identifyUser).toHaveBeenCalledWith(456);
    expect(trackEvent).toHaveBeenCalledWith(ANALYTICS_EVENTS.login);
  });
  it('보고서가 없는 월은 기존 보유 상태를 false로 덮어쓰지 않는다', () => {
    const client = new QueryClient();
    render(
      <QueryClientProvider client={client}>
        <AnalyticsIdentity />
      </QueryClientProvider>
    );
    act(() =>
      client.setQueryData(getGetMonthlyReportQueryKey({ yearMonth: '2026-10' }), {
        data: { yearMonth: '2026-10' },
      })
    );
    expect(setUserProperties).not.toHaveBeenCalled();
    act(() =>
      client.setQueryData(getGetMonthlyReportQueryKey({ yearMonth: '2026-09' }), {
        data: { reportId: 2 },
      })
    );
    act(() =>
      client.setQueryData(getGetMonthlyReportQueryKey({ yearMonth: '2026-11' }), {
        data: { yearMonth: '2026-11' },
      })
    );
    expect(jest.mocked(setUserProperties).mock.calls).toEqual([[{ has_report: true }]]);
  });
  it('다른 계정의 리포트 캐시를 새 사용자의 속성으로 보내지 않는다', () => {
    const client = new QueryClient();
    const { rerender } = render(
      <QueryClientProvider client={client}>
        <AnalyticsIdentity />
      </QueryClientProvider>
    );
    act(() =>
      client.setQueryData(getGetMonthlyReportQueryKey({ yearMonth: '2026-10' }), {
        data: { reportId: 10 },
      })
    );
    jest.mocked(setUserProperties).mockClear();
    mockUseGetMyAccount.mockReturnValue({
      data: { data: { userId: 456 } },
      isFetching: false,
    } as ReturnType<typeof useGetMyAccount>);
    rerender(
      <QueryClientProvider client={client}>
        <AnalyticsIdentity />
      </QueryClientProvider>
    );
    expect(resetUser).toHaveBeenCalledTimes(1);
    expect(setUserProperties).not.toHaveBeenCalled();
    expect(
      client.getQueryData(getGetMonthlyReportQueryKey({ yearMonth: '2026-10' }))
    ).toBeUndefined();
  });
});
