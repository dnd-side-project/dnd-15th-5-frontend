import {
  createAnalyticsCampaignQuery,
  isCampaignTrackingParameter,
} from '@chapchap/shared/analytics';

import type { AnalyticsCampaignCode } from '@chapchap/shared/analytics';

/** 수신자의 공유 페이지 경로는 유지하고 캠페인에는 고정 코드만 붙인다. */
export const createAnalyticsCampaignUrl = (url: string, code: AnalyticsCampaignCode) => {
  const target = new URL(url);
  if (!['https:', 'http:'].includes(target.protocol)) throw new Error('Invalid campaign link');
  for (const key of [...target.searchParams.keys()])
    if (isCampaignTrackingParameter(key)) target.searchParams.delete(key);
  for (const [key, value] of new URLSearchParams(createAnalyticsCampaignQuery(code)))
    target.searchParams.set(key, value);
  return target.href;
};
