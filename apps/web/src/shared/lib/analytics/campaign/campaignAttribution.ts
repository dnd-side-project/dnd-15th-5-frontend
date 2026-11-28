import {
  isCampaignTrackingParameter,
  parseAnalyticsCampaignParameters,
} from '@chapchap/shared/analytics';

let captured = false;

/** SDK가 자유 UTM·광고 클릭 ID를 자동 해석하기 전에 주소에서 제거한다. 기능용 query는 보존한다. */
export const captureInitialAnalyticsCampaign = () => {
  if (captured) return null;
  captured = true;
  const url = new URL(window.location.href);
  const campaign =
    url.origin === 'https://chapchap.kr'
      ? parseAnalyticsCampaignParameters(url.searchParams)
      : null;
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
      captured = false;
      throw new Error('Analytics URL preparation failed');
    }
  }
  return campaign;
};

export const resetCampaignAttributionForTest = () => {
  captured = false;
};
