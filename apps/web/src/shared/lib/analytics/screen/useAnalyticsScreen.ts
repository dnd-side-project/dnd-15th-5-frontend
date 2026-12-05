import { NATIVE_ANALYTICS_VISIBILITY_EVENT } from '@chapchap/shared/analytics';
import { useEffect, useRef, useState, useSyncExternalStore, useEffectEvent } from 'react';

import { trackScreen } from '@/shared/lib/analytics';

import type { AnalyticsScreenName } from '@chapchap/shared/analytics';

let nativeVisible = true;
const subscribeVisibility = (listener: () => void) => {
  const handleNativeVisibility = (event: Event) => {
    if (!(event instanceof CustomEvent) || typeof event.detail !== 'boolean') return;
    nativeVisible = event.detail;
    listener();
  };
  window.addEventListener(NATIVE_ANALYTICS_VISIBILITY_EVENT, handleNativeVisibility);
  document.addEventListener('visibilitychange', listener);
  return () => {
    window.removeEventListener(NATIVE_ANALYTICS_VISIBILITY_EVENT, handleNativeVisibility);
    document.removeEventListener('visibilitychange', listener);
  };
};
const getVisibility = () => nativeVisible && document.visibilityState !== 'hidden';

/** 실제 화면·단계 진입당 한 번 전송하며 리렌더·입력 변경·StrictMode 재실행은 제외한다.
 * entryKey는 같은 화면에서 다른 콘텐츠로 진입할 때만 사용하며 전송하지 않는다.
 */
export const useAnalyticsScreen = (
  screenName: AnalyticsScreenName | null,
  enabled = true,
  entryKey = ''
) => {
  const isNativeVisible = useSyncExternalStore(subscribeVisibility, getVisibility, () => true);
  const previous = useRef<string | null>(null);
  useEffect(() => {
    if (!screenName || !enabled) {
      previous.current = null;
      return;
    }
    if (!isNativeVisible || document.visibilityState === 'hidden') return;
    const key = `${screenName}:${entryKey}`;
    if (key !== previous.current) trackScreen(screenName);
    previous.current = key;
  }, [screenName, enabled, entryKey, isNativeVisible]);
};

/** 로딩 완료 후 실제 뷰포트에 보인 콘텐츠만 페이지 진입당 한 번 기록한다. */
export const useVisibleAnalyticsScreen = (screenName: AnalyticsScreenName, ready: boolean) =>
  useAnalyticsImpression(() => trackScreen(screenName), ready);

/**
 * 로딩이 끝난 콘텐츠가 실제 보이면 호출한다. 반환한 callback ref를 관찰할 요소에 연결해야 한다.
 * 같은 마운트에서 entryKey당 한 번만 처리하므로 재조회·스크롤 재노출로 중복 전송하지 않는다.
 * 콘텐츠 식별자가 바뀌는 경우 entryKey로 구분하되 이 값 자체는 분석 서버로 전달하지 않는다.
 */
export const useAnalyticsImpression = (onVisible: () => void, ready: boolean, entryKey = '') => {
  const [element, setElement] = useState<HTMLElement | null>(null);
  const sent = useRef(new Set<string>());
  const emit = useEffectEvent(onVisible);
  const visible = useSyncExternalStore(subscribeVisibility, getVisibility, () => true);
  useEffect(() => {
    if (!ready || !element || !visible || sent.current.has(entryKey)) return;
    const send = () => {
      if (
        sent.current.has(entryKey) ||
        !getVisibility() ||
        window.getComputedStyle(element).visibility === 'hidden' ||
        element.closest('[hidden]')
      )
        return false;
      sent.current.add(entryKey);
      emit();
      return true;
    };
    if (typeof IntersectionObserver === 'undefined') {
      send();
      return;
    }
    let active = true;
    let intersects = false;
    const hiddenRoot = element.closest('[style*="visibility"]');
    const trySend = () => {
      if (active && intersects && send()) {
        observer.disconnect();
        mutation?.disconnect();
      }
    };
    const observer = new IntersectionObserver((entries) => {
      intersects = entries.some((entry) => entry.isIntersecting && entry.intersectionRatio > 0);
      trySend();
    });
    // NOTE: 소비 기록 위치 복원 중에는 부모가 visibility:hidden이다. 복원이 끝난 뒤에만 전송한다.
    const mutation = hiddenRoot ? new MutationObserver(trySend) : null;
    mutation?.observe(hiddenRoot!, { attributes: true, attributeFilter: ['style'] });
    observer.observe(element);
    return () => {
      active = false;
      observer.disconnect();
      mutation?.disconnect();
    };
  }, [element, ready, entryKey, visible]);
  return setElement;
};
