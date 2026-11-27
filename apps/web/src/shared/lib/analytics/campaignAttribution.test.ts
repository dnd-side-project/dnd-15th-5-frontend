/** @jest-environment-options {"url":"https://chapchap.kr/"} */
import { ANALYTICS_CAMPAIGNS } from '@chapchap/shared/analytics';

import {
  captureInitialAnalyticsCampaign,
  getCurrentAnalyticsCampaign,
  resetCampaignAttributionForTest,
  setCurrentAnalyticsCampaign,
} from './campaignAttribution';
import { createAnalyticsCampaignUrl } from './campaignLinks';
import { sanitizeMixpanelPayload } from './mixpanelPrivacy';

beforeEach(() => {
  resetCampaignAttributionForTest();
  history.replaceState(null, '', '/');
});
afterEach(() => {
  jest.restoreAllMocks();
  resetCampaignAttributionForTest();
});

it('최종 Mixpanel 전송 경계에서도 유입 이벤트 자체를 차단한다', () => {
  expect(
    sanitizeMixpanelPayload({
      event: 'campaign_opened',
      properties: ANALYTICS_CAMPAIGNS.qr_poster,
    })
  ).toBeNull();
});

it('SDK 초기화 전에 자유 UTM·광고 클릭 ID를 지우고 기능 query와 history state는 유지한다', () => {
  history.replaceState(
    { auth: 'keep' },
    '',
    '/share/token?utm_source=private%40example.com&utm_content=private&gclid=private&yearMonth=2026-11'
  );
  expect(captureInitialAnalyticsCampaign()).toBeNull();
  expect(location.search).toBe('?yearMonth=2026-11');
  expect(history.state).toEqual({ auth: 'keep' });
  expect(getCurrentAnalyticsCampaign()).toBeNull();
});

it('유효한 진입은 한 번만 반환하고 GA 초기 설정용 캠페인만 보관한다', () => {
  history.replaceState(null, '', createAnalyticsCampaignUrl(location.href, 'instagram_profile'));
  expect(captureInitialAnalyticsCampaign()).toEqual(ANALYTICS_CAMPAIGNS.instagram_profile);
  expect(captureInitialAnalyticsCampaign()).toBeNull();
  expect(getCurrentAnalyticsCampaign()).toEqual(ANALYTICS_CAMPAIGNS.instagram_profile);
  setCurrentAnalyticsCampaign(null);
  expect(getCurrentAnalyticsCampaign()).toBeNull();
});

it.each(['private@example.com', 'instagram'])(
  '저장소·SDK가 섞은 캠페인 속성은 유효 여부와 무관하게 제거한다: %s',
  (source) => {
    expect(
      sanitizeMixpanelPayload({
        event: 'app_opened',
        properties: {
          attribution_source: source,
          attribution_medium: 'social',
          attribution_campaign: 'instagram_profile',
        },
      })
    ).toEqual({ event: 'app_opened', properties: {} });
  }
);

it('주소 정리에 실패하면 재시도에도 오류를 내고 수집을 허용하지 않는다', () => {
  history.replaceState(null, '', createAnalyticsCampaignUrl(location.href, 'qr_poster'));
  jest.spyOn(history, 'replaceState').mockImplementation(() => {
    throw new Error('browser');
  });
  expect(() => captureInitialAnalyticsCampaign()).toThrow('Analytics URL preparation failed');
  expect(() => captureInitialAnalyticsCampaign()).toThrow('Analytics URL preparation failed');
  expect(getCurrentAnalyticsCampaign()).toBeNull();
});
