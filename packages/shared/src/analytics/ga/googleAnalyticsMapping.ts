import type { AnalyticsUserProperties, NativeAnalyticsEvent } from '../contracts/types';

export type GoogleAnalyticsEvent = {
  name: 'sign_up' | 'login' | 'screen_view' | 'record_completed' | 'report_viewed' | 'share';
  parameters?: Record<string, string | number>;
};

/**
 * 성장 지표에 필요한 공통 행동만 GA 이름으로 변환하고 나머지는 null로 제외한다.
 * app_opened는 SDK의 first_open·session_start로 치환하지 않는다. 유입은 별도 campaign 명령을 쓴다.
 */
export const toGoogleAnalyticsEvent = (
  event: NativeAnalyticsEvent
): GoogleAnalyticsEvent | null => {
  switch (event.eventName) {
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

/** 검증된 사용자 속성의 숫자·불리언을 Firebase가 받는 문자열로 변환한다. 계정 초기화는 SDK에서 한다. */
export const toGoogleAnalyticsUserProperties = (properties: AnalyticsUserProperties) =>
  Object.fromEntries(Object.entries(properties).map(([key, value]) => [key, String(value)]));
