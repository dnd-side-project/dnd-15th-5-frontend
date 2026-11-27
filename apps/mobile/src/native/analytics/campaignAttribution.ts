import { parseAnalyticsCampaignParameters } from '@chapchap/shared/analytics';

import { trackNativeAnalyticsEvent } from '@/shared/lib/analytics';

import { isFirebaseAnalyticsEnabled } from './environment';

/** 설치된 앱의 직접 캠페인 링크다. 스토어를 거친 설치 유입으로 추정하지 않는다. */
export const handleNativeCampaignUrl = (url: string) => {
  try {
    const target = new URL(
      url,
      url.startsWith('/campaign') && !url.startsWith('//') ? 'chapchap:///' : undefined
    );
    if (
      target.protocol !== 'chapchap:' ||
      target.username ||
      target.password ||
      target.port ||
      !(
        (target.hostname === 'campaign' && (target.pathname === '' || target.pathname === '/')) ||
        (!target.hostname && target.pathname === '/campaign')
      )
    )
      return false;
    const campaign = parseAnalyticsCampaignParameters(target.searchParams);
    if (campaign && isFirebaseAnalyticsEnabled())
      trackNativeAnalyticsEvent('campaign_opened', campaign);
    return true;
  } catch {
    return false;
  }
};
