import {
  ANALYTICS_EVENTS,
  ANALYTICS_SCREEN_NAMES,
  isAnalyticsUserProperties,
  isNativeAnalyticsEvent,
} from '@chapchap/shared/analytics';

import {
  captureInitialAnalyticsCampaign,
  setCurrentAnalyticsCampaign,
} from './campaignAttribution';
import { isAnalyticsCollectionEnabled } from './collectionPolicy';
import { initializeGoogleAnalytics, sendGoogleAnalyticsCommand } from './googleAnalytics';
import {
  initializeAnalytics as initializeMixpanel,
  identifyAnalyticsUser,
  resetAnalyticsUser,
  setMixpanelUserProperties,
  trackMixpanelEvent,
} from './mixpanel';

import type {
  AnalyticsEventArguments,
  AnalyticsScreenName,
  AnalyticsUserProperties,
  NativeAnalyticsEvent,
} from '@chapchap/shared/analytics';

export { ANALYTICS_EVENTS, ANALYTICS_SCREEN_NAMES };
export const initializeAnalytics = () => {
  let campaign;
  try {
    campaign = isAnalyticsCollectionEnabled() ? captureInitialAnalyticsCampaign() : null;
  } catch {
    return;
  }
  initializeMixpanel();
  initializeGoogleAnalytics();
  if (campaign) trackEvent(ANALYTICS_EVENTS.campaignOpened, campaign);
};

export const identifyUser = (userId: number) => {
  if (!Number.isSafeInteger(userId) || userId <= 0) return;
  identifyAnalyticsUser(userId);
  sendGoogleAnalyticsCommand({ action: 'identify', userId });
};

export const resetUser = () => {
  setCurrentAnalyticsCampaign(null);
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

export const trackScreen = (screenName: AnalyticsScreenName) => {
  trackEvent(ANALYTICS_EVENTS.screenViewed, { screen_name: screenName });
};

export const setUserProperties = (properties: AnalyticsUserProperties) => {
  if (!isAnalyticsUserProperties(properties)) return;
  setMixpanelUserProperties(properties);
  sendGoogleAnalyticsCommand({ action: 'setUserProperties', properties });
};

/** DOM을 거친 데이터도 다시 검증하고 네이티브 출처를 내부에서 부여한다. */
export const trackNativeEvent = (event: NativeAnalyticsEvent) => {
  if (!isNativeAnalyticsEvent(event)) return;
  trackMixpanelEvent(event, 'mobile');
};
