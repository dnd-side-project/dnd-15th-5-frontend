import type { ExpoConfig } from 'expo/config';

const { configureFirebase, isFirebaseBuildEnabled } = jest.requireActual('./firebase.cjs') as {
  configureFirebase: (config: ExpoConfig, env: Record<string, string>) => ExpoConfig;
  isFirebaseBuildEnabled: (env: Record<string, string>) => boolean;
};
const fs = jest.requireMock('node:fs') as { existsSync: jest.Mock };
jest.mock('node:fs', () => ({ existsSync: jest.fn() }));

const base: ExpoConfig = {
  name: 'ChapChap',
  slug: 'chapchap',
  ios: { bundleIdentifier: 'kr.chapchap.app' },
  android: { package: 'kr.chapchap.app' },
  plugins: [['expo-build-properties', { ios: { buildReactNativeFromSource: true } }]],
  extra: { existing: true },
};
const environment = {
  EXPO_PUBLIC_APP_ENV: 'production',
  EXPO_PUBLIC_FIREBASE_ANALYTICS_ENABLED: 'true',
  EXPO_PUBLIC_WEB_URL: 'https://chapchap.kr/',
  GOOGLE_SERVICES_PLIST: './GoogleService-Info.plist',
};

describe('Firebase 빌드 설정', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    fs.existsSync.mockReturnValue(true);
  });
  it('기본·preview 빌드는 설정 파일 없이 수집을 비활성화한다', () => {
    const config = configureFirebase(base, {});
    expect(config.extra).toEqual({ existing: true, firebaseAnalyticsEnabled: false });
    expect(config.ios?.googleServicesFile).toBeUndefined();
    expect(fs.existsSync).not.toHaveBeenCalled();
    expect(isFirebaseBuildEnabled({ ...environment, EXPO_PUBLIC_APP_ENV: 'preview' })).toBe(false);
  });
  it('운영 활성화 시 파일 경로와 동적 프레임워크를 설정하고 기존 옵션을 보존한다', () => {
    const config = configureFirebase(base, environment);
    expect(config.ios?.googleServicesFile).toBe('./GoogleService-Info.plist');
    expect(config.android?.googleServicesFile).toBeUndefined();
    expect(config.plugins).toContainEqual([
      'expo-build-properties',
      { ios: { buildReactNativeFromSource: true, useFrameworks: 'dynamic' } },
    ]);
    expect(config.plugins).toContainEqual([
      '@react-native-firebase/analytics',
      { ios: { withoutAdIdSupport: true } },
    ]);
  });
  it('iOS 빌드는 Android 파일 없이 활성화할 수 있다', () => {
    const config = configureFirebase(base, { ...environment, FIREBASE_BUILD_PLATFORM: 'ios' });
    expect(config.extra?.firebaseAnalyticsEnabled).toBe(true);
    expect(config.ios?.googleServicesFile).toBe('./GoogleService-Info.plist');
    expect(config.android?.googleServicesFile).toBeUndefined();
  });
  it('Android는 활성화 플래그가 있어도 Firebase를 연결하지 않는다', () => {
    const config = configureFirebase(base, {
      ...environment,
      EAS_BUILD_PLATFORM: 'android',
    });
    expect(config.extra?.firebaseAnalyticsEnabled).toBe(false);
    expect(config.android?.googleServicesFile).toBeUndefined();
    expect(config.ios?.googleServicesFile).toBeUndefined();
    expect(config.plugins).not.toContain('@react-native-firebase/app');
    expect(fs.existsSync).not.toHaveBeenCalled();
  });
  it('설정 파일 누락이나 비운영 주소는 빌드 시 명확하게 거부한다', () => {
    fs.existsSync.mockReturnValue(false);
    expect(() => configureFirebase(base, environment)).toThrow('GOOGLE_SERVICES_PLIST');
    fs.existsSync.mockReturnValue(true);
    expect(() =>
      configureFirebase(base, { ...environment, EXPO_PUBLIC_WEB_URL: 'http://localhost:5173' })
    ).toThrow('운영 WebView');
  });
});
