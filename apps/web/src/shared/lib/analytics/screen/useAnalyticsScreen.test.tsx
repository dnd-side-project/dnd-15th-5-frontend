import { NATIVE_ANALYTICS_VISIBILITY_EVENT } from '@chapchap/shared/analytics';
import { act, render, renderHook } from '@testing-library/react';
import { StrictMode } from 'react';

import { trackScreen } from '@/shared/lib/analytics';

import { useAnalyticsScreen, useVisibleAnalyticsScreen } from './useAnalyticsScreen';

jest.mock('@/shared/lib/analytics', () => ({ trackScreen: jest.fn() }));
const track = jest.mocked(trackScreen);

describe('화면 조회', () => {
  beforeEach(() => jest.clearAllMocks());
  it('StrictMode와 리렌더에서는 한 번, 화면 재진입에서는 다시 수집한다', () => {
    const { rerender } = renderHook(
      ({ active }) => useAnalyticsScreen('REC_Form_Default', active),
      {
        initialProps: { active: true },
        wrapper: StrictMode,
      }
    );
    rerender({ active: true });
    expect(track).toHaveBeenCalledTimes(1);
    rerender({ active: false });
    rerender({ active: true });
    expect(track).toHaveBeenCalledTimes(2);
  });
  it('같은 화면의 다른 콘텐츠 진입은 구분하고 식별자는 전송하지 않는다', () => {
    const { rerender } = renderHook(
      ({ key }) => useAnalyticsScreen('MAP_PlaceDetail_01', true, key),
      { initialProps: { key: 'one' } }
    );
    rerender({ key: 'two' });
    expect(track.mock.calls).toEqual([['MAP_PlaceDetail_01'], ['MAP_PlaceDetail_01']]);
  });
  it('네이티브 화면 아래에 가려진 웹의 변경을 제외하고 돌아올 때 현재 화면을 수집한다', () => {
    const { rerender } = renderHook(({ screen }) => useAnalyticsScreen(screen), {
      initialProps: { screen: 'REC_Photo_Select' as 'REC_Photo_Select' | 'REC_Cut photo' },
    });
    act(() =>
      window.dispatchEvent(new CustomEvent(NATIVE_ANALYTICS_VISIBILITY_EVENT, { detail: false }))
    );
    rerender({ screen: 'REC_Cut photo' });
    expect(track).toHaveBeenCalledTimes(1);
    act(() =>
      window.dispatchEvent(new CustomEvent(NATIVE_ANALYTICS_VISIBILITY_EVENT, { detail: true }))
    );
    expect(track.mock.calls).toEqual([['REC_Photo_Select'], ['REC_Cut photo']]);
  });
  it('같은 웹 화면으로 단순 복귀하면 화면 조회를 추가하지 않는다', () => {
    renderHook(() => useAnalyticsScreen('MAP_Main'));
    act(() =>
      window.dispatchEvent(new CustomEvent(NATIVE_ANALYTICS_VISIBILITY_EVENT, { detail: false }))
    );
    act(() =>
      window.dispatchEvent(new CustomEvent(NATIVE_ANALYTICS_VISIBILITY_EVENT, { detail: true }))
    );
    expect(track.mock.calls).toEqual([['MAP_Main']]);
  });
  it('리포트가 로딩되고 실제 보인 뒤 한 번만 수집하며 재조회는 중복하지 않는다', () => {
    let intersect: IntersectionObserverCallback;
    const disconnect = jest.fn();
    const original = globalThis.IntersectionObserver;
    globalThis.IntersectionObserver = jest.fn((callback) => {
      intersect = callback;
      return { observe: jest.fn(), disconnect };
    }) as unknown as typeof IntersectionObserver;
    function Report({ ready }: { ready: boolean }) {
      const ref = useVisibleAnalyticsScreen('REP02', ready);
      return <main ref={ref} />;
    }
    try {
      const { rerender } = render(
        <StrictMode>
          <Report ready={false} />
        </StrictMode>
      );
      expect(track).not.toHaveBeenCalled();
      rerender(
        <StrictMode>
          <Report ready />
        </StrictMode>
      );
      act(() =>
        intersect(
          [{ isIntersecting: false, intersectionRatio: 0 } as IntersectionObserverEntry],
          {} as IntersectionObserver
        )
      );
      expect(track).not.toHaveBeenCalled();
      act(() =>
        intersect(
          [{ isIntersecting: true, intersectionRatio: 1 } as IntersectionObserverEntry],
          {} as IntersectionObserver
        )
      );
      rerender(
        <StrictMode>
          <Report ready={false} />
        </StrictMode>
      );
      rerender(
        <StrictMode>
          <Report ready />
        </StrictMode>
      );
      expect(track.mock.calls).toEqual([['REP02']]);
      expect(disconnect).toHaveBeenCalled();
    } finally {
      globalThis.IntersectionObserver = original;
    }
  });
});
