import { SPENDING_CATEGORIES } from '../../common/constants';
import { isAnalyticsCampaign } from '../campaign/campaignRules';

import { ANALYTICS_SCREEN_NAMES } from './constants';

import type {
  AnalyticsCommand,
  AnalyticsTasteType,
  RecordAnalyticsCommand,
  AnalyticsEventName,
  AnalyticsUserProperties,
  NativeAnalyticsEvent,
} from './types';

type Validator = (value: unknown) => boolean;
const oneOf =
  (...values: readonly string[]): Validator =>
  (value) =>
    typeof value === 'string' && values.includes(value);
const isNonNegativeNumber: Validator = (value) =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0;
const isCount: Validator = (value) => isNonNegativeNumber(value) && Number.isSafeInteger(value);
const isBoolean: Validator = (value) => typeof value === 'boolean';
const isSessionId: Validator = (value) =>
  typeof value === 'string' &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
const method = oneOf('manual', 'receipt');
const stickerType = oneOf('basic', 'custom');
const completionStickerType = oneOf('basic', 'custom', 'none');
export const isAnalyticsTasteType = (value: unknown): value is AnalyticsTasteType =>
  typeof value === 'string' && /^[RN][HW][DM][PF]$/.test(value);
const step = oneOf(
  'method',
  'sticker',
  'camera',
  'crop',
  'processing',
  'form',
  'place_search',
  'receipt_confirm'
);
const session = { record_session_id: isSessionId };
const duration = { ...session, duration_sec: isNonNegativeNumber };

const isDate: Validator = (value) => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(value);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
};

const EVENT_SCHEMAS: Record<AnalyticsEventName, Record<string, Validator>> = {
  app_opened: {},
  signup_completed: {},
  login: {},
  screen_view: {
    screen_name: oneOf(...Object.values(ANALYTICS_SCREEN_NAMES)),
  },
  record_started: session,
  record_method_selected: { ...session, method },
  record_step_viewed: { ...session, step },
  sticker_selected: { ...session, sticker_type: stickerType },
  record_completed: { ...duration, method, sticker_type: completionStickerType },
  record_cancelled: { ...duration, step },
  record_save_failed: {
    ...duration,
    error_type: oneOf(
      'network',
      'timeout',
      'validation',
      'unauthorized',
      'upload',
      'server',
      'unknown'
    ),
  },
  map_sticker_clicked: { category: oneOf(...SPENDING_CATEGORIES) },
  record_detail_viewed: {
    entry_source: oneOf('map', 'history', 'favorite_list', 'report', 'after_save'),
    is_past_record: isBoolean,
  },
  favorite_list_viewed: {},
  record_eligibility_checked: {
    eligibility_date: isDate,
    has_past_record: isBoolean,
  },
  report_viewed: {
    report_month: (value) => typeof value === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(value),
    record_count: isCount,
  },
  taste_card_viewed: { taste_type: isAnalyticsTasteType },
  share_clicked: { content_type: oneOf('report', 'taste_card', 'record') },
};

const isObject = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

/** 네이티브·웹 모두 같은 허용 목록으로 검사하고 추가 속성도 거부한다. */
export const isNativeAnalyticsEvent = (value: unknown): value is NativeAnalyticsEvent => {
  if (
    !isObject(value) ||
    typeof value.eventName !== 'string' ||
    !Object.hasOwn(EVENT_SCHEMAS, value.eventName)
  )
    return false;
  if (Object.keys(value).some((key) => key !== 'eventName' && key !== 'properties')) return false;
  const schema = EVENT_SCHEMAS[value.eventName as AnalyticsEventName];
  const properties = value.properties ?? {};
  if (!isObject(properties) || value.properties === null) return false;
  return (
    Object.keys(properties).every((key) => Object.hasOwn(schema, key)) &&
    Object.entries(schema).every(
      ([key, validate]) => Object.hasOwn(properties, key) && validate(properties[key])
    )
  );
};

/** 사용자 속성에도 자유 입력과 알 수 없는 필드가 섞이지 않게 제한한다. */
export const isAnalyticsUserProperties = (value: unknown): value is AnalyticsUserProperties => {
  if (!isObject(value)) return false;
  const schema: Record<string, Validator> = {
    signup_date: isDate,
    total_record_count: isCount,
    has_report: isBoolean,
  };
  return Object.entries(value).every(
    ([key, property]) => Object.hasOwn(schema, key) && schema[key]!(property)
  );
};

/** 계정·프로필·기록·GA 캠페인 명령을 브릿지 경계에서 검사하고 추가 필드를 거부한다. */
export const isAnalyticsCommand = (value: unknown): value is AnalyticsCommand => {
  if (!isObject(value)) return false;
  const hasOnly = (...keys: string[]) => Object.keys(value).every((key) => keys.includes(key));
  switch (value.action) {
    case 'campaign':
      return hasOnly('action', 'campaign') && isAnalyticsCampaign(value.campaign);
    case 'record':
      return hasOnly('action', 'command') && isRecordAnalyticsCommand(value.command);
    case 'track':
      return hasOnly('action', 'event') && isNativeAnalyticsEvent(value.event);
    case 'identify':
      return (
        hasOnly('action', 'userId') &&
        typeof value.userId === 'number' &&
        Number.isSafeInteger(value.userId) &&
        value.userId > 0
      );
    case 'reset':
      return hasOnly('action');
    case 'setUserProperties':
      return hasOnly('action', 'properties') && isAnalyticsUserProperties(value.properties);
    default:
      return false;
  }
};

/** UUID v4 기록 ID와 작업별 필수값을 검사한다. 오류 원문·입력값 등 추가 속성은 허용하지 않는다. */
export const isRecordAnalyticsCommand = (value: unknown): value is RecordAnalyticsCommand => {
  if (!isObject(value) || !isSessionId(value.sessionId)) return false;
  const schemas: Record<string, Record<string, Validator>> = {
    start: {},
    cancelled: {},
    abandon: {},
    step: { step },
    method: { method },
    sticker: { stickerType },
    completed: { method, stickerType: completionStickerType },
    failed: { errorType: EVENT_SCHEMAS.record_save_failed.error_type! },
  };
  if (typeof value.operation !== 'string' || !Object.hasOwn(schemas, value.operation)) return false;
  const schema = schemas[value.operation]!;
  return (
    Object.keys(value).every(
      (key) => key === 'sessionId' || key === 'operation' || Object.hasOwn(schema, key)
    ) && Object.entries(schema).every(([key, validate]) => validate(value[key]))
  );
};

/** SDK 전송 직전에도 같은 이벤트 속성 계약을 사용한다. */
export const getAnalyticsEventPropertyKeys = (eventName: string): readonly string[] | null =>
  Object.hasOwn(EVENT_SCHEMAS, eventName)
    ? Object.keys(EVENT_SCHEMAS[eventName as AnalyticsEventName])
    : null;
