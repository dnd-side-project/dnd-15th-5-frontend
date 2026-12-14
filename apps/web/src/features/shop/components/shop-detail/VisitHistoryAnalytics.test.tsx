import { act, render } from '@testing-library/react';

import { trackEvent } from '@/shared/lib/analytics';

import VisitHistoryList from './VisitHistoryList';

jest.mock('@/shared/lib/analytics', () => ({
  ...jest.requireActual('@/shared/lib/analytics'),
  trackEvent: jest.fn(),
}));
jest.mock('@/shared/hooks/useInfiniteScroll', () => ({
  useInfiniteScroll: () => ({ current: null }),
}));

it('로딩 후 실제 보인 상세 기록만 진입당 한 번 수집하고 오늘 기록은 과거 조회에서 제외한다', () => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date('2026-11-27T12:00:00Z'));
  const original = globalThis.IntersectionObserver;
  const callbacks: IntersectionObserverCallback[] = [];
  globalThis.IntersectionObserver = jest.fn((callback: IntersectionObserverCallback) => {
    callbacks.push(callback);
    return { observe: jest.fn(), disconnect: jest.fn() };
  }) as unknown as typeof IntersectionObserver;
  const props = {
    analyticsEntrySource: 'history' as const,
    visits: [
      { consumptionId: 1, visitedAt: '2026-11-26' },
      { consumptionId: 2, visitedAt: '2026-11-27' },
    ],
    hasNextPage: false,
    isError: false,
    isFetchNextPageError: false,
    isFetchingNextPage: false,
    onLoadMore: jest.fn(),
    onRetry: jest.fn(),
    scrollRootRef: { current: null },
  };
  try {
    const { rerender } = render(<VisitHistoryList {...props} isLoading />);
    expect(trackEvent).not.toHaveBeenCalled();
    rerender(<VisitHistoryList {...props} isLoading={false} />);
    expect(trackEvent).not.toHaveBeenCalled();
    const entry = [{ isIntersecting: true, intersectionRatio: 1 } as IntersectionObserverEntry];
    for (const callback of callbacks) act(() => callback(entry, {} as IntersectionObserver));
    for (const callback of callbacks) act(() => callback(entry, {} as IntersectionObserver));
    rerender(<VisitHistoryList {...props} isLoading />);
    rerender(<VisitHistoryList {...props} isLoading={false} />);
    for (const callback of callbacks) act(() => callback(entry, {} as IntersectionObserver));
    expect(jest.mocked(trackEvent).mock.calls).toEqual([
      ['record_detail_viewed', { entry_source: 'history', is_past_record: true }],
      ['record_detail_viewed', { entry_source: 'history', is_past_record: false }],
    ]);
  } finally {
    globalThis.IntersectionObserver = original;
    jest.useRealTimers();
  }
});
