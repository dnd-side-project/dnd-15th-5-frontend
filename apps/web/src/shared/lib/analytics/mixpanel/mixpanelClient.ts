import mixpanel from 'mixpanel-browser';

import { isAnalyticsCollectionEnabled } from '@/shared/lib/analytics/core/collectionPolicy';
import { getOrCreateAnalyticsDeviceId } from '@/shared/lib/analytics/core/deviceIdentity';
import { createReplayController } from '@/shared/lib/analytics/replay/replayController';
import {
  getReplayPath,
  isHeatmapEvent,
  REPLAY_BLOCK_SELECTOR,
  REPLAY_UNMASK_TEXT_SELECTOR,
} from '@/shared/lib/analytics/replay/replayPolicy';
import { isNativeApp } from '@/shared/lib/bridge';
import {
  APP_ENVIRONMENT,
  IS_DEVELOPMENT,
  MIXPANEL_PROJECT_TOKEN,
  MIXPANEL_REPLAY_ENABLED,
  MIXPANEL_SESSION_REPLAY_PERCENT,
} from '@/shared/lib/env';

import { sanitizeMixpanelPayload } from './mixpanelPrivacy';

import type { AnalyticsUserProperties, NativeAnalyticsEvent } from '@chapchap/shared/analytics';
import type { Config, Mixpanel } from 'mixpanel-browser';

let isInitialized = false;
let replay: ReturnType<typeof createReplayController> | null = null;
let uninstallReplay: (() => void) | undefined;
let replaySdk: Mixpanel | null = null;
/** 라우터가 새 화면 DOM을 반영한 뒤 현재 사용자·경로·가시성에 맞춰 녹화를 갱신한다. */
export const updateReplayCollection = () => {
  if (isInitialized) runAnalytics(() => replay?.update());
};

