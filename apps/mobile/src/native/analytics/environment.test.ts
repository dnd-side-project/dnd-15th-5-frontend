import { canCollectFirebaseAnalytics } from './environment';

const production = {
  platform: 'ios',
  isDevelopment: false,
  appEnvironment: 'production',
  enabled: 'true',
  configured: true,
  webUrl: 'https://chapchap.kr/',
};

describe('Firebase 수집 환경', () => {
  it('설정이 준비된 운영 앱만 허용한다', () => {
    expect(canCollectFirebaseAnalytics(production)).toBe(true);
    for (const override of [
      { platform: 'android' },
      { isDevelopment: true },
      { appEnvironment: 'preview' },
      { appEnvironment: 'development' },
      { enabled: 'false' },
      { enabled: undefined },
      { configured: false },
      { webUrl: 'http://localhost:5173' },
    ]) {
      expect(canCollectFirebaseAnalytics({ ...production, ...override })).toBe(false);
    }
  });
});
