import mixpanel from 'mixpanel-browser';

import { isNativeApp } from '@/shared/lib/bridge';
import {
  ANALYTICS_ENABLED,
  APP_ENVIRONMENT,
  IS_DEVELOPMENT,
  MIXPANEL_PROJECT_TOKEN,
  MIXPANEL_SESSION_REPLAY_PERCENT,
} from '@/shared/lib/env';

import { isLocalAnalyticsHost } from './collectionPolicy';
import { getOrCreateAnalyticsDeviceId } from './deviceIdentity';

import type { AnalyticsUserProperties, NativeAnalyticsEvent } from '@chapchap/shared/analytics';

let isInitialized = false;

const registerDefaultProperties = () => {
  mixpanel.register({
    app: isNativeApp() ? 'mobile' : 'web',
    analytics_environment: APP_ENVIRONMENT,
    device_id: getOrCreateAnalyticsDeviceId(),
  });
};

/** 분석 실패가 로그인·저장 등 서비스 동작을 중단하지 않도록 격리한다. */
const runAnalytics = (action: () => void) => {
  try {
    action();
  } catch {
    // NOTE: SDK 오류 원문에는 사용자 정보가 포함될 수 있어 로그에 남기지 않는다.
  }
};

/** 환경별 수집 허용과 프로젝트 토큰이 모두 설정된 경우에만 초기화한다. */
export const initializeAnalytics = () => {
  if (
    isInitialized ||
    !ANALYTICS_ENABLED ||
    !MIXPANEL_PROJECT_TOKEN ||
    isLocalAnalyticsHost(window.location.hostname)
  )
    return;
  runAnalytics(() => {
    mixpanel.init(MIXPANEL_PROJECT_TOKEN, {
      ip: false,
      autocapture: false,
      debug: IS_DEVELOPMENT,
      persistence: 'localStorage',
      persistence_name: `chapchap_analytics_v1_${APP_ENVIRONMENT}_${MIXPANEL_PROJECT_TOKEN}`,
      save_referrer: false,
      skip_first_touch_marketing: true,
      stop_utm_persistence: true,
      property_blacklist: [
        '$current_url',
        '$referrer',
        '$initial_referrer',
        '$pathname',
        '$host',
        '$search_engine',
        'mp_keyword',
        'utm_source',
        'utm_medium',
        'utm_campaign',
        'utm_content',
        'utm_term',
      ],
      record_block_selector: 'video, canvas, [data-mp-block]',
      record_canvas: false,
      record_console: false,
      record_heatmap_data: MIXPANEL_SESSION_REPLAY_PERCENT > 0,
      record_mask_all_inputs: true,
      record_mask_all_text: true,
      record_network: false,
      record_sessions_percent: MIXPANEL_SESSION_REPLAY_PERCENT,
      track_pageview: false,
    });
    registerDefaultProperties();
    isInitialized = true;
  });
};

export const identifyAnalyticsUser = (userId: number) => {
  if (!isInitialized || !Number.isSafeInteger(userId) || userId <= 0) return;
  runAnalytics(() => mixpanel.identify(String(userId)));
};

export const resetAnalyticsUser = () => {
  if (!isInitialized) return;
  // NOTE: 초기화 실패 시 이전 계정으로 다음 이벤트가 전송되지 않게 수집을 중단한다.
  isInitialized = false;
  runAnalytics(() => {
    mixpanel.reset();
    registerDefaultProperties();
    isInitialized = true;
  });
};

export const setMixpanelUserProperties = (properties: AnalyticsUserProperties) => {
  if (!isInitialized) return;
  runAnalytics(() => mixpanel.people.set(properties));
};

/** 공통 모듈에서 검증한 이벤트를 전송하며 SDK 의존은 이 파일에 한정한다. */
export const trackMixpanelEvent = (event: NativeAnalyticsEvent, app?: 'mobile') => {
  if (!isInitialized) return;
  runAnalytics(() =>
    mixpanel.track(event.eventName, { ...event.properties, ...(app ? { app } : {}) })
  );
};

export const resetAnalyticsForTest = () => {
  isInitialized = false;
};
