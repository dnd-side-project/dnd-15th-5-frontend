import {
  ANALYTICS_EVENTS,
  ANALYTICS_SCREEN_NAMES,
  isAnalyticsUserProperties,
  isNativeAnalyticsEvent,
} from '@chapchap/shared/analytics';

import { captureInitialAnalyticsAcquisition } from '@/shared/lib/analytics/campaign/initialAcquisition';
import { isAnalyticsCollectionEnabled } from '@/shared/lib/analytics/core/collectionPolicy';
import {
  initializeGoogleAnalytics,
  sendGoogleAnalyticsCommand,
} from '@/shared/lib/analytics/ga/googleAnalyticsClient';
import {
  initializeAnalytics as initializeMixpanel,
  identifyAnalyticsUser,
  resetAnalyticsUser,
  setMixpanelUserProperties,
  trackMixpanelEvent,
} from '@/shared/lib/analytics/mixpanel/mixpanelClient';

import type {
  AnalyticsEventArguments,
  AnalyticsScreenName,
  AnalyticsUserProperties,
  NativeAnalyticsEvent,
} from '@chapchap/shared/analytics';

export { ANALYTICS_EVENTS, ANALYTICS_SCREEN_NAMES };
/**
 * 최초 URL의 추적 파라미터를 정리한 뒤 SDK를 초기화한다.
 * 주소 정리에 실패하면 원본 URL이 자동 수집되지 않도록 두 SDK 모두 시작하지 않는다.
 * 검증된 캠페인은 GA 전용 명령으로만 전달한다.
 */
export const initializeAnalytics = () => {
  let acquisition;
  try {
    acquisition = isAnalyticsCollectionEnabled() ? captureInitialAnalyticsAcquisition() : null;
  } catch {
    return;
  }
  initializeMixpanel();
  initializeGoogleAnalytics(acquisition?.campaign, acquisition?.organicSearch);
  if (acquisition?.campaign)
    sendGoogleAnalyticsCommand({ action: 'campaign', campaign: acquisition.campaign });
};

/** 서버 사용자 ID로 두 SDK를 식별한다. 가입·로그인 성공 이벤트보다 먼저 호출한다. */
export const identifyUser = (userId: number) => {
  if (!Number.isSafeInteger(userId) || userId <= 0) return;
  identifyAnalyticsUser(userId);
  sendGoogleAnalyticsCommand({ action: 'identify', userId });
};

/** 로그아웃·인증 만료·계정 변경 시 두 SDK의 현재 사용자 식별과 계정에 연결된 속성을 초기화한다. */
export const resetUser = () => {
  resetAnalyticsUser();
  sendGoogleAnalyticsCommand({ action: 'reset' });
};

/** 컴파일과 실행 시점에 이벤트 이름·필수 속성·허용 속성을 검사한다. */
export const trackEvent = (...[eventName, properties]: AnalyticsEventArguments) => {
  const event = { eventName, properties };
  if (!isNativeAnalyticsEvent(event)) return;
  trackMixpanelEvent(event);
  sendGoogleAnalyticsCommand({ action: 'track', event });
};

/** URL 대신 합의한 화면 이름을 전달한다. 진입당 중복 방지는 화면 추적 훅에서 처리한다. */
export const trackScreen = (screenName: AnalyticsScreenName) => {
  trackEvent(ANALYTICS_EVENTS.screenViewed, { screen_name: screenName });
};

/** 검증된 가입일·누적 기록 수·리포트 보유 여부만 두 SDK에 전달한다. */
export const setUserProperties = (properties: AnalyticsUserProperties) => {
  if (!isAnalyticsUserProperties(properties)) return;
  setMixpanelUserProperties(properties);
  sendGoogleAnalyticsCommand({ action: 'setUserProperties', properties });
};

/**
 * 네이티브에서 생성한 행동을 다시 검증하고 Mixpanel에만 전달한다.
 * Firebase는 앱 루트에서 이미 수신하므로 이 경로에서 재전송하지 않는다.
 */
export const trackNativeEvent = (event: NativeAnalyticsEvent) => {
  if (!isNativeAnalyticsEvent(event)) return;
  trackMixpanelEvent(event, 'mobile');
};
