import { NATIVE_ANALYTICS_VISIBILITY_EVENT } from '@chapchap/shared/analytics';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

import { trackScreen } from './index';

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
    if (document.visibilityState === 'hidden') return;
    const key = screenName && enabled && isNativeVisible ? `${screenName}:${entryKey}` : null;
    if (key && key !== previous.current && screenName) trackScreen(screenName);
    previous.current = key;
  }, [screenName, enabled, entryKey, isNativeVisible]);
};

/** 로딩 완료 후 실제 뷰포트에 보인 콘텐츠만 페이지 진입당 한 번 기록한다. */
export const useVisibleAnalyticsScreen = (screenName: AnalyticsScreenName, ready: boolean) => {
  const [element, setElement] = useState<HTMLElement | null>(null);
  const sent = useRef(false);
  const visible = useSyncExternalStore(subscribeVisibility, getVisibility, () => true);
  useEffect(() => {
    if (!ready || !element || !visible || sent.current) return;
    const send = () => {
      if (sent.current || !getVisibility()) return;
      sent.current = true;
      trackScreen(screenName);
    };
    if (typeof IntersectionObserver === 'undefined') {
      send();
      return;
    }
    let active = true;
    const observer = new IntersectionObserver((entries) => {
      if (!active) return;
      if (entries.some((entry) => entry.isIntersecting && entry.intersectionRatio > 0)) {
        send();
        observer.disconnect();
      }
    });
    observer.observe(element);
    return () => {
      active = false;
      observer.disconnect();
    };
  }, [element, ready, screenName, visible]);
  return setElement;
};
