import { NATIVE_ANALYTICS_VISIBILITY_EVENT } from '@chapchap/shared/analytics';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, waitFor } from '@testing-library/react';

import { getPastRecordsStatus } from '@/features/record/apis/clients';
import { isConsumptionRelatedQuery } from '@/shared/apis/isConsumptionRelatedQuery';
import { trackEvent } from '@/shared/lib/analytics';
import { isAnalyticsCollectionEnabled } from '@/shared/lib/analytics/core/collectionPolicy';
import { useAuthStore } from '@/shared/stores/authStore';

import AnalyticsRecordEligibility from './AnalyticsRecordEligibility';

jest.mock('@/features/record/apis/clients', () => ({ getPastRecordsStatus: jest.fn() }));
jest.mock('@/shared/lib/analytics/core/collectionPolicy');
jest.mock('@/shared/lib/analytics', () => ({
  ...jest.requireActual('@/shared/lib/analytics'),
  trackEvent: jest.fn(),
}));

const request = jest.mocked(getPastRecordsStatus);
const collection = jest.mocked(isAnalyticsCollectionEnabled);

const renderEligibility = (userId = 123) => {
  const client = new QueryClient({ defaultOptions: { queries: { retryDelay: 0, gcTime: 0 } } });
  const view = render(
    <QueryClientProvider client={client}>
      <AnalyticsRecordEligibility key={userId} userId={userId} />
    </QueryClientProvider>
  );
  return { ...view, client };
};

beforeEach(() => {
  jest.clearAllMocks();
  collection.mockReturnValue(true);
  useAuthStore.setState({ isAuthenticated: true, accessToken: 'token' });
  request.mockResolvedValue({ data: { hasPastRecords: false } });
});

afterEach(() => jest.useRealTimers());

it('계정 확인 중 보류한 상태 변경은 확인 완료 후 전송한다', async () => {
  const { client, rerender } = renderEligibility();
  await waitFor(() => expect(trackEvent).toHaveBeenCalledTimes(1));
  rerender(
    <QueryClientProvider client={client}>
      <AnalyticsRecordEligibility key={123} userId={123} enabled={false} />
    </QueryClientProvider>
  );
  request.mockResolvedValue({ data: { hasPastRecords: true } });
  await act(async () => {
    await client.invalidateQueries({ predicate: isConsumptionRelatedQuery });
  });
  expect(request).toHaveBeenCalledTimes(1);
  expect(trackEvent).toHaveBeenCalledTimes(1);
  rerender(
    <QueryClientProvider client={client}>
      <AnalyticsRecordEligibility key={123} userId={123} enabled />
    </QueryClientProvider>
  );
  await waitFor(() => expect(trackEvent).toHaveBeenCalledTimes(2));
  expect(trackEvent).toHaveBeenLastCalledWith(
    'record_eligibility_checked',
    expect.objectContaining({ has_past_record: true })
  );
});

it('false도 전송하고 같은 날짜·상태는 중복 전송하지 않으며 기록 변경 시 다시 확인한다', async () => {
  const { client } = renderEligibility();
  await waitFor(() => expect(trackEvent).toHaveBeenCalledTimes(1));
  expect(trackEvent).toHaveBeenLastCalledWith('record_eligibility_checked', {
    eligibility_date: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
    has_past_record: false,
  });
  await act(async () => {
    await client.invalidateQueries({ predicate: isConsumptionRelatedQuery });
  });
  expect(request).toHaveBeenCalledTimes(2);
  expect(trackEvent).toHaveBeenCalledTimes(1);
  request.mockResolvedValue({ data: { hasPastRecords: true } });
  await act(async () => {
    await client.invalidateQueries({ predicate: isConsumptionRelatedQuery });
  });
  await waitFor(() => expect(trackEvent).toHaveBeenCalledTimes(2));
  expect(trackEvent).toHaveBeenLastCalledWith(
    'record_eligibility_checked',
    expect.objectContaining({ has_past_record: true })
  );
});

it.each(['missing', 'error'] as const)('%s 응답은 미보유로 추정하지 않는다', async (mode) => {
  if (mode === 'error') request.mockRejectedValue(new Error('unavailable'));
  else request.mockResolvedValue({ data: {} });
  const { client } = renderEligibility();
  await waitFor(() => expect(client.isFetching()).toBe(0));
  expect(request).toHaveBeenCalled();
  expect(trackEvent).not.toHaveBeenCalled();
});

it('로컬 등 수집 비활성 환경에서는 분석용 API를 호출하지 않는다', () => {
  collection.mockReturnValue(false);
  renderEligibility();
  expect(request).not.toHaveBeenCalled();
  expect(trackEvent).not.toHaveBeenCalled();
});

it('한국 시간 자정을 넘기면 새 날짜로 다시 확인한다', async () => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date('2026-12-03T14:59:58Z'));
  renderEligibility();
  await waitFor(() => expect(trackEvent).toHaveBeenCalledTimes(1));
  expect(trackEvent).toHaveBeenLastCalledWith('record_eligibility_checked', {
    eligibility_date: '2026-12-03',
    has_past_record: false,
  });
  await act(async () => {
    await jest.advanceTimersByTimeAsync(3000);
  });
  await waitFor(() => expect(trackEvent).toHaveBeenCalledTimes(2));
  expect(trackEvent).toHaveBeenLastCalledWith('record_eligibility_checked', {
    eligibility_date: '2026-12-04',
    has_past_record: false,
  });
});

it('네이티브 화면이 열린 동안 결과를 보내지 않고 복귀 후 다시 확인한다', async () => {
  let resolve!: (value: Awaited<ReturnType<typeof getPastRecordsStatus>>) => void;
  request.mockReturnValueOnce(
    new Promise((done) => {
      resolve = done;
    })
  );
  renderEligibility();
  act(() => {
    window.dispatchEvent(new CustomEvent(NATIVE_ANALYTICS_VISIBILITY_EVENT, { detail: false }));
  });
  await act(async () => {
    resolve({ data: { hasPastRecords: false } });
  });
  expect(trackEvent).not.toHaveBeenCalled();
  act(() => {
    window.dispatchEvent(new CustomEvent(NATIVE_ANALYTICS_VISIBILITY_EVENT, { detail: true }));
  });
  await waitFor(() => expect(trackEvent).toHaveBeenCalledTimes(1));
  expect(request).toHaveBeenCalledTimes(2);
});

it('계정 변경 후 이전 계정의 늦은 응답을 전송하지 않는다', async () => {
  let resolve!: (value: Awaited<ReturnType<typeof getPastRecordsStatus>>) => void;
  request.mockReturnValueOnce(
    new Promise((done) => {
      resolve = done;
    })
  );
  const { client, rerender } = renderEligibility();
  act(() => {
    useAuthStore.setState({ accessToken: 'other-token' });
    rerender(
      <QueryClientProvider client={client}>
        <AnalyticsRecordEligibility key={456} userId={456} />
      </QueryClientProvider>
    );
  });
  await waitFor(() => expect(trackEvent).toHaveBeenCalledTimes(1));
  await act(async () => {
    resolve({ data: { hasPastRecords: true } });
  });
  expect(trackEvent).toHaveBeenCalledTimes(1);
});
