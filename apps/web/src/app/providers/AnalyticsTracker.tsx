import { isNativeAnalyticsEvent, NATIVE_ANALYTICS_EVENT } from '@chapchap/shared/analytics';
import { useEffect } from 'react';

import { trackNativeEvent } from '@/shared/lib/analytics';
import { notifyNative } from '@/shared/lib/bridge';

/** 준비된 네이티브 이벤트 전달 경로를 유지한다. 화면 추적은 별도로 연결한다. */
export default function AnalyticsTracker() {
  useEffect(() => {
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
