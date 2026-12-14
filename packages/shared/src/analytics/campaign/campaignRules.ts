/** 캠페인은 이 목록에 등록한 코드만 사용한다. 사용자·공유 토큰·검색어로 만들지 않는다. */
export const ANALYTICS_CAMPAIGNS = {
  instagram_profile: { source: 'instagram', medium: 'social', campaign: 'instagram_profile' },
  instagram_story: { source: 'instagram', medium: 'social', campaign: 'instagram_story' },
  kakao_taste_card: { source: 'kakao', medium: 'share', campaign: 'kakao_taste_card' },
  qr_poster: { source: 'qr', medium: 'offline', campaign: 'qr_poster' },
  external_link: { source: 'external', medium: 'referral', campaign: 'external_link' },
} as const;
export type AnalyticsCampaignCode = keyof typeof ANALYTICS_CAMPAIGNS;
export type AnalyticsCampaign = (typeof ANALYTICS_CAMPAIGNS)[AnalyticsCampaignCode];

/** 등록한 source·medium·campaign 조합만 허용하며 추가 필드와 자유 입력은 거부한다. */
export const isAnalyticsCampaign = (value: unknown): value is AnalyticsCampaign => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const record = value as Record<string, unknown>;
  if (
    Object.keys(record).length !== 3 ||
    Object.keys(record).some((key) => !['source', 'medium', 'campaign'].includes(key)) ||
    typeof record.campaign !== 'string' ||
    !Object.hasOwn(ANALYTICS_CAMPAIGNS, record.campaign)
  )
    return false;
  const expected = ANALYTICS_CAMPAIGNS[record.campaign as AnalyticsCampaignCode];
  return record.source === expected.source && record.medium === expected.medium;
};

/** SDK 초기화 전 주소에서 제거해야 할 UTM·광고 클릭 식별자 키인지 판단한다. */
export const isCampaignTrackingParameter = (key: string) =>
  /^utm_/i.test(key) || /^(gclid|dclid|gbraid|wbraid|fbclid|msclkid|_gl)$/i.test(key);

/**
 * 각 플랫폼이 해석한 query에서 등록된 세 필드의 정확한 조합만 반환한다.
 * UTM 누락·중복·미지원 필드가 있으면 일부 값을 살리지 않고 캠페인 전체를 거부한다.
 */
export const parseAnalyticsCampaignParameters = (
  parameters: Iterable<readonly [string, string]>
): AnalyticsCampaign | null => {
  const values = [...parameters];
  const allowedKeys = ['utm_source', 'utm_medium', 'utm_campaign'];
  if (
    values.some(
      ([key]) =>
        /^utm_/i.test(key) &&
        (!allowedKeys.includes(key) ||
          values.filter(([candidate]) => candidate === key).length !== 1)
    )
  )
    return null;
  const params = new Map(values);
  const campaign = {
    source: params.get('utm_source'),
    medium: params.get('utm_medium'),
    campaign: params.get('utm_campaign'),
  };
  return isAnalyticsCampaign(campaign) ? campaign : null;
};

/** 웹·앱·공유 링크가 같은 규칙을 사용하도록 등록된 코드의 UTM query를 생성한다. */
export const createAnalyticsCampaignQuery = (code: AnalyticsCampaignCode) => {
  if (!Object.hasOwn(ANALYTICS_CAMPAIGNS, code)) throw new Error('Invalid campaign link');
  const campaign = ANALYTICS_CAMPAIGNS[code];
  return `utm_source=${encodeURIComponent(campaign.source)}&utm_medium=${encodeURIComponent(campaign.medium)}&utm_campaign=${encodeURIComponent(campaign.campaign)}`;
};

/** App Store의 캠페인별 다운로드 집계용이다. 설치 후 앱에 UTM을 전달하는 기능은 아니다. */
export const createCampaignAppStoreUrl = (code: AnalyticsCampaignCode, providerToken: string) => {
  if (!Object.hasOwn(ANALYTICS_CAMPAIGNS, code) || !/^\d{1,20}$/.test(providerToken))
    throw new Error('Invalid App Store campaign');
  return `https://apps.apple.com/app/id6813036199?pt=${providerToken}&ct=${code}&mt=8`;
};
