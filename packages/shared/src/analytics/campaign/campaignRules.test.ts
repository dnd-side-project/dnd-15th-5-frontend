import { isAnalyticsCommand } from '../contracts/guards';

import {
  ANALYTICS_CAMPAIGNS,
  createAnalyticsCampaignQuery,
  createCampaignAppStoreUrl,
  isAnalyticsCampaign,
  parseAnalyticsCampaignParameters,
} from './campaignRules';

const parameters = (code: keyof typeof ANALYTICS_CAMPAIGNS): [string, string][] => {
  const value = ANALYTICS_CAMPAIGNS[code];
  return [
    ['utm_source', value.source],
    ['utm_medium', value.medium],
    ['utm_campaign', value.campaign],
  ];
};
describe('허용한 캠페인 코드', () => {
  it.each(Object.entries(ANALYTICS_CAMPAIGNS))(
    '%s의 키·값 조합만 GA 캠페인 명령으로 허용한다',
    (code, campaign) => {
      expect(
        parseAnalyticsCampaignParameters(parameters(code as keyof typeof ANALYTICS_CAMPAIGNS))
      ).toEqual(campaign);
      expect(createAnalyticsCampaignQuery(code as keyof typeof ANALYTICS_CAMPAIGNS)).toBe(
        `utm_source=${campaign.source}&utm_medium=${campaign.medium}&utm_campaign=${campaign.campaign}`
      );
      expect(
        isAnalyticsCommand({
          action: 'campaign',
          campaign,
        })
      ).toBe(true);
    }
  );
  it('개인정보·추가 필드·조합 변경·중복 UTM은 거부한다', () => {
    for (const invalid of [
      [...parameters('instagram_profile'), ['utm_content', 'private@example.com']],
      [...parameters('instagram_profile'), ['utm_source', 'instagram']],
      [
        ['utm_source', 'private@example.com'],
        ['utm_medium', 'social'],
        ['utm_campaign', 'instagram_profile'],
      ],
      [
        ['utm_source', 'qr'],
        ['utm_medium', 'social'],
        ['utm_campaign', 'qr_poster'],
      ],
    ] as [string, string][][])
      expect(parseAnalyticsCampaignParameters(invalid)).toBeNull();
    expect(isAnalyticsCampaign({ ...ANALYTICS_CAMPAIGNS.qr_poster, email: 'private' })).toBe(false);
    expect(
      isAnalyticsCommand({
        action: 'campaign',
        campaign: { ...ANALYTICS_CAMPAIGNS.qr_poster, email: 'private' },
      })
    ).toBe(false);
    expect(
      isAnalyticsCommand({
        action: 'campaign',
        campaign: ANALYTICS_CAMPAIGNS.qr_poster,
        extra: 'private',
      })
    ).toBe(false);
    expect(isAnalyticsCampaign({ source: 'qr', medium: 'offline', campaign: '__proto__' })).toBe(
      false
    );
  });
  it('App Store 링크에는 고정 앱·캠페인·검증된 provider token만 사용한다', () => {
    expect(createCampaignAppStoreUrl('qr_poster', '123456')).toBe(
      'https://apps.apple.com/app/id6813036199?pt=123456&ct=qr_poster&mt=8'
    );
    expect(() => createCampaignAppStoreUrl('qr_poster', 'private@example.com')).toThrow(
      'Invalid App Store campaign'
    );
  });
});
