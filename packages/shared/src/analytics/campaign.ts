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

export const isCampaignTrackingParameter = (key: string) =>
  /^utm_/i.test(key) || /^(gclid|dclid|gbraid|wbraid|fbclid|msclkid|_gl)$/i.test(key);

/** URL 해석은 각 플랫폼이 담당하고 공통 계층에는 query의 키·값만 전달한다. */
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
