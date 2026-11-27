import {
  isAnalyticsCampaign,
  isCampaignTrackingParameter,
  parseAnalyticsCampaignParameters,
} from '@chapchap/shared/analytics';

import type { AnalyticsCampaign } from '@chapchap/shared/analytics';

let current: AnalyticsCampaign | null = null;
let captured = false;

/** 원본 URL·referrer는 저장하지 않고 이번 문서 진입의 검증된 캠페인만 메모리에 보관한다. */
export const setCurrentAnalyticsCampaign = (campaign: unknown) => {
  current = isAnalyticsCampaign(campaign) ? { ...campaign } : null;
};
export const getCurrentAnalyticsCampaign = () => current;
/** SDK가 자유 UTM·광고 클릭 ID를 자동 해석하기 전에 주소에서 제거한다. 기능용 query는 보존한다. */
export const captureInitialAnalyticsCampaign = () => {
  if (captured) return null;
  captured = true;
  const url = new URL(window.location.href);
  const campaign =
    url.origin === 'https://chapchap.kr'
      ? parseAnalyticsCampaignParameters(url.searchParams)
      : null;
  setCurrentAnalyticsCampaign(campaign);
  let changed = false;
  for (const key of [...url.searchParams.keys()]) {
    if (isCampaignTrackingParameter(key)) {
      url.searchParams.delete(key);
      changed = true;
    }
  }
  if (changed) {
    try {
      window.history.replaceState(
        window.history.state,
        '',
        `${url.pathname}${url.search}${url.hash}`
      );
    } catch {
      setCurrentAnalyticsCampaign(null);
      captured = false;
      throw new Error('Analytics URL preparation failed');
    }
  }
  return campaign;
};

export const resetCampaignAttributionForTest = () => {
  current = null;
  captured = false;
};
