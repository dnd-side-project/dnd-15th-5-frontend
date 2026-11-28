export {
  ANALYTICS_EVENTS,
  ANALYTICS_SCREEN_NAMES,
  NATIVE_ANALYTICS_EVENT,
  NATIVE_ANALYTICS_VISIBILITY_EVENT,
} from './contracts/constants';
export {
  isNativeAnalyticsEvent,
  isAnalyticsUserProperties,
  isAnalyticsCommand,
  isRecordAnalyticsCommand,
  isAnalyticsTasteType,
  getAnalyticsEventPropertyKeys,
} from './contracts/guards';
export type {
  AnalyticsCommand,
  AnalyticsEventArguments,
  AnalyticsEventName,
  AnalyticsEventProperties,
  AnalyticsScreenName,
  AnalyticsUserProperties,
  NativeAnalyticsEvent,
  RecordAnalyticsCommand,
  RecordAnalyticsOperation,
  AnalyticsTasteType,
  AnalyticsRecordStep,
  AnalyticsStickerType,
} from './contracts/types';
export {
  toGoogleAnalyticsEvent,
  toGoogleAnalyticsUserProperties,
} from './ga/googleAnalyticsMapping';

export { createRecordAnalyticsSession, createRecordSessionId } from './record/recordSession';
export { getAnalyticsErrorType } from './record/recordError';
export { isPastAnalyticsRecord } from './record/recordDate';
export {
  ANALYTICS_CAMPAIGNS,
  isAnalyticsCampaign,
  parseAnalyticsCampaignParameters,
  isCampaignTrackingParameter,
  createAnalyticsCampaignQuery,
  createCampaignAppStoreUrl,
} from './campaign/campaignRules';
export type { AnalyticsCampaign, AnalyticsCampaignCode } from './campaign/campaignRules';
