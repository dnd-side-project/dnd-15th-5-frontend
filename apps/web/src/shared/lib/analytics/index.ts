import {
  ANALYTICS_EVENTS,
  ANALYTICS_SCREEN_NAMES,
  isAnalyticsUserProperties,
  isNativeAnalyticsEvent,
} from '@chapchap/shared/analytics';

import { setMixpanelUserProperties, trackMixpanelEvent } from './mixpanel';

import type {
  AnalyticsEventArguments,
  AnalyticsScreenName,
  AnalyticsUserProperties,
  NativeAnalyticsEvent,
} from '@chapchap/shared/analytics';

export { ANALYTICS_EVENTS, ANALYTICS_SCREEN_NAMES };
export {
  initializeAnalytics,
  identifyAnalyticsUser as identifyUser,
  resetAnalyticsUser as resetUser,
} from './mixpanel';

/** 컴파일과 실행 시점에 이벤트 이름·필수 속성·허용 속성을 검사한다. */
export const trackEvent = (...[eventName, properties]: AnalyticsEventArguments) => {
  const event = { eventName, properties };
  if (isNativeAnalyticsEvent(event)) trackMixpanelEvent(event);
};

export const trackScreen = (screenName: AnalyticsScreenName) => {
  trackEvent(ANALYTICS_EVENTS.screenViewed, { screen_name: screenName });
};

export const setUserProperties = (properties: AnalyticsUserProperties) => {
  if (isAnalyticsUserProperties(properties)) setMixpanelUserProperties(properties);
};

/** DOM을 거친 데이터도 다시 검증하고 네이티브 출처를 내부에서 부여한다. */
export const trackNativeEvent = (event: NativeAnalyticsEvent) => {
  if (isNativeAnalyticsEvent(event)) trackMixpanelEvent(event, 'mobile');
};
