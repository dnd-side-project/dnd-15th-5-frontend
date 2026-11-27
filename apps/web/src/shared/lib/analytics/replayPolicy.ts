import { ROUTE_PATHS } from '@/shared/constants/routePaths';

/** 사용자 사진·위치·금액·DOM 속성을 텍스트 마스킹과 별도로 차단한다. */
export const REPLAY_BLOCK_SELECTOR = [
  'img',
  'video',
  'audio',
  'canvas',
  'iframe',
  'object',
  'embed',
  'svg image',
  'input',
  'textarea',
  'select',
  '[contenteditable]',
  '[aria-hidden="true"]',
  '[role="alert"]',
  '[data-visit-id]',
  '[data-mp-block]',
  '[data-mp-mask]',
  '[data-analytics-private]',
  '.gm-style',
  '[style*="url"]',
  '[aria-label]:not([data-analytics-public])',
  '[title]:not([data-analytics-public])',
  'a[href]:not([data-analytics-public])',
].join(', ');

const REPLAY_PATHS = new Set<string>([
  ROUTE_PATHS.home,
  ROUTE_PATHS.record,
  ROUTE_PATHS.report,
  ROUTE_PATHS.monthlyReport,
]);
export const getReplayPath = (url: string) => {
  try {
    const target = new URL(url);
    return target.origin === 'https://chapchap.kr' &&
      !target.search &&
      !target.hash &&
      REPLAY_PATHS.has(target.pathname)
      ? target.pathname
      : null;
  } catch {
    return null;
  }
};

/** 히트맵은 사용자 입력 대신 이 고정된 조작부만 식별한다. */
export const REPLAY_CONTROL_IDS = [
  'record.source.camera',
  'record.source.gallery',
  'record.source.basic',
  'record.sticker.confirm',
  'record.save',
  'report.share.open',
  'report.month.open',
  'report.month.older',
  'report.month.newer',
  'bottom-navigation-record',
  'map.search.open',
] as const;
const CONTROL_IDS = new Set<string>(REPLAY_CONTROL_IDS);
const HEATMAP_EVENTS = new Set([
  '$mp_click',
  '$mp_rage_click',
  '$mp_dead_click',
  '$mp_web_page_view',
  '$mp_page_leave',
]);
const NUMERIC_PROPERTIES = [
  '$clientX',
  '$clientY',
  '$pageX',
  '$pageY',
  '$screenX',
  '$screenY',
  '$viewportHeight',
  '$viewportWidth',
  '$pageHeight',
  '$pageWidth',
  '$max_scroll_view_depth',
  '$max_scroll_percentage',
  '$fold_line_percentage',
  '$scroll_height',
];

/** SDK 자동 히트맵 속성의 자유 텍스트·URL·DOM 속성을 전송 직전에 버린다. */
export const sanitizeHeatmapEvent = (event: string, properties: Record<string, unknown>) => {
  if (!HEATMAP_EVENTS.has(event)) return null;
  const path =
    typeof properties.$pathname === 'string'
      ? getReplayPath(`https://chapchap.kr${properties.$pathname}`)
      : null;
  if (!path || properties.$captured_for_heatmap !== true) return null;
  const safe: Record<string, unknown> = {
    $pathname: path,
    $current_url: `https://chapchap.kr${path}`,
    $captured_for_heatmap: true,
  };
  for (const key of NUMERIC_PROPERTIES) {
    const value = properties[key];
    if (typeof value === 'number' && Number.isFinite(value) && value >= 0) safe[key] = value;
  }
  if (event.includes('click')) {
    const elements = Array.isArray(properties.$elements) ? properties.$elements : [];
    const control = elements.find(
      (element) =>
        element &&
        typeof element === 'object' &&
        CONTROL_IDS.has(String(element['$attr-data-analytics-id']))
    );
    if (!control) return null;
    safe['$el_attr__data-analytics-id'] = control['$attr-data-analytics-id'];
    safe.$elements = elements
      .filter((element) => element && typeof element === 'object')
      .map((element) => {
        const item: Record<string, unknown> = {};
        if (
          typeof element.$tag_name === 'string' &&
          /^(button|a|div|span|svg|path|section|main|body|html)$/.test(element.$tag_name)
        )
          item.$tag_name = element.$tag_name;
        for (const key of ['$nth_child', '$nth_of_type'])
          if (Number.isSafeInteger(element[key]) && element[key] >= 0) item[key] = element[key];
        if (CONTROL_IDS.has(String(element['$attr-data-analytics-id'])))
          item['$attr-data-analytics-id'] = element['$attr-data-analytics-id'];
        return item;
      });
  }
  return safe;
};

export const isHeatmapEvent = (name: string) => HEATMAP_EVENTS.has(name);
