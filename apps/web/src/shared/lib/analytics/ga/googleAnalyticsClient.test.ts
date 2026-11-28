/** @jest-environment-options {"url":"https://chapchap.kr/home/private-id?token=secret"} */
import { isAnalyticsCollectionEnabled } from '@/shared/lib/analytics/core/collectionPolicy';
import { isNativeApp, notifyNative } from '@/shared/lib/bridge';

import {
  initializeGoogleAnalytics,
  resetGoogleAnalyticsForTest,
  sendGoogleAnalyticsCommand,
} from './googleAnalyticsClient';

jest.mock('@/shared/lib/bridge', () => ({ isNativeApp: jest.fn(), notifyNative: jest.fn() }));
jest.mock('@/shared/lib/analytics/core/collectionPolicy', () => ({
  isAnalyticsCollectionEnabled: jest.fn(),
}));
jest.mock('@/shared/lib/env', () => ({ GA_MEASUREMENT_ID: 'G-TEST123' }));
const native = jest.mocked(isNativeApp);
const enabled = jest.mocked(isAnalyticsCollectionEnabled);
const layer = () =>
  (window as unknown as Window & { dataLayer: Array<ArrayLike<unknown>> }).dataLayer.map((args) =>
    Array.from(args)
  );

describe('웹 GA와 Firebase 브릿지', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    resetGoogleAnalyticsForTest();
    native.mockReturnValue(false);
    enabled.mockReturnValue(true);
    document.getElementById('chapchap-google-analytics')?.remove();
    Object.assign(window, { dataLayer: [], gtag: undefined });
  });
  it('일반 웹에서만 태그를 한 번 설치하고 URL·자동 페이지뷰·광고 수집을 제한한다', () => {
    initializeGoogleAnalytics();
    initializeGoogleAnalytics();
    expect(document.querySelectorAll('#chapchap-google-analytics')).toHaveLength(1);
    expect(layer()).toContainEqual([
      'config',
      'G-TEST123',
      expect.objectContaining({
        page_location: 'https://chapchap.kr/',
        page_referrer: '',
        send_page_view: false,
        allow_google_signals: false,
      }),
    ]);
    expect(JSON.stringify(layer())).not.toContain('secret');
  });
  it('공통 화면 조회를 웹에서는 page_view로 전송한다', () => {
    initializeGoogleAnalytics();
    sendGoogleAnalyticsCommand({
      action: 'track',
      event: { eventName: 'screen_view', properties: { screen_name: 'MAP_Main' } },
    });
    expect(layer()).toContainEqual([
      'event',
      'page_view',
      { screen_name: 'MAP_Main', page_title: 'MAP_Main' },
    ]);
  });

  it('WebView에서는 웹 태그 없이 검증된 명령을 네이티브로 한 번만 전달한다', () => {
    native.mockReturnValue(true);
    initializeGoogleAnalytics();
    sendGoogleAnalyticsCommand({
      action: 'track',
      event: { eventName: 'screen_view', properties: { screen_name: 'MAP_Main' } },
    });
    expect(document.getElementById('chapchap-google-analytics')).toBeNull();
    expect(notifyNative).toHaveBeenCalledWith('analyticsCommand', {
      action: 'track',
      event: { eventName: 'screen_view', properties: { screen_name: 'MAP_Main' } },
    });
    expect(notifyNative).toHaveBeenCalledTimes(1);
  });
  it('비운영 수집과 추가 개인정보 속성은 브릿지에도 전달하지 않는다', () => {
    native.mockReturnValue(true);
    enabled.mockReturnValue(false);
    sendGoogleAnalyticsCommand({ action: 'identify', userId: 123 });
    enabled.mockReturnValue(true);
    sendGoogleAnalyticsCommand({
      action: 'setUserProperties',
      // @ts-expect-error 브릿지 밖에서 잘못된 사용자 속성을 넣어도 차단한다.
      properties: { email: 'private@example.com' },
    });
    expect(notifyNative).not.toHaveBeenCalled();
  });
  it('GA 대상만 매핑하고 로그아웃 시 사용자 ID·속성을 비운다', () => {
    initializeGoogleAnalytics();
    sendGoogleAnalyticsCommand({ action: 'track', event: { eventName: 'signup_completed' } });
    sendGoogleAnalyticsCommand({ action: 'track', event: { eventName: 'favorite_list_viewed' } });
    sendGoogleAnalyticsCommand({ action: 'identify', userId: 123 });
    sendGoogleAnalyticsCommand({ action: 'reset' });
    expect(layer()).toContainEqual(['event', 'sign_up', {}]);
    expect(layer().filter((args) => args[0] === 'event')).toHaveLength(1);
    expect(layer()).toContainEqual([
      'config',
      'G-TEST123',
      { user_id: null, send_page_view: false },
    ]);
  });
});
