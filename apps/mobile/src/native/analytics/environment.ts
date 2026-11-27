import Constants from 'expo-constants';
import { Platform } from 'react-native';

type FirebaseEnvironment = {
  platform: string;
  isDevelopment: boolean;
  appEnvironment: string | undefined;
  enabled: string | undefined;
  configured: boolean;
  webUrl: string | undefined;
};

export const canCollectFirebaseAnalytics = (environment: FirebaseEnvironment) =>
  environment.platform === 'ios' &&
  !environment.isDevelopment &&
  environment.appEnvironment === 'production' &&
  environment.enabled === 'true' &&
  environment.configured &&
  environment.webUrl === 'https://chapchap.kr/';

export const isFirebaseAnalyticsEnabled = () =>
  canCollectFirebaseAnalytics({
    platform: Platform.OS,
    isDevelopment: __DEV__,
    appEnvironment: process.env.EXPO_PUBLIC_APP_ENV,
    enabled: process.env.EXPO_PUBLIC_FIREBASE_ANALYTICS_ENABLED,
    configured: Constants.expoConfig?.extra?.firebaseAnalyticsEnabled === true,
    webUrl: process.env.EXPO_PUBLIC_WEB_URL,
  });
