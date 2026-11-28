/** @jest-environment-options {"url":"https://chapchap.kr/"} */
import { ANALYTICS_CAMPAIGNS } from '@chapchap/shared/analytics';
import mixpanel from 'mixpanel-browser';

import { initializeAnalytics, resetUser, trackEvent } from '@/shared/lib/analytics';
import { resetGoogleAnalyticsForTest } from '@/shared/lib/analytics/ga/googleAnalyticsClient';
import { resetAnalyticsForTest } from '@/shared/lib/analytics/mixpanel/mixpanelClient';
import { isNativeApp, notifyNative } from '@/shared/lib/bridge';

import { createAnalyticsCampaignUrl } from './campaignLinks';
import { resetInitialCampaignForTest } from './initialCampaign';

jest.mock('mixpanel-browser', () => ({
  __esModule: true,
  default: { init: jest.fn(), register: jest.fn(), track: jest.fn(), reset: jest.fn() },
}));
jest.mock('@/shared/lib/env', () => ({
  ANALYTICS_ENABLED: true,
  APP_ENVIRONMENT: 'test',
  IS_DEVELOPMENT: false,
  MIXPANEL_PROJECT_TOKEN: 'test-token',
  MIXPANEL_REPLAY_ENABLED: false,
  MIXPANEL_SESSION_REPLAY_PERCENT: 0,
  GA_MEASUREMENT_ID: 'G-TEST123',
}));
jest.mock('@/shared/lib/bridge', () => ({
  isNativeApp: jest.fn(() => false),
  notifyNative: jest.fn(),
}));
const sdk = jest.mocked(mixpanel);
const layer = () =>
  ((window as unknown as { dataLayer: IArguments[] }).dataLayer ?? []).map((args) =>
    Array.from(args)
  );
beforeEach(() => {
  jest.clearAllMocks();
  resetInitialCampaignForTest();
  resetAnalyticsForTest();
  resetGoogleAnalyticsForTest();
  jest.mocked(isNativeApp).mockReturnValue(false);
  document.getElementById('chapchap-google-analytics')?.remove();
  Object.assign(window, { dataLayer: [], gtag: undefined });
  history.replaceState(null, '', '/');
});
afterEach(() => jest.restoreAllMocks());

it('유입은 GA에 한 번만 전송하고 Mixpanel 후속 기록에 출처를 붙이지 않는다', () => {
  history.replaceState(
    { returnTo: '/home' },
    '',
    createAnalyticsCampaignUrl('https://chapchap.kr/?yearMonth=2026-11#intro', 'instagram_profile')
  );
  initializeAnalytics();
  initializeAnalytics();
  expect(location.search).toBe('?yearMonth=2026-11');
  expect(location.hash).toBe('#intro');
  expect(history.state).toEqual({ returnTo: '/home' });
  expect(
    layer().filter((args) => args[0] === 'event' && args[1] === 'campaign_details')
  ).toHaveLength(1);
  expect(sdk.track).not.toHaveBeenCalled();
  expect(layer()).toContainEqual([
    'config',
    'G-TEST123',
    expect.objectContaining({
      campaign_source: 'instagram',
      campaign_medium: 'social',
      campaign_name: 'instagram_profile',
    }),
  ]);
  expect(layer()).toContainEqual([
    'event',
    'campaign_details',
    ANALYTICS_CAMPAIGNS.instagram_profile,
  ]);
  trackEvent('record_started', { record_session_id: 'a6ef01b2-c347-401a-9dbc-25d68dc77042' });
  expect(sdk.track).toHaveBeenLastCalledWith('record_started', {
    record_session_id: 'a6ef01b2-c347-401a-9dbc-25d68dc77042',
  });
  resetUser();
  trackEvent('app_opened');
  expect(sdk.track).toHaveBeenLastCalledWith('app_opened', {});
});

it('등록되지 않은 자유 UTM을 SDK에 넘기지 않는다', () => {
  history.replaceState(
    null,
    '',
    '/?utm_source=UNSAFE_9Q%40example.com&utm_medium=social&utm_campaign=instagram_profile&gclid=UNSAFE_9Q'
  );
  initializeAnalytics();
  expect(location.search).toBe('');
  expect(sdk.track).not.toHaveBeenCalled();
  expect(JSON.stringify([sdk.init.mock.calls, layer()])).not.toContain('UNSAFE_9Q');
});

it('주소 정리가 불가능하면 SDK 초기화 자체를 건너뛴다', () => {
  history.replaceState(null, '', createAnalyticsCampaignUrl(location.href, 'qr_poster'));
  jest.spyOn(history, 'replaceState').mockImplementation(() => {
    throw new Error('history');
  });
  initializeAnalytics();
  initializeAnalytics();
  expect(sdk.init).not.toHaveBeenCalled();
  expect(document.getElementById('chapchap-google-analytics')).toBeNull();
});

it('WebView의 캠페인 링크는 Firebase 브릿지로만 전송한다', () => {
  jest.mocked(isNativeApp).mockReturnValue(true);
  history.replaceState(null, '', createAnalyticsCampaignUrl(location.href, 'qr_poster'));
  initializeAnalytics();
  initializeAnalytics();
  expect(notifyNative).toHaveBeenCalledTimes(1);
  expect(notifyNative).toHaveBeenCalledWith('analyticsCommand', {
    action: 'campaign',
    campaign: ANALYTICS_CAMPAIGNS.qr_poster,
  });
  expect(sdk.track).not.toHaveBeenCalled();
});
