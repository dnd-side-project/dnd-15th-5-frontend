import { isNativeAnalyticsEvent, NATIVE_ANALYTICS_EVENT } from '@chapchap/shared/analytics';
import { useEffect, useRef } from 'react';

import { ANALYTICS_EVENTS, trackEvent, trackNativeEvent } from '@/shared/lib/analytics';
import { isNativeApp, notifyNative } from '@/shared/lib/bridge';

/** 네이티브 화면 이벤트를 수신한다. 웹 화면 조회는 실제 렌더링된 화면에서 수집한다. */
export default function AnalyticsTracker() {
  const opened = useRef(false);
  useEffect(() => {
    if (!isNativeApp() && !opened.current) {
      opened.current = true;
      trackEvent(ANALYTICS_EVENTS.appOpened);
    }
    const handleNativeAnalytics = (event: Event) => {
      if (!(event instanceof CustomEvent) || !isNativeAnalyticsEvent(event.detail)) return;
      trackNativeEvent(event.detail);
    };
    window.addEventListener(NATIVE_ANALYTICS_EVENT, handleNativeAnalytics);
    notifyNative('analyticsReady', {});
    return () => window.removeEventListener(NATIVE_ANALYTICS_EVENT, handleNativeAnalytics);
  }, []);
  return null;
}
