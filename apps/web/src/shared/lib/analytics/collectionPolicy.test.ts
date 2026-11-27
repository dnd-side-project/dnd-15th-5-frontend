/** @jest-environment-options {"url":"https://chapchap.kr/"} */
import { isAnalyticsCollectionEnabled, isLocalAnalyticsHost } from './collectionPolicy';

describe('로컬 분석 수집 차단', () => {
  it.each([
    '',
    'localhost',
    'LOCALHOST',
    'app.localhost',
    'chapchap.local',
    '127.0.0.1',
    '0.0.0.0',
    '[::1]',
    '10.0.0.2',
    '192.168.0.2',
    '172.16.0.1',
    '172.31.255.1',
    '169.254.0.1',
    '[fd00::1]',
    '[fe80::1]',
  ])('%s에서는 수집하지 않는다', (host) => {
    expect(isLocalAnalyticsHost(host)).toBe(true);
  });

  it.each(['chapchap.kr', 'www.chapchap.kr', '172.15.0.1', '172.32.0.1'])(
    '%s는 로컬로 분류하지 않는다',
    (host) => {
      expect(isLocalAnalyticsHost(host)).toBe(false);
    }
  );
});

describe('앱이 전달한 수집 환경', () => {
  const environment = jest.requireActual('@/shared/lib/env') as { ANALYTICS_ENABLED: boolean };
  afterEach(() => {
    environment.ANALYTICS_ENABLED = false;
    delete (window as Window & { ReactNativeWebView?: unknown }).ReactNativeWebView;
  });
  it('일반 운영 브라우저는 허용하고 환경 정보를 보내지 않는 이전 앱은 차단한다', () => {
    environment.ANALYTICS_ENABLED = true;
    expect(isAnalyticsCollectionEnabled()).toBe(true);
    Object.assign(window, { ReactNativeWebView: {} });
    expect(isAnalyticsCollectionEnabled()).toBe(false);
    Object.assign(window, { ReactNativeWebView: { injectedObjectJson: () => '{}' } });
    expect(isAnalyticsCollectionEnabled()).toBe(false);
  });
  it('운영 웹을 여는 preview 앱의 수집을 차단한다', () => {
    environment.ANALYTICS_ENABLED = true;
    Object.assign(window, {
      ReactNativeWebView: { injectedObjectJson: () => JSON.stringify({ analyticsEnabled: false }) },
    });
    expect(isAnalyticsCollectionEnabled()).toBe(false);
    Object.assign(window, {
      ReactNativeWebView: { injectedObjectJson: () => JSON.stringify({ analyticsEnabled: true }) },
    });
    expect(isAnalyticsCollectionEnabled()).toBe(true);
    Object.assign(window, { ReactNativeWebView: { injectedObjectJson: () => 'invalid' } });
    expect(isAnalyticsCollectionEnabled()).toBe(false);
  });
});
