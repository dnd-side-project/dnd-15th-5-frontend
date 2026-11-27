import type { AnalyticsUserProperties, NativeAnalyticsEvent } from './types';

export type GoogleAnalyticsEvent = {
  name:
    | 'campaign_details'
    | 'sign_up'
    | 'login'
    | 'screen_view'
    | 'record_completed'
    | 'report_viewed'
    | 'share';
  parameters?: Record<string, string | number>;
};

/** GA에는 유입·성장 분석에 필요한 이벤트만 보내고 세부 행동은 Mixpanel에 유지한다. */
export const toGoogleAnalyticsEvent = (
  event: NativeAnalyticsEvent
): GoogleAnalyticsEvent | null => {
  switch (event.eventName) {
    case 'campaign_opened':
      return { name: 'campaign_details', parameters: event.properties };
    case 'signup_completed':
      return { name: 'sign_up' };
    case 'login':
      return { name: 'login' };
    case 'screen_view':
      return { name: 'screen_view', parameters: event.properties };
    case 'record_completed':
      return { name: 'record_completed', parameters: event.properties };
    case 'report_viewed':
      return { name: 'report_viewed', parameters: event.properties };
    case 'share_clicked':
      return { name: 'share', parameters: event.properties };
    default:
      return null;
  }
};

/** Firebase 사용자 속성은 문자열만 사용하며 계정 전환 시 전체 허용 필드를 비운다. */
export const toGoogleAnalyticsUserProperties = (properties: AnalyticsUserProperties) =>
  Object.fromEntries(Object.entries(properties).map(([key, value]) => [key, String(value)]));
