import type { ANALYTICS_SCREEN_NAMES } from './constants';
import type { SPENDING_CATEGORIES } from '../../common/constants';
import type { AnalyticsCampaign } from '../campaign/campaignRules';

export type AnalyticsRecordMethod = 'manual' | 'receipt';
export type AnalyticsStickerType = 'basic' | 'custom' | 'none';
export type AnalyticsRecordStep =
  | 'method'
  | 'sticker'
  | 'camera'
  | 'crop'
  | 'processing'
  | 'form'
  | 'place_search'
  | 'receipt_confirm';
export type AnalyticsTasteType = `${'R' | 'N'}${'H' | 'W'}${'D' | 'M'}${'P' | 'F'}`;
export type AnalyticsScreenName =
  (typeof ANALYTICS_SCREEN_NAMES)[keyof typeof ANALYTICS_SCREEN_NAMES];

type RecordSessionProperties = { record_session_id: string };
type RecordDurationProperties = RecordSessionProperties & { duration_sec: number };

/** 자유 입력값과 URL 대신 정해진 코드와 집계값만 전달한다. */
export type AnalyticsEventProperties = {
  app_opened: undefined;
  signup_completed: undefined;
  login: undefined;
  screen_view: { screen_name: AnalyticsScreenName };
  record_started: RecordSessionProperties;
  record_method_selected: RecordSessionProperties & { method: AnalyticsRecordMethod };
  record_step_viewed: RecordSessionProperties & { step: AnalyticsRecordStep };
  sticker_selected: RecordSessionProperties & {
    sticker_type: Exclude<AnalyticsStickerType, 'none'>;
  };
  record_completed: RecordDurationProperties & {
    method: AnalyticsRecordMethod;
    sticker_type: AnalyticsStickerType;
  };
  record_cancelled: RecordDurationProperties & { step: AnalyticsRecordStep };
  record_save_failed: RecordDurationProperties & {
    error_type:
      'network' | 'timeout' | 'validation' | 'unauthorized' | 'upload' | 'server' | 'unknown';
  };
  map_sticker_clicked: { category: (typeof SPENDING_CATEGORIES)[number] };
  record_detail_viewed: {
    entry_source: 'map' | 'history' | 'favorite_list' | 'report' | 'after_save';
    is_past_record: boolean;
  };
  favorite_list_viewed: undefined;
  /** 서버가 확인한 과거 기록 보유 상태와 확인한 한국 시간 날짜. 활성 행동 집계에서는 제외한다. */
  record_eligibility_checked: { eligibility_date: string; has_past_record: boolean };
  report_viewed: { report_month: string; record_count: number };
  taste_card_viewed: { taste_type: AnalyticsTasteType };
  share_clicked: { content_type: 'report' | 'taste_card' | 'record' };
};

export type AnalyticsEventName = keyof AnalyticsEventProperties;

export type NativeAnalyticsEvent = {
  [Event in AnalyticsEventName]: AnalyticsEventProperties[Event] extends undefined
    ? { eventName: Event; properties?: undefined }
    : { eventName: Event; properties: AnalyticsEventProperties[Event] };
}[AnalyticsEventName];

/** 호출 시 이벤트 이름과 필수 속성의 대응을 유지한다. */
export type AnalyticsEventArguments = {
  [Event in AnalyticsEventName]: AnalyticsEventProperties[Event] extends undefined
    ? [eventName: Event]
    : [eventName: Event, properties: AnalyticsEventProperties[Event]];
}[AnalyticsEventName];

export type AnalyticsUserProperties = {
  signup_date?: string;
  total_record_count?: number;
  has_report?: boolean;
};

/** 웹에서 네이티브 Firebase로 전달하는 명령. SDK 이름이나 자유 속성은 받지 않는다. */
export type AnalyticsCommand =
  | { action: 'campaign'; campaign: AnalyticsCampaign }
  | { action: 'record'; command: RecordAnalyticsCommand }
  | { action: 'track'; event: NativeAnalyticsEvent }
  | { action: 'identify'; userId: number }
  | { action: 'reset' }
  | { action: 'setUserProperties'; properties: AnalyticsUserProperties };

/** 시간은 각 런타임의 단일 소유자가 계산한다. 입력값·이미지·위치·오류 메시지는 받지 않는다. */
export type RecordAnalyticsCommand = { sessionId: string } & (
  | { operation: 'start' | 'cancelled' | 'abandon' }
  | { operation: 'step'; step: AnalyticsRecordStep }
  | { operation: 'method'; method: AnalyticsRecordMethod }
  | { operation: 'sticker'; stickerType: Exclude<AnalyticsStickerType, 'none'> }
  | { operation: 'completed'; method: AnalyticsRecordMethod; stickerType: AnalyticsStickerType }
  | { operation: 'failed'; errorType: AnalyticsEventProperties['record_save_failed']['error_type'] }
);

type WithoutSession<T> = T extends { sessionId: string } ? Omit<T, 'sessionId'> : never;
export type RecordAnalyticsOperation = WithoutSession<RecordAnalyticsCommand>;