const registerDefaultProperties = (sdk: Pick<Mixpanel, 'register'> = mixpanel) => {
  sdk.register({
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
  if (isInitialized || !isAnalyticsCollectionEnabled() || !MIXPANEL_PROJECT_TOKEN) return;
  runAnalytics(() => {
    const config: Partial<Config> = {
      ip: false,
      autocapture: MIXPANEL_REPLAY_ENABLED
        ? {
            click: false,
            input: false,
            pageview: false,
            rage_click: false,
            dead_click: false,
            scroll: false,
            submit: false,
            capture_text_content: false,
            capture_extra_attrs: ['data-analytics-id'],
            block_attrs: [
              'href',
              'title',
              'aria-label',
              'aria-labelledby',
              'aria-describedby',
              'name',
              'value',
            ],
            block_selectors: ['[data-analytics-block]', '[data-mp-block]', '.gm-style'],
          }
        : false,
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
        '$host',
        '$search_engine',
        'mp_keyword',
        'utm_source',
        'utm_medium',
        'utm_campaign',
        'utm_content',
        'utm_term',
      ],
      remote_settings_mode: 'disabled',
      recording_event_triggers: {},
      record_block_selector: REPLAY_BLOCK_SELECTOR,
      record_allowed_iframe_origins: [],
      record_collect_fonts: false,
      record_inline_images: false,
      record_canvas: false,
      record_console: false,
      record_heatmap_data: false,
      record_mask_all_inputs: true,
      record_mask_all_text: true,
      record_unmask_text_selector: REPLAY_UNMASK_TEXT_SELECTOR,
      record_network: false,
      record_sessions_percent: 0,
      hooks: {
        before_track: (name, properties) => {
          if (!isHeatmapEvent(name)) return [name, properties];
          const raw = properties as Record<string, unknown>;
          // NOTE: SDK 자동 페이지 이벤트와 수동 요약이 겹치지 않게 페이지 이벤트는 직접 보낸 것만 허용한다.
          if (
            (name === '$mp_web_page_view' || name === '$mp_page_leave') &&
            raw.$chapchap_manual_page !== true
          )
            return null;
          const path =
            typeof raw.$pathname === 'string'
              ? getReplayPath(`https://chapchap.kr${raw.$pathname}`)
              : getReplayPath(window.location.href);
          if (!MIXPANEL_REPLAY_ENABLED || !path || raw.$captured_for_heatmap !== true) return null;
          return [name, { ...raw, $pathname: path }];
        },
        before_send_events: sanitizeMixpanelPayload,
      },
      track_pageview: false,
    };
    // NOTE: 일반 이벤트의 익명 식별자는 보존하며, 이 인스턴스에서는 녹화를 시작하지 않는다.
    mixpanel.init(MIXPANEL_PROJECT_TOKEN, { ...config, autocapture: false });
    registerDefaultProperties();
    isInitialized = true;
    if (MIXPANEL_REPLAY_ENABLED && MIXPANEL_SESSION_REPLAY_PERCENT > 0) {
      // NOTE: Replay는 메모리 전용 인스턴스다. SDK의 IndexedDB 자동 복원이 로그인·검색
      // 화면에서 녹화를 재개하지 못하게 하며 새로고침·강제 종료 시 미전송 녹화는 버린다.
      const recorder = mixpanel.init(
        MIXPANEL_PROJECT_TOKEN,
        {
          ...config,
          // NOTE: SDK는 persistence 비활성화 시 해당 키를 삭제하므로 일반 이벤트 키와 분리한다.
          persistence_name: `${config.persistence_name}_replay`,
          disable_persistence: true,
        },
        'chapchapReplay'
      );
      replaySdk = recorder;
      registerDefaultProperties(recorder);
      let recordingGeneration = 0;
      replay = createReplayController(
        {
          start: () => {
            const generation = ++recordingGeneration;
            void Promise.resolve(recorder.start_session_recording())
              .then(() => {
                if (generation === recordingGeneration)
                  recorder.track_pageview({ $chapchap_manual_page: true });
              })
              .catch(() => {
                if (generation === recordingGeneration) replay?.stop();
              });
          },
          stop: (metrics) => {
            recordingGeneration += 1;
            if (metrics)
              recorder.track('$mp_page_leave', { ...metrics, $chapchap_manual_page: true });
            void Promise.resolve(recorder.stop_session_recording()).catch(() => {});
          },
          setHeatmaps: (enabled) => recorder.set_config({ record_heatmap_data: enabled }),
        },
        true,
        MIXPANEL_SESSION_REPLAY_PERCENT
      );
      uninstallReplay = replay.install();
    }
  });
};

/** 두 Mixpanel 인스턴스를 같은 사용자로 식별하며, 실패하면 이전 계정으로 추가 수집하지 않는다. */
export const identifyAnalyticsUser = (userId: number) => {
  if (!isInitialized || !Number.isSafeInteger(userId) || userId <= 0) return;
  runAnalytics(() => {
    replay?.stop();
    try {
      mixpanel.identify(String(userId));
      replaySdk?.identify(String(userId));
      replay?.identify(userId);
    } catch {
      isInitialized = false;
      replay?.identify(null);
    }
  });
};

/** 녹화를 먼저 중단하고 이벤트·Replay 식별을 함께 비운다. 정리에 실패하면 수집을 재개하지 않는다. */
export const resetAnalyticsUser = () => {
  if (!isInitialized) return;
  // NOTE: 초기화 실패 시 이전 계정으로 다음 이벤트가 전송되지 않게 수집을 중단한다.
  isInitialized = false;
  runAnalytics(() => {
    replay?.identify(null);
    replaySdk?.reset();
    if (replaySdk) registerDefaultProperties(replaySdk);
    mixpanel.reset();
    registerDefaultProperties();
    isInitialized = true;
  });
};

/** 공통 API에서 검증한 사용자 속성을 초기화된 Mixpanel 프로필에 반영한다. */
export const setMixpanelUserProperties = (properties: AnalyticsUserProperties) => {
  if (!isInitialized) return;
  runAnalytics(() => mixpanel.people.set(properties));
};

/** 공통 모듈에서 검증한 이벤트를 전송하며 SDK 의존은 이 파일에 한정한다. */
export const trackMixpanelEvent = (event: NativeAnalyticsEvent, app?: 'mobile') => {
  if (!isInitialized) return;
  runAnalytics(() =>
    mixpanel.track(event.eventName, {
      ...replaySdk?.get_session_recording_properties(),
      ...event.properties,
      ...(app ? { app } : {}),
    })
  );
};

export const resetAnalyticsForTest = () => {
  uninstallReplay?.();
  uninstallReplay = undefined;
  replay = null;
  replaySdk = null;
  isInitialized = false;
};
