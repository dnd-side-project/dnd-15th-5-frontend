import { isCampaignTrackingParameter } from '@chapchap/shared/analytics';

export type OrganicSearchEntry = {
  source: 'google' | 'naver';
  referrer: string;
};

/** 검색어·경로를 전송하지 않고 검토한 검색 호스트를 고정 출처로 변환한다. */
export const resolveOrganicSearchEntry = (
  referrer: string,
  landingUrl: URL
): OrganicSearchEntry | null => {
  // NOTE: 명시적/잘못된 UTM과 광고 클릭을 자연 검색으로 다시 분류하지 않는다.
  if ([...landingUrl.searchParams.keys()].some(isCampaignTrackingParameter)) return null;
  try {
    const url = new URL(referrer);
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || url.port)
      return null;
    if (
      ['google.com', 'www.google.com', 'google.co.kr', 'www.google.co.kr'].includes(url.hostname) &&
      ['/', '/search', '/url'].includes(url.pathname)
    )
      return { source: 'google', referrer: 'https://www.google.com/' };
    if (['search.naver.com', 'm.search.naver.com'].includes(url.hostname))
      return { source: 'naver', referrer: 'https://search.naver.com/' };
  } catch {
    // 빈 값·잘못된 주소는 출처를 추정하지 않는다.
  }
  return null;
};
