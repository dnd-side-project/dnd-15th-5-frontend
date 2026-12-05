const { existsSync } = require('node:fs');
const { resolve } = require('node:path');

const isFirebaseBuildEnabled = (env = process.env) =>
  env.EXPO_PUBLIC_APP_ENV === 'production' &&
  env.EXPO_PUBLIC_FIREBASE_ANALYTICS_ENABLED === 'true' &&
  (env.EAS_BUILD_PLATFORM ?? env.FIREBASE_BUILD_PLATFORM) !== 'android';

/** 네이티브 SDK 의존성을 구성하고 운영 설정이 준비된 빌드에만 Firebase 기본 앱을 연결한다. */
const configureFirebase = (config, env = process.env) => {
  const enabled = isFirebaseBuildEnabled(env);
  const extra = { ...config.extra, firebaseAnalyticsEnabled: enabled };
  const plugins = [
    ...(config.plugins ?? []),
    ['./plugins/withAnalyticsCollection.cjs', { enabled }],
  ];
  const configuredPlugins = plugins.map((plugin) => {
    if (!Array.isArray(plugin) || plugin[0] !== 'expo-build-properties') return plugin;
    return [plugin[0], { ...plugin[1], ios: { ...plugin[1]?.ios, useFrameworks: 'dynamic' } }];
  });
  const analyticsPlugin = [
    '@react-native-firebase/analytics',
    { ios: { withoutAdIdSupport: true } },
  ];
  if (!enabled) return { ...config, extra, plugins: [...configuredPlugins, analyticsPlugin] };

  const iosFile = env.GOOGLE_SERVICES_PLIST;
  const platform = env.EAS_BUILD_PLATFORM ?? env.FIREBASE_BUILD_PLATFORM;
  if (platform && platform !== 'ios') {
    throw new Error('Firebase Analytics는 iOS 빌드에서만 지원합니다.');
  }
  if (!iosFile || !existsSync(resolve(__dirname, '..', iosFile))) {
    throw new Error(
      'Firebase Analytics 활성화에는 유효한 GOOGLE_SERVICES_PLIST 파일 경로가 필요합니다.'
    );
  }
  if (env.EXPO_PUBLIC_WEB_URL !== 'https://chapchap.kr/') {
    throw new Error('Firebase Analytics는 운영 WebView 주소에서만 활성화할 수 있습니다.');
  }
  configuredPlugins.push('@react-native-firebase/app', analyticsPlugin);

  return {
    ...config,
    extra,
    ios: { ...config.ios, googleServicesFile: iosFile },
    plugins: configuredPlugins,
  };
};

module.exports = { configureFirebase, isFirebaseBuildEnabled };
