import { getAnalyticsEventPropertyKeys, isNativeAnalyticsEvent } from '@chapchap/shared/analytics';

import { isHeatmapEvent, sanitizeHeatmapEvent } from './replayPolicy';

const METADATA = new Set([
  'token',
  'distinct_id',
  '$device_id',
  '$user_id',
  '$anon_distinct_id',
  '$insert_id',
  'time',
  '$lib_version',
  'mp_lib',
  '$os',
  '$browser',
  '$browser_version',
  '$screen_height',
  '$screen_width',
  '$device',
  '$mp_replay_id',
  'app',
  'analytics_environment',
  'device_id',
]);
const identifiers = new Set([
  'distinct_id',
  '$device_id',
  '$user_id',
  '$anon_distinct_id',
  '$insert_id',
  '$mp_replay_id',
  'device_id',
]);
const metadataValues: Record<string, RegExp> = {
  token: /^[a-zA-Z0-9_-]+$/,
  app: /^(web|mobile)$/,
  analytics_environment: /^(production|test)$/,
  mp_lib: /^web$/,
  $lib_version: /^\d+\.\d+\.\d+$/,
  $os: /^(Windows|Windows Phone|Mac OS X|iOS|Android|Linux|Chrome OS)$/,
  $browser:
    /^(Chrome|Chrome iOS|Safari|Mobile Safari|Firefox|Firefox iOS|Microsoft Edge|Opera|Opera Mini|Internet Explorer|Samsung Internet|Android Mobile|UC Browser|BlackBerry|Konqueror|Mozilla|Facebook Mobile|Instagram|TikTok|Google Search App|Yandex)$/,
  $browser_version: /^\d+(\.\d+)*$/,
  $device: /^(iPhone|iPad|iPod Touch|Android|Windows Phone|BlackBerry|Linux|Windows|Mac|Other)$/,
};

/** SDK 기본 속성·로컬 저장소의 속성까지 포함한 최종 전송 경계에서 허용 목록을 다시 적용한다. */
export const sanitizeMixpanelPayload = (payload: {
  event: string;
  properties: Record<string, unknown>;
}) => {
  const { event, properties } = payload;
  if (event === 'campaign_opened') return null;
  const safe: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(properties)) {
    if (!METADATA.has(key) || (typeof value !== 'string' && typeof value !== 'number')) continue;
    if (typeof value === 'number' && !Number.isFinite(value)) continue;
    if (
      typeof value === 'string' &&
      (value.length > 256 || (identifiers.has(key) && !/^[a-zA-Z0-9_$:-]+$/.test(value)))
    )
      continue;
    if (metadataValues[key] && (typeof value !== 'string' || !metadataValues[key].test(value)))
      continue;
    safe[key] = value;
  }
  if (isHeatmapEvent(event)) {
    const heatmap = sanitizeHeatmapEvent(event, properties);
    return heatmap ? { event, properties: { ...safe, ...heatmap } } : null;
  }
  if (event === '$identify')
    return typeof safe.distinct_id === 'string' && /^\d+$/.test(safe.distinct_id)
      ? { event, properties: safe }
      : null;
  const keys = getAnalyticsEventPropertyKeys(event);
  if (!keys) return null;
  const eventProperties = Object.fromEntries(
    keys.filter((key) => Object.hasOwn(properties, key)).map((key) => [key, properties[key]])
  );
  if (!isNativeAnalyticsEvent({ eventName: event, properties: eventProperties })) return null;
  return { event, properties: { ...safe, ...eventProperties } };
};
