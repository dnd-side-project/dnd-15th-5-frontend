import { ANALYTICS_EVENTS, ANALYTICS_SCREEN_NAMES } from '@chapchap/shared/analytics';
import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';

import { trackNativeAnalyticsEvent } from '@/shared/lib/analytics';

import { nativeRecordAnalytics } from './recordAnalytics';

import type { AnalyticsScreenName } from '@chapchap/shared/analytics';

const SCREENS = {
  '/camera': ANALYTICS_SCREEN_NAMES.receiptScan,
  '/sticker-camera': ANALYTICS_SCREEN_NAMES.photoCapture,
  '/receipt-confirm': ANALYTICS_SCREEN_NAMES.receiptReview,
} as const;

/** WebView 화면은 웹에서 수집하고 독립 네이티브 화면 진입만 담당한다. */
export const useNativeScreenTracking = (pathname: string) => {
  useNativeAnalyticsScreen(SCREENS[pathname as keyof typeof SCREENS] ?? null);
  useEffect(() => {
    const step =
      pathname === '/camera' || pathname === '/sticker-camera'
        ? 'camera'
        : pathname === '/place-search'
          ? 'place_search'
          : pathname === '/receipt-confirm'
            ? 'receipt_confirm'
            : null;
    if (step) nativeRecordAnalytics({ operation: 'step', step });
  }, [pathname]);
};

/** 네이티브 바텀시트와 화면을 동일한 이벤트 계약으로 수집한다. */
export const useNativeAnalyticsScreen = (screen: AnalyticsScreenName | null) => {
  const previous = useRef<AnalyticsScreenName | null>(null);
  useEffect(() => {
    if (Platform.OS !== 'ios' || previous.current === screen) return;
    previous.current = screen;
    if (screen) trackNativeAnalyticsEvent(ANALYTICS_EVENTS.screenViewed, { screen_name: screen });
  }, [screen]);
};
