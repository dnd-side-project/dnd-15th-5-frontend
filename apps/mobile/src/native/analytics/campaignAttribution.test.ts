import { ANALYTICS_CAMPAIGNS, createAnalyticsCampaignQuery } from '@chapchap/shared/analytics';

import { trackNativeAnalyticsEvent } from '@/shared/lib/analytics';

import { handleNativeCampaignUrl } from './campaignAttribution';
import { isFirebaseAnalyticsEnabled } from './environment';

jest.mock('@/shared/lib/analytics', () => ({ trackNativeAnalyticsEvent: jest.fn() }));
jest.mock('./environment', () => ({ isFirebaseAnalyticsEnabled: jest.fn() }));
beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(isFirebaseAnalyticsEnabled).mockReturnValue(true);
});
it('설치된 앱의 cold/warm 진입 경로를 안전한 캠페인 이벤트로 전달한다', () => {
  expect(
    handleNativeCampaignUrl(`chapchap://campaign?${createAnalyticsCampaignQuery('qr_poster')}`)
  ).toBe(true);
  expect(trackNativeAnalyticsEvent).toHaveBeenCalledWith(
    'campaign_opened',
    ANALYTICS_CAMPAIGNS.qr_poster
  );
});
it('알 수 없는 UTM과 비운영·Android 설정은 전송하지 않고 OAuth 등 다른 링크는 건드리지 않는다', () => {
  expect(handleNativeCampaignUrl('chapchap://oauth/callback?utm_campaign=qr_poster')).toBe(false);
  expect(handleNativeCampaignUrl('chapchap://campaign?utm_source=private')).toBe(true);
  jest.mocked(isFirebaseAnalyticsEnabled).mockReturnValue(false);
  handleNativeCampaignUrl(`chapchap://campaign?${createAnalyticsCampaignQuery('qr_poster')}`);
  expect(trackNativeAnalyticsEvent).not.toHaveBeenCalled();
});
