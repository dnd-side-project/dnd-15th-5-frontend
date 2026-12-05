import {
  isCampaignTrackingParameter,
  parseAnalyticsCampaignParameters,
} from '@chapchap/shared/analytics';

import { resolveOrganicSearchEntry } from './organicSearchReferrer';

let captured = false;

/**
 * 최초 진입의 허용 UTM·검색 출처를 문서당 한 번 반환하고 추적 파라미터를 주소에서 지운다.
 * 기능용 query·hash·history state는 유지하며 원본 URL이나 캠페인 값을 별도로 저장하지 않는다.
 * 주소 정리에 실패하면 예외를 던지고 다음 초기화도 주소 정리를 다시 시도하게 한다.
 */
export const captureInitialAnalyticsAcquisition = () => {
  if (captured) return null;
  captured = true;
  const url = new URL(window.location.href);
  const campaign =
    url.origin === 'https://chapchap.kr'
      ? parseAnalyticsCampaignParameters(url.searchParams)
      : null;
  const organicSearch =
    url.origin === 'https://chapchap.kr' ? resolveOrganicSearchEntry(document.referrer, url) : null;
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
  return { campaign, organicSearch };
};

/** 테스트 간 최초 진입 처리 여부를 초기화한다. 운영 로그아웃에서는 재수집하지 않는다. */
export const resetInitialAcquisitionForTest = () => {
  captured = false;
};
